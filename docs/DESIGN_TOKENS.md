# Tokens de diseño unificados (web-admin ↔ app móvil)

Fuente en web: `web-admin/src/index.css` · Fuente en móvil: `mobile/lib/core/theme/app_theme.dart`.

| Token | Valor | Web (Tailwind / CSS) | Móvil (`AppTheme`) |
|---|---|---|---|
| Azul institucional | `#000089` | `uecg-blue` | `swissBlue` |
| Azul profundo | `#000060` | `uecg-dark` | `deepNight` |
| Texto | `#111827` | `uecg-text` | `inkBlack` |
| Texto secundario | `#6B7280` | `uecg-gray` | `slateGray` |
| Línea | `#E5E7EB` | `uecg-line` | `lineGray` |
| Superficie tintada | `#F4F5FB` | `uecg-surface-tint` (y `blue-50`) | `surfaceTint` |
| Éxito / suave | `#15803D` / `#E8F5EC` | `uecg-success`, `uecg-success-soft` (y `green/emerald-600/50`) | `success`, `successSoft` |
| Advertencia / suave | `#B45309` / `#FEF3E2` | `uecg-warning`, `uecg-warning-soft` (y `amber-600/50`, `yellow-50`) | `warning`, `warningSoft` |
| Peligro / suave | `#B91C1C` / `#FDECEC` | `uecg-danger`, `uecg-danger-soft` (y `red-600/50`) | `danger`, `dangerSoft` |
| Tipografía | Jost 400–900 | `font-sans` (Jost) | `GoogleFonts.jost` |
| Radios | 10 / 16 / 24 | `--uecg-radius-sm/md/lg` | `radiusSm/Md/Lg` |

## Decisiones
- Las clases Tailwind `red/green/emerald/amber/yellow-50…700` ya usadas en el web se
  **redefinen en `@theme`** para tomar estos tonos; no hizo falta editar cada componente.
  Para componentes nuevos usar los tokens `uecg-*`.
- El web **conserva la geometría recta Swiss** (sin radios); los radios del móvil están
  disponibles como variables, no aplicados globalmente.
- El modo oscuro del web no redefine los colores de estado (se mantienen igual).
- Móvil: no cambia; es la referencia.
