/**
 * Arnés de las certificaciones: levanta la API completa contra una base de datos
 * temporal y le hace pedidos HTTP reales con la sesión de cada rol.
 *
 * Nunca toca tu base: crea `uecg_qa_<fecha>` en el PostgreSQL de este PC (con todas las
 * migraciones), usa un Redis propio en otro puerto, no envía avisos y al terminar
 * lo borra todo. Se niega a correr contra un servidor que no sea local.
 */
import 'dotenv/config';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as net from 'node:net';
import * as os from 'node:os';
import * as path from 'node:path';
import type { INestApplication } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { Client } from 'pg';
import type { PrismaService } from '../../src/prisma/prisma.service';

const API_DIR = path.join(__dirname, '../..');
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const out = (line = '') => process.stdout.write(`${line}\n`);

export interface Reply {
  status: number;
  message: string;
  data: any;
}

/** Una persona con su sesión iniciada. */
export interface Session {
  id: string;
  token: string;
  refresh: string;
  ip: string;
}

interface CaseResult {
  module: string;
  title: string;
  result: 'OK' | 'FALLO' | 'OMITIDO';
}

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address() as net.AddressInfo;
      srv.close(() => resolve(port));
    });
  });

export class Qa {
  prisma!: PrismaService;
  app!: INestApplication;
  /** Clave de todas las cuentas de prueba: se inventa en cada corrida y no se muestra. */
  readonly password = `Qa-${crypto.randomBytes(9).toString('base64url')}`;
  private base = '';
  private adminUrl = '';
  private readonly dbName = `uecg_qa_${Date.now()}`;
  private readonly tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'uecg-qa-'));
  private redis?: ChildProcess;
  private dbCreated = false;
  private module = '';
  private ipCount = 0;
  private readonly results: CaseResult[] = [];

  async start() {
    const source = new URL(process.env.DATABASE_URL ?? '');
    if (process.env.NODE_ENV === 'production' || !LOCAL_HOSTS.has(source.hostname)) {
      throw new Error('Las certificaciones solo corren contra el PostgreSQL de este PC.');
    }
    source.search = '';
    source.pathname = '/postgres';
    this.adminUrl = source.href;
    source.pathname = `/${this.dbName}`;
    const url = `${source.href}?schema=public`;

    out('Preparando una base de datos temporal (la tuya no se toca)…');
    await this.admin(`CREATE DATABASE ${this.dbName}`);
    this.dbCreated = true;
    const redisPort = await this.startRedis();
    const envVars = {
      DATABASE_URL: url,
      DIRECT_URL: url,
      REDIS_URL: '',
      REDIS_HOST: '127.0.0.1',
      REDIS_PORT: String(redisPort),
      REDIS_PASSWORD: '',
      REDIS_TLS: 'false',
      NODE_ENV: 'test',
      TZ: 'America/La_Paz',
      TRUST_PROXY: '1',
      FILES_DRIVER: 'local',
      FILES_DIR: this.tmp,
      LANDING_DEPLOY_HOOK_URL: '',
      JWT_SECRET: crypto.randomBytes(32).toString('hex'),
      JWT_REFRESH_SECRET: crypto.randomBytes(32).toString('hex'),
      ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
      QR_SECRET: crypto.randomBytes(32).toString('hex'),
    };
    Object.assign(process.env, envVars);

    const migrate = spawnSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
      cwd: API_DIR,
      env: process.env,
      encoding: 'utf8',
    });
    if (migrate.status !== 0) throw new Error(`No se pudieron aplicar las migraciones:\n${migrate.stderr}`);

    // La API escribe mucho en la consola: aquí solo interesa el resultado de cada caso.
    if (!process.env.QA_VERBOSE) console.log = console.info = console.warn = console.error = console.debug = () => {};

    // Se carga recién ahora: lee la dirección de la base al cargarse.
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { Test } = require('@nestjs/testing') as typeof import('@nestjs/testing');
    const { SchedulerRegistry } = require('@nestjs/schedule') as typeof import('@nestjs/schedule');
    const { AppModule } = require('../../src/app.module') as typeof import('../../src/app.module');
    const { configureApp } = require('../../src/app.setup') as typeof import('../../src/app.setup');
    const { FirebaseService } = require('../../src/firebase/firebase.service') as typeof import('../../src/firebase/firebase.service');
    const prismaModule = require('../../src/prisma/prisma.service') as typeof import('../../src/prisma/prisma.service');
    /* eslint-enable @typescript-eslint/no-require-imports */

    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(FirebaseService)
      // Cualquier envío responde «0 entregados»: ninguna certificación manda avisos.
      .useValue(new Proxy({ isReady: false }, { get: (t: any, k) => (k in t || k === 'then' ? t[k] : async () => ({ sent: 0 })) }))
      .compile();
    this.app = moduleRef.createNestApplication();
    if (!process.env.QA_VERBOSE) this.app.useLogger(false);
    configureApp(this.app);
    await this.app.listen(0, '127.0.0.1');
    this.base = `http://127.0.0.1:${(this.app.getHttpServer().address() as net.AddressInfo).port}/api/v1`;
    this.app.get(SchedulerRegistry).getCronJobs().forEach((job) => void job.stop());

    this.prisma = this.app.get(prismaModule.PrismaService);
    const [{ db }] = await this.prisma.$queryRaw<{ db: string }[]>`SELECT current_database() AS db`;
    if (db !== this.dbName) throw new Error('La API no quedó conectada a la base temporal: no se prueba nada.');
  }

  async stop() {
    // Con Redis apagado, las colas esperan sin límite a despedirse: se les da unos segundos.
    await Promise.race([
      this.app?.close().catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, 5000)),
    ]);
    if (this.dbCreated) await this.admin(`DROP DATABASE IF EXISTS ${this.dbName} WITH (FORCE)`);
    await this.stopRedis();
    fs.rmSync(this.tmp, { recursive: true, force: true });
  }

  /** Apaga el Redis de la prueba (también sirve para comprobar que la API sigue sin él). */
  async stopRedis() {
    if (!this.redis?.pid || this.redis.exitCode !== null || this.redis.signalCode) return;
    const exited = new Promise((resolve) => this.redis?.once("exit", resolve));
    this.redis.kill();
    await exited;
  }

  private async admin(sql: string) {
    const client = new Client({ connectionString: this.adminUrl });
    await client.connect();
    try {
      await client.query(sql);
    } finally {
      await client.end();
    }
  }

  private async startRedis() {
    const port = await freePort();
    const installed = path.join(process.env.LOCALAPPDATA ?? '', 'Programs', 'Redis', 'redis-server.exe');
    this.redis = spawn(fs.existsSync(installed) ? installed : 'redis-server', ['--port', String(port), '--bind', '127.0.0.1', '--save', '', '--appendonly', 'no'], {
      stdio: 'ignore',
      cwd: this.tmp,
    });
    let failed = false;
    this.redis.once('error', () => (failed = true));
    for (let i = 0; i < 50 && !failed; i++) {
      const up = await new Promise<boolean>((resolve) => {
        const s = net.connect(port, '127.0.0.1', () => (s.destroy(), resolve(true)));
        s.once('error', () => resolve(false));
      });
      if (up) return port;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('No se pudo iniciar redis-server: ¿está instalado?');
  }

  // ── Pedidos ──

  /** Pedido HTTP real. Cada persona llega desde su propia IP, como en la vida real. */
  async http(session: Session | null, method: string, url: string, body?: unknown): Promise<Reply> {
    const form = body instanceof FormData;
    const res = await fetch(`${this.base}${url}`, {
      method,
      headers: {
        ...(session ? { Authorization: `Bearer ${session.token}`, 'x-refresh-token': session.refresh } : {}),
        'X-Forwarded-For': session?.ip ?? this.newIp(),
        ...(body && !form ? { 'Content-Type': 'application/json' } : {}),
      },
      body: form ? body : body ? JSON.stringify(body) : undefined,
    });
    if (res.headers.get('content-type')?.includes('application/pdf')) {
      return { status: res.status, message: 'PDF', data: Buffer.from(await res.arrayBuffer()) };
    }
    const json: any = await res.json().catch(() => ({}));
    const message = json.message ?? json.error?.message ?? '';
    return { status: res.status, message: Array.isArray(message) ? message.join(' ') : String(message), data: json.data };
  }

  /** Paso de preparación: si falla, la certificación se detiene y dice por qué. */
  async must(session: Session | null, method: string, url: string, body?: unknown) {
    const r = await this.http(session, method, url, body);
    if (r.status >= 300) throw new Error(`Preparación: ${method} ${url} respondió ${r.status} «${r.message}»`);
    return r.data;
  }

  private newIp() {
    this.ipCount++;
    return `10.9.${this.ipCount >> 8}.${this.ipCount & 255}`;
  }

  login(email: string, password = this.password) {
    return this.http(null, 'POST', '/auth/login', { email, password });
  }

  async session(email: string): Promise<Session> {
    const r = await this.login(email);
    if (!r.data?.accessToken) throw new Error(`No se pudo iniciar sesión: ${r.status} «${r.message}»`);
    return { id: r.data.user.id, token: r.data.accessToken, refresh: r.data.refreshToken, ip: this.newIp() };
  }

  /** Cuenta creada directo en la base (para roles que el panel no deja crear, como Super Admin). */
  async account(roleName: string, email: string) {
    const role = await this.prisma.role.findUniqueOrThrow({ where: { name: roleName } });
    await this.prisma.user.create({
      data: {
        email,
        fullName: `Prueba ${roleName}`,
        password: await bcrypt.hash(this.password, 10),
        roleId: role.id,
        status: 'ACTIVE',
        requiresPasswordChange: false,
      },
    });
    return this.session(email);
  }

  // ── Resultados ──

  title(text: string) {
    out(`\n${'='.repeat(78)}\n${text}\n${'='.repeat(78)}`);
  }

  section(name: string) {
    this.module = name;
    out(`\n${name}`);
  }

  private record(title: string, result: CaseResult['result'], got: string) {
    this.results.push({ module: this.module, title, result });
    out(`  ${{ OK: '✅', FALLO: '❌', OMITIDO: '⏭️ ' }[result]} ${title}\n       ${got}`);
  }

  /** Pedido que debe aceptarse. `verify` mira la respuesta o la base; devuelve true si es lo esperado. */
  async accepts(title: string, request: () => Promise<Reply>, verify?: (data: any) => unknown): Promise<any> {
    try {
      const r = await request();
      const accepted = r.status >= 200 && r.status < 300;
      const checked = accepted && verify ? await verify(r.data) : true;
      this.record(title, accepted && checked ? 'OK' : 'FALLO', `${r.status}${r.message ? ` «${r.message}»` : ''}${accepted && !checked ? ' — pero el resultado no es el esperado' : ''}`);
      return r.data;
    } catch (e) {
      this.record(title, 'FALLO', `Error: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /** Pedido que debe rechazarse con ese código y, si se indica, con ese motivo. */
  async rejects(title: string, status: number, request: () => Promise<Reply>, reason?: RegExp) {
    try {
      const r = await request();
      const ok = r.status === status && (!reason || reason.test(r.message));
      this.record(title, ok ? 'OK' : 'FALLO', `${r.status} «${r.message}»${ok ? '' : ` — se esperaba ${status}${reason ? ` ${reason}` : ''}`}`);
    } catch (e) {
      this.record(title, 'FALLO', `Error: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /** Comprobación directa (por ejemplo, contra la base). `got` es lo que se encontró. */
  check(title: string, ok: boolean, got: string) {
    this.record(title, ok ? 'OK' : 'FALLO', got);
  }

  skip(title: string, why: string) {
    this.record(title, 'OMITIDO', why);
  }

  summary() {
    const count = (r: CaseResult['result']) => this.results.filter((x) => x.result === r).length;
    const failed = this.results.filter((x) => x.result === 'FALLO');
    out(`\n${'-'.repeat(78)}`);
    out(`Módulos: ${new Set(this.results.map((r) => r.module)).size}   Casos: ${this.results.length}   Aprobados: ${count('OK')}   Fallados: ${failed.length}   Omitidos: ${count('OMITIDO')}`);
    for (const f of failed) out(`  ❌ ${f.module}: ${f.title}`);
    out('-'.repeat(78));
    return failed.length === 0;
  }
}

/** Corre una certificación completa y siempre deja todo limpio. */
export async function certify(title: string, run: (qa: Qa) => Promise<void>) {
  const qa = new Qa();
  let ok = false;
  const interrupted = () => void qa.stop().finally(() => process.exit(1));
  process.once('SIGINT', interrupted);
  try {
    await qa.start();
    qa.title(title);
    await run(qa);
    ok = qa.summary();
  } catch (e) {
    out(`\n❌ La certificación se detuvo: ${e instanceof Error ? e.message : String(e)}`);
  } finally {
    await qa.stop();
  }
  process.exit(ok ? 0 : 1);
}
