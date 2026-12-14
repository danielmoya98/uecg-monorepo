/**
 * Valor de `trust proxy` de Express a partir de TRUST_PROXY.
 * - vacío, "0" o "false": no se confía en ningún proxy (ejecución local).
 * - "true": se confía en todos (en línea: Cloudflare y Render van delante).
 * - un número: cantidad de saltos de proxy.
 * - otro texto: IP o subredes, tal cual las entiende Express.
 * Express interpreta el texto "true" como una IP y no arranca: hay que convertirlo.
 */
export function parseTrustProxy(raw: string | undefined): boolean | number | string | undefined {
  const value = raw?.trim();
  if (!value || value === '0' || value.toLowerCase() === 'false') return undefined;
  if (value.toLowerCase() === 'true') return true;
  const hops = Number(value);
  return Number.isInteger(hops) && hops > 0 ? hops : value;
}
