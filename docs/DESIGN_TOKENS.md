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

## Pendiente: colores por nivel educativo (propuesta, sin implementar)
Observación de la defensa (2026-12-17). Hoy cada pantalla usa su propio color por nivel; algunos de esos colores son los de estado.
Propuesta validada (daltonismo y contraste):

| Token propuesto | Claro | Oscuro |
|---|---|---|
| `uecg-level-inicial` | `#db2777` | `#ec4899` |
| `uecg-level-primaria` | `#0284c7` | `#0ea5e9` |
| `uecg-level-secundaria` | `#7c3aed` | `#8b5cf6` |

Reglas, fondos y textos de los chips, y lugares donde aplicarlo: [IDEAS_FUTURAS.md, sección 11](IDEAS_FUTURAS.md#11--colores-por-nivel-educativo-observación-de-la-defensa).
