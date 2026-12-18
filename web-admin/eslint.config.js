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
    // Sistema de diseño (DECISIONES_UX §11.5): controles de shared/ui y una sola fuente.
    files: ['src/**/*.tsx'],
    ignores: [
      'src/shared/ui/**',
      '**/__tests__/**',
      // Formulario público RUDE: en celular, el selector nativo es más cómodo.
      'src/features/students/components/public-form/**',
      // Buscador global: tiene diseño propio a propósito.
      'src/features/command-palette/**',
    ],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: "JSXOpeningElement[name.name='select']", message: 'Usa SwissFormSelect (formularios) o SwissSelect (filtros) de @/shared/ui.' },
        { selector: "JSXOpeningElement[name.name='textarea']", message: 'Usa SwissTextarea de @/shared/ui.' },
        { selector: "JSXOpeningElement[name.name='kbd']", message: 'Usa SwissKbd de @/shared/ui.' },
        { selector: "JSXOpeningElement[name.name='input'] > JSXAttribute[name.name='type'][value.value='date']", message: 'Usa DateField de @/shared/ui.' },
        { selector: 'Literal[value=/\\bfont-mono\\b/]', message: 'El panel usa solo Jost: para alinear cifras usa tabular-nums.' },
        { selector: 'TemplateElement[value.raw=/\\bfont-mono\\b/]', message: 'El panel usa solo Jost: para alinear cifras usa tabular-nums.' },
      ],
    },
  },
  {
    // Los tests pueden escribir en consola libremente.
    files: ['**/__tests__/**', '**/*.test.{ts,tsx}', 'src/shared/tests/**'],
    rules: { 'no-console': 'off' },
  },
])
