// Ejecuta TypeScript sin compilar a dist/ (no estorba a la API si está corriendo).
// `experimentalResolver`: el cliente de Prisma importa sus archivos .ts con extensión .js.
require('ts-node').register({ transpileOnly: true, experimentalResolver: true });
require('tsconfig-paths/register');
