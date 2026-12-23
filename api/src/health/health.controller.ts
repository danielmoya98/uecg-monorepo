import { InjectQueue } from "@nestjs/bullmq";
import {
  Controller,
  Get,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { Queue } from "bullmq";
import { PrismaService } from "../prisma/prisma.service";

const TIMEOUT_MS = 3000;

/** ¿Respondió a tiempo? Sin red, los clientes esperan sin límite: aquí se corta. */
async function responds(check: () => Promise<unknown>): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      check(),
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("sin respuesta")),
          TIMEOUT_MS,
        );
      }),
    ]);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Revisión completa, para consultarla a mano o antes de una demostración.
 * Render sigue usando `GET /api/v1`, que no toca la base: consultarla cada pocos
 * segundos mantendría despierta la base gratuita de Neon.
 */
@ApiTags("Health Check")
@Controller("health")
export class HealthController {
  private readonly logger = new Logger(HealthController.name);

  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue("notifications-queue") private readonly queue: Queue,
  ) {}

  @Get()
  @Throttle({ default: { ttl: 60000, limit: 20 } })
  @ApiOperation({
    summary: "Estado de la base de datos y de las colas (Redis)",
  })
  async check() {
    const [database, redis] = await Promise.all([
      responds(() => this.prisma.$queryRaw`SELECT 1`),
      responds(async () => (await this.queue.client).ping()),
    ]);
    if (!database) {
      this.logger.error("La base de datos no responde.");
      throw new ServiceUnavailableException(
        "La base de datos no responde. Intenta de nuevo en unos minutos.",
      );
    }
    // Sin Redis el sistema se usa igual; solo esperan los avisos y los archivos en cola.
    return {
      status: redis ? "UP" : "DEGRADED",
      database: "UP",
      redis: redis ? "UP" : "DOWN",
    };
  }
}
