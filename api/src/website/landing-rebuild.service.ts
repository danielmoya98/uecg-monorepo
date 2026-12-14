import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';

/** Espera antes de publicar: varias secciones guardadas seguidas = una sola publicación. */
export const LANDING_REBUILD_DELAY_MS = 60_000;

/**
 * La landing es estática: toma el contenido del módulo «Sitio web» al construirse.
 * En línea (Cloudflare Pages) se vuelve a publicar llamando a su «deploy hook».
 * Sin LANDING_DEPLOY_HOOK_URL (ejecución local) no hace nada.
 */
@Injectable()
export class LandingRebuildService implements OnModuleDestroy {
  private readonly logger = new Logger(LandingRebuildService.name);
  private timer: ReturnType<typeof setTimeout> | null = null;

  /** Pide una nueva publicación; las llamadas dentro de la espera se agrupan. */
  schedule(): void {
    const url = process.env.LANDING_DEPLOY_HOOK_URL?.trim();
    if (!url) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.trigger(url);
    }, LANDING_REBUILD_DELAY_MS);
  }

  private async trigger(url: string): Promise<void> {
    try {
      const res = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(10_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      this.logger.log('🌐 Landing: nueva publicación solicitada.');
    } catch (e) {
      // No debe afectar al guardado: el contenido ya está en la base de datos.
      this.logger.warn(`No se pudo pedir la publicación de la landing: ${(e as Error).message}`);
    }
  }

  onModuleDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }
}
