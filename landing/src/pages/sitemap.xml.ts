import type { APIRoute } from 'astro';

/** Una sola página: alcanza con esto, sin sumar un paquete. */
export const GET: APIRoute = ({ site }) =>
  new Response(
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      (site ? `<url><loc>${site}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>` : '') +
      '</urlset>\n',
    { headers: { 'Content-Type': 'application/xml' } },
  );
