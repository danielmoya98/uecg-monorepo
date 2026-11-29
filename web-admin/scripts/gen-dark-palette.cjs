// Genera web-admin/src/shared/styles/dark-palette.css
// Uso: node scripts/gen-dark-palette.cjs web-admin/src/shared/styles/dark-palette.css
const fs = require('fs');
const out = process.argv[2];

const CARD = 'var(--uecg-card)';
const hues = {
  red: { base: '#ef4444', text: ['#f87171', '#fca5a5', '#fecaca', '#fee2e2', '#fef2f2'] },
  green: { base: '#22c55e', text: ['#4ade80', '#86efac', '#bbf7d0', '#dcfce7', '#f0fdf4'] },
  emerald: { base: '#10b981', text: ['#34d399', '#6ee7b7', '#a7f3d0', '#d1fae5', '#ecfdf5'] },
  amber: { base: '#f59e0b', text: ['#fbbf24', '#fcd34d', '#fde68a', '#fef3c7', '#fffbeb'] },
  yellow: { base: '#eab308', text: ['#facc15', '#fde047', '#fef08a', '#fef9c3', '#fefce8'] },
  orange: { base: '#f97316', text: ['#fb923c', '#fdba74', '#fed7aa', '#ffedd5', '#fff7ed'] },
  blue: { base: '#7b8cff', text: ['#93a2ff', '#b4beff', '#cfd5ff', '#e3e7ff', '#f1f3ff'] },
  purple: { base: '#a855f7', text: ['#c084fc', '#d8b4fe', '#e9d5ff', '#f3e8ff', '#faf5ff'] },
};
// Porcentaje del tono sobre la tarjeta para fondos (50/100) y bordes (200/300).
const tint = { 50: 12, 100: 18, 200: 28, 300: 40 };
const textShades = [600, 700, 800, 900, 950];

// Neutros: escala invertida (el texto oscuro pasa a claro, el fondo claro a oscuro).
const neutral = {
  50: '#141821', 100: '#1a1f2a', 200: '#262b38', 300: '#343a4a', 400: '#6b7285',
  500: '#9aa1b2', 600: '#aeb4c3', 700: '#c9cdd8', 800: '#dcdfe7', 900: '#e8eaf0', 950: '#f4f5f8',
};

let css = `/* GENERADO (scripts de tema): versión oscura de la paleta Tailwind usada por
   los módulos antiguos, para que respeten el tema sin variantes dark: propias.
   - 50/100 se usan como fondo  → tinte del color sobre la tarjeta oscura.
   - 200/300 se usan como borde → tinte más marcado.
   - 600–950 se usan como texto → tono claro con contraste AA.
   Los tonos 400/500 y los fondos sólidos (bg-red-600 con texto blanco) no cambian.
   Las clases neutras (gray/slate) se invierten completas y zinc se alinea a la escala índigo. */

[data-theme="dark"] {
`;
for (const [name, h] of Object.entries(hues)) {
  for (const [shade, pct] of Object.entries(tint)) {
    css += `  --color-${name}-${shade}: color-mix(in oklab, ${h.base} ${pct}%, ${CARD});\n`;
  }
}
for (const n of ['gray', 'slate']) {
  for (const [shade, hex] of Object.entries(neutral)) css += `  --color-${n}-${shade}: ${hex};\n`;
}
// zinc solo se usa en variantes dark: de pantallas antiguas: se alinea a la misma
// escala índigo nocturna (950 = fondo, 900 = tarjeta, 800 = superficie y borde).
const zinc = {
  50: '#f4f5f8', 100: '#e8eaf0', 200: '#dcdfe7', 300: '#c2c7d3', 400: '#9aa1b2', 500: '#6b7285',
  600: '#4b5263', 700: '#343a4a', 800: '#222734', 900: '#11141b', 950: '#0b0d12',
};
for (const [shade, hex] of Object.entries(zinc)) css += `  --color-zinc-${shade}: ${hex};\n`;
css += `}\n\n/* Textos de color: solo la clase de texto (los fondos sólidos del mismo tono siguen igual).
   Sin @layer a propósito, para imponerse a las utilidades en modo oscuro. */\n`;
for (const [name, h] of Object.entries(hues)) {
  textShades.forEach((shade, i) => {
    css += `[data-theme="dark"] .text-${name}-${shade} { color: ${h.text[i]}; }\n`;
  });
}
fs.writeFileSync(out, css);
console.log('ok', css.split('\n').length, 'líneas');
