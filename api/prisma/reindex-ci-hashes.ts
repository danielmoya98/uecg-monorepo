/**
 * Reindexa ciHash con el CI normalizado (sin sufijo de expedición: «1234567 LP» → «1234567»).
 * Antes, estudiantes y tutores guardaban el índice del CI tal cual y usuarios sin expedición,
 * así que la misma persona podía quedar registrada dos veces.
 *
 * Uso:  npx tsx -r dotenv/config prisma/reindex-ci-hashes.ts          (solo informa)
 *       npx tsx -r dotenv/config prisma/reindex-ci-hashes.ts --apply  (aplica)
 *
 * No imprime CIs: solo conteos e ids de los choques que haya que revisar a mano.
 */
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/client';
import { EncryptionService } from '../src/common/services/encryption.service';

const apply = process.argv.includes('--apply');
const prisma = new PrismaClient({ adapter: new PrismaPg(new Pool({ connectionString: process.env.DATABASE_URL })) });
const enc = new EncryptionService();

type Row = { id: string; ci: string | null; ciHash: string | null };
type Table = 'student' | 'guardian' | 'user';

async function reindex(table: Table) {
  const delegate = prisma[table] as unknown as {
    findMany: (a: unknown) => Promise<Row[]>;
    update: (a: unknown) => Promise<unknown>;
  };
  const rows = await delegate.findMany({
    where: { ci: { not: null } },
    select: { id: true, ci: true, ciHash: true },
  });

  const owners = new Map<string, string>();
  for (const r of rows) if (r.ciHash) owners.set(r.ciHash, r.id);

  let changed = 0;
  const collisions: string[] = [];
  for (const r of rows) {
    const plain = enc.decrypt(r.ci);
    const target = plain ? enc.generateCiIndex(plain) : null;
    if (!target || target === r.ciHash) continue;

    const owner = owners.get(target);
    if (owner && owner !== r.id) {
      collisions.push(`${r.id} (mismo CI que ${owner})`);
      continue;
    }
    changed++;
    if (apply) {
      await delegate.update({ where: { id: r.id }, data: { ciHash: target } });
      if (r.ciHash) owners.delete(r.ciHash);
      owners.set(target, r.id);
    }
  }
  console.log(`${table}: ${rows.length} con CI · ${changed} ${apply ? 'reindexados' : 'por reindexar'} · ${collisions.length} choques`);
  for (const c of collisions) console.log(`  ⚠ posible duplicado: ${c}`);
}

async function main() {
  console.log(apply ? 'Aplicando reindexado…' : 'Modo prueba (sin cambios). Usa --apply para aplicar.');
  for (const t of ['student', 'guardian', 'user'] as Table[]) await reindex(t);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
