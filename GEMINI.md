# 🏛️ Guía de Desarrollo para Agentes — UECG Monorepo

Este repositorio contiene la plataforma integral de la **Unidad Educativa Colegio Che Guevara (UECG)**.

## 📌 Reglas Fundamentales

1. **Flujo GitFlow y Preservación de Ramas**:
   - Trabajar siempre sobre `develop` o ramas `feature/<scope>-<nombre>`.
   - `main` es exclusiva para versiones de producción.
   - **Preservación de Historial**: NO eliminar las ramas `feature/*` tras realizar el merge. Deben mantenerse en local y GitHub como historial y trazabilidad del proyecto.
2. **Conventional Commits**:
   - Formato estricto: `<type>(<scope>): <descripción>` (ej. `feat(api): ...`, `fix(mobile): ...`, `refactor(web-admin): ...`).
3. **Verificación Cruzada de API (Web-Admin & Mobile)**:
   - Cualquier cambio en autenticación, endpoints o DTOs del backend (`/api`) DEBE validarse tanto para el cliente web (`/web-admin`) como para el cliente móvil (`/mobile`).
4. **Protocolo y Checklist Pre-Push Obligatorio**:
   - Todo feature debe pasar el checklist de calidad antes de `git push`: working tree limpio (Prisma y TanStack router regenerados si aplican), typecheck aprobado, commits convencionales y merge `--no-ff` en `develop` sin eliminar la rama feature.
5. **Patrones Arquitectónicos**:
   - `/api`: Arquitectura Modular NestJS + Prisma + ABAC.
   - `/web-admin`: Feature-Sliced Design (FSD) + TanStack Router + Tailwind CSS.
   - `/mobile`: Clean Architecture (Data -> Domain -> Presentation) + Flutter Riverpod.
   - `/landing`: Astro SSG (desacoplada de la API).
6. **Ejecución 100 % local** (sin Render ni Netlify):
   - `api` corre en el PC (`npm run start:dev`, puerto 4000, escucha en `0.0.0.0`) con Postgres y Redis locales.
   - `web-admin` y `landing` se sirven con Vite/Astro en el mismo PC (`--host` para abrirlos desde la red).
   - La app móvil se prueba en dispositivos reales contra la IP del PC: `flutter run --dart-define-from-file=env/local.json`.

---

📖 **Documentación de referencia**:
- Protocolo Git & GitHub detallado: [git-workflow.md](.agents/rules/git-workflow.md)
- Manual de arquitectura y estándares: [monorepo-guidelines.md](.agents/rules/monorepo-guidelines.md)
