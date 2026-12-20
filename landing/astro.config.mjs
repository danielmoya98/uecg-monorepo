// @ts-check
import { defineConfig } from 'astro/config';
import { loadEnv } from 'vite';

import tailwindcss from '@tailwindcss/vite';

// Las fotos subidas desde el panel se descargan de la API al compilar y quedan optimizadas en dist/.
const { PUBLIC_API_URL } = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), 'PUBLIC_');
const api = new URL(PUBLIC_API_URL || 'http://localhost:4000/api/v1');

// https://astro.build/config
export default defineConfig({
  image: {
    remotePatterns: [{ protocol: api.protocol.slice(0, -1), hostname: api.hostname, port: api.port, pathname: '/api/v1/public/website/photos/**' }],
  },
  vite: {
    plugins: [tailwindcss()]
  }
});