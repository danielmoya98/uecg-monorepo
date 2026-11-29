import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
    rules: {
      // Diagnóstico solo a través de shared/utils/logger (silencioso en producción).
      'no-console': 'error',
    },
  },
  {
    // Archivos de ruta de TanStack: exportan `Route` junto al componente por convención;
    // su recarga en caliente la gestiona el plugin del router.
    files: ['src/app/router/**/*.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    // Los tests pueden escribir en consola libremente.
    files: ['**/__tests__/**', '**/*.test.{ts,tsx}', 'src/shared/tests/**'],
    rules: { 'no-console': 'off' },
  },
])
