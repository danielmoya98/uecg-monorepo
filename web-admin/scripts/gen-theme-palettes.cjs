// Genera web-admin/src/shared/styles/theme-palettes.css: temas adicionales (2 claros, 2 oscuros).
// Uso: node scripts/gen-theme-palettes.cjs src/shared/styles/theme-palettes.css
//
// Cada tema parte de unos pocos colores base. El acento se ajusta en OKLCH (misma tinta y
// croma, solo cambia la luminosidad) para cumplir el contraste exigido, y de él se derivan
// la escala `blue-*` (las pantallas antiguas usan blue-50/200/600 como «tono de marca") y,
// en los oscuros, los neutros gray/slate/zinc con la temperatura del tema.
// El script falla si algún par de colores no alcanza el contraste mínimo.
const fs = require('fs')
const out = process.argv[2]

// ── Color ────────────────────────────────────────────────────────────────────
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
const rgbToHex = (c) => '#' + c.map((v) => Math.round(clamp(v) * 255).toString(16).padStart(2, '0')).join('')
const toLin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const toGam = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)
function rgbToOklab([r, g, b]) {
  ;[r, g, b] = [r, g, b].map(toLin)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
function oklabToRgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s].map(toGam)
}
const oklch = (L, C, H) => rgbToHex(oklabToRgb([L, C * Math.cos((H * Math.PI) / 180), C * Math.sin((H * Math.PI) / 180)]))
/** Mezcla en OKLab: `p` = proporción de `a` (como color-mix(in oklab, a p%, b)). */
function mix(a, b, p) {
  const A = rgbToOklab(hexToRgb(a)), B = rgbToOklab(hexToRgb(b))
  return rgbToHex(oklabToRgb(A.map((v, i) => v * p + B[i] * (1 - p))))
}
const lum = (h) => { const [r, g, b] = hexToRgb(h).map(toLin); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }

/** Luminosidad OKLCH del acento que maximiza min(acento sobre tarjeta, texto `on` sobre acento). */
function tuneAccent({ C, H }, card, on, minL = 0.25, maxL = 0.85) {
  let best = null
  for (let L = minL; L <= maxL; L += 0.002) {
    const hex = oklch(L, C, H)
    const score = Math.min(contrast(hex, card), contrast(on, hex))
    if (!best || score > best.score) best = { hex, score }
  }
  return best.hex
}

/** Claros: el tono MÁS luminoso (más color visible) que aún da ≥ `min` como texto y bajo blanco. */
function lightestAccent({ C, H }, card, on, min) {
  for (let L = 0.75; L >= 0.2; L -= 0.002) {
    const hex = oklch(L, C, H)
    if (Math.min(contrast(hex, card), contrast(on, hex)) >= min) return hex
  }
  throw new Error('sin acento válido')
}

// ── Temas ────────────────────────────────────────────────────────────────────
const THEMES = [
  {
    id: 'pergamino', scheme: 'light', name: 'Pergamino',
    // Marfil cálido con burdeos académico (escudo, tinta de diploma) y barra espresso.
    bg: '#f3eee4', card: '#fffcf6', surface: '#f9f4ea', elevated: '#fffdf9',
    text: '#2b2018', gray: '#6f6052', line: '#e7ddcd', lineStrong: '#d6c8b3',
    accent: { C: 0.15, H: 18 }, accentTarget: 'deep', dark: '#2a1417',
  },
  {
    id: 'glaciar', scheme: 'light', name: 'Glaciar',
    // Blanco nórdico frío con azul petróleo profundo: limpio, técnico, sereno.
    bg: '#edf2f5', card: '#ffffff', surface: '#f5f8fa', elevated: '#ffffff',
    text: '#0f1d26', gray: '#566a78', line: '#dbe4ea', lineStrong: '#c5d2db',
    accent: { C: 0.11, H: 220 }, accentTarget: 'deep', dark: '#0a2430',
  },
  {
    id: 'grafito', scheme: 'dark', name: 'Grafito',
    // Negro grafito neutro (sin tinte azul) con bronce dorado: sobrio y de lujo.
    bg: '#0a0a0b', card: '#121214', surface: '#19191c', elevated: '#1f1f23',
    text: '#ecebe7', gray: '#a29e96', line: '#2a2a2e', lineStrong: '#3a3a3f',
    accent: { C: 0.13, H: 70 }, dark: '#070708', focus: { C: 0.12, H: 75, L: 0.82 },
  },
  {
    id: 'amatista', scheme: 'dark', name: 'Amatista',
    // Violeta nocturno profundo con acento amatista luminoso.
    bg: '#0c0a13', card: '#13101c', surface: '#1a1626', elevated: '#211c30',
    text: '#ebe7f4', gray: '#a59cb9', line: '#2a2440', lineStrong: '#393152',
    accent: { C: 0.17, H: 300 }, dark: '#09070f', focus: { C: 0.13, H: 300, L: 0.8 },
  },
]

// ── Generación ───────────────────────────────────────────────────────────────
const problems = []
const check = (theme, label, a, b, min) => {
  const c = contrast(a, b)
  if (c < min) problems.push(`${theme}: ${label} ${c.toFixed(2)} < ${min}`)
  return c
}
const report = []

let css = `/* GENERADO por scripts/gen-theme-palettes.cjs — no editar a mano.
   Temas adicionales: se activan con <html data-theme="light|dark" data-palette="…">.
   Además de los tokens --uecg-*, cada tema remapea la escala blue-* (usada como «tono
   de marca» por las pantallas antiguas) a su acento, y los neutros a su temperatura. */
`

for (const t of THEMES) {
  const light = t.scheme === 'light'
  const white = '#ffffff'
  // Claros: acento profundo (texto y relleno con blanco ≥ 7:1). Oscuros: equilibrio (~4,5:1 ambos).
  const accent = light ? lightestAccent(t.accent, t.card, white, 7.2) : tuneAccent(t.accent, t.card, white, 0.45, 0.8)
  const accentDeep = light ? accent : oklch(0.42, t.accent.C, t.accent.H)
  const focus = light ? accent : oklch(t.focus.L, t.focus.C, t.focus.H)
  // En oscuro, el acento «claro» para textos de color (text-blue-600…950).
  const accentText = light ? null : [0.78, 0.84, 0.89, 0.93, 0.97].map((L) => oklch(L, t.accent.C * clamp(1.3 - L) * 1.5, t.accent.H))
  const accentTint = light ? accent : oklch(0.72, t.accent.C, t.accent.H)

  const sel = light ? `:root[data-palette="${t.id}"]` : `[data-theme="dark"][data-palette="${t.id}"]`
  const lines = []
  const v = (k, val) => lines.push(`  ${k}: ${val};`)

  v('color-scheme', t.scheme)
  v('--uecg-bg', t.bg); v('--uecg-card', t.card); v('--uecg-surface', t.surface); v('--uecg-elevated', t.elevated)
  v('--uecg-overlay', light ? `rgb(${hexToRgb(t.text).map((x) => Math.round(x * 255)).join(' ')} / 0.45)` : `rgb(${hexToRgb(t.bg).map((x) => Math.round(x * 255 * 0.5)).join(' ')} / 0.72)`)
  v('--uecg-blue', accent); v('--uecg-dark', t.dark); v('--uecg-on-blue', white)
  v('--uecg-text', t.text); v('--uecg-gray', t.gray); v('--uecg-line', t.line); v('--uecg-line-strong', t.lineStrong)
  v('--uecg-surface-tint', mix(accent, t.card, light ? 0.06 : 0.12))
  if (light) {
    v('--uecg-info', accent); v('--uecg-info-soft', mix(accent, t.card, 0.08))
    v('--uecg-shadow', `0 1px 2px ${rgbA(t.text, 0.07)}, 0 6px 16px ${rgbA(t.text, 0.05)}`)
  } else {
    // Estados con tinte sobre la tarjeta de ESTE tema (los del índigo usan su tarjeta literal).
    v('--uecg-success-soft', mix('#22c55e', t.card, 0.16)); v('--uecg-warning-soft', mix('#f59e0b', t.card, 0.16))
    v('--uecg-danger-soft', mix('#ef4444', t.card, 0.16)); v('--uecg-info', accentText[0]); v('--uecg-info-soft', mix(accentTint, t.card, 0.16))
    v('--uecg-shadow', '0 0 0 1px rgb(255 255 255 / 0.04), 0 10px 28px rgb(0 0 0 / 0.5)')
  }
  v('--uecg-focus', focus)

  // Escala blue-* / indigo-* / sky-* → acento del tema.
  const scale = light
    ? { 50: mix(accent, t.card, 0.06), 100: mix(accent, t.card, 0.12), 200: mix(accent, t.card, 0.22), 300: mix(accent, t.card, 0.38), 400: mix(accent, t.card, 0.6), 500: mix(accent, t.card, 0.8), 600: accent, 700: mix(accent, '#000000', 0.84), 800: mix(accent, '#000000', 0.7), 900: mix(accent, '#000000', 0.56), 950: mix(accent, '#000000', 0.42) }
    : { 50: mix(accentTint, t.card, 0.12), 100: mix(accentTint, t.card, 0.18), 200: mix(accentTint, t.card, 0.28), 300: mix(accentTint, t.card, 0.4), 400: accentText[0], 500: accentTint, 600: accent, 700: accentDeep, 800: mix(accentDeep, t.card, 0.6), 900: mix(accentDeep, t.card, 0.4), 950: mix(accentTint, t.card, 0.14) }
  for (const hue of ['blue', 'indigo', 'sky']) for (const [k, val] of Object.entries(scale)) v(`--color-${hue}-${k}`, val)

  // Neutros con la temperatura del tema: interpolación tarjeta → texto.
  const n = (p) => mix(t.text, t.card, p)
  const neutral = light
    ? { 50: t.surface, 100: mix(t.line, t.card, 0.55), 200: t.line, 300: t.lineStrong, 400: n(0.42), 500: t.gray, 600: n(0.62), 700: n(0.74), 800: n(0.84), 900: t.text, 950: n(0.97) }
    : { 50: mix(t.text, t.card, 0.03), 100: mix(t.text, t.card, 0.06), 200: t.line, 300: t.lineStrong, 400: n(0.4), 500: t.gray, 600: n(0.7), 700: n(0.8), 800: n(0.88), 900: t.text, 950: n(0.96) }
  for (const hue of ['gray', 'slate']) for (const [k, val] of Object.entries(neutral)) v(`--color-${hue}-${k}`, val)
  if (!light) {
    const zinc = { 50: n(0.96), 100: t.text, 200: n(0.88), 300: n(0.76), 400: t.gray, 500: n(0.4), 600: n(0.28), 700: t.lineStrong, 800: mix(t.line, t.surface, 0.5), 900: t.card, 950: t.bg }
    for (const [k, val] of Object.entries(zinc)) v(`--color-zinc-${k}`, val)
  }

  css += `\n/* ${t.name} (${light ? 'claro' : 'oscuro'}) */\n${sel} {\n${lines.join('\n')}\n}\n`
  if (!light) {
    // Textos de color de marca (prevalecen sobre los del índigo por especificidad).
    for (const hue of ['blue', 'indigo', 'sky']) {
      ;[600, 700, 800, 900, 950].forEach((shade, i) => (css += `${sel} .text-${hue}-${shade} { color: ${accentText[i]}; }\n`))
    }
  }

  // Validación de contraste (WCAG): textos ≥ 4,5:1; acento según el tipo de tema.
  const r = { tema: t.name, acento: accent }
  r.texto_tarjeta = check(t.name, 'texto/tarjeta', t.text, t.card, 7).toFixed(1)
  r.texto_fondo = check(t.name, 'texto/fondo', t.text, t.bg, 7).toFixed(1)
  r.gris_tarjeta = check(t.name, 'gris/tarjeta', t.gray, t.card, 4.5).toFixed(1)
  r.gris_superficie = check(t.name, 'gris/superficie', t.gray, t.surface, 4.5).toFixed(1)
  r.acento_tarjeta = check(t.name, 'acento/tarjeta', accent, t.card, light ? 7 : 4.3).toFixed(1)
  r.blanco_acento = check(t.name, 'blanco/acento', white, accent, light ? 7 : 4.3).toFixed(1)
  r.blanco_barra = check(t.name, 'blanco/barra', white, t.dark, 12).toFixed(1)
  r.texto_blue50 = check(t.name, 'acento sobre blue-50', light ? accent : accentText[0], scale[50], 4.5).toFixed(1)
  if (!light) r.foco_tarjeta = check(t.name, 'foco/tarjeta', focus, t.card, 3).toFixed(1)
  report.push(r)
}

function rgbA(hex, a) {
  return `rgb(${hexToRgb(hex).map((x) => Math.round(x * 255)).join(' ')} / ${a})`
}

console.table(report)
if (problems.length) {
  console.error('Contraste insuficiente:\n  ' + problems.join('\n  '))
  process.exit(1)
}
fs.writeFileSync(out, css)
console.log('ok', out, css.split('\n').length, 'líneas')
