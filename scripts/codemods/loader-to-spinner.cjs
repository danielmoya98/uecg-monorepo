// Codemod: <Loader2 className="w-4 h-4 animate-spin ..." /> → <Spinner size="md" ... />
// Solo toca elementos de una línea con className literal que incluya animate-spin.
// Uso: node scripts/codemods/loader-to-spinner.cjs web-admin/src
const fs = require('fs');
const path = require('path');

const root = process.argv[2];
const SIZE = { '3': 'xs', '3.5': 'sm', '4': 'md', '6': 'lg', '8': 'xl' };

function walk(d, acc = []) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    if (fs.statSync(p).isDirectory()) {
      if (!/__tests__|node_modules/.test(f)) walk(p, acc);
    } else if (p.endsWith('.tsx')) acc.push(p);
  }
  return acc;
}

let files = 0;
let total = 0;
for (const file of walk(root)) {
  if (file.includes(path.join('shared', 'ui', 'spinner.tsx'))) continue;
  const src = fs.readFileSync(file, 'utf8');
  let n = 0;
  let out = src.replace(/<Loader2\s+className="([^"]*\banimate-spin\b[^"]*)"\s*\/>/g, (_m, cls) => {
    const parts = cls.split(/\s+/).filter(Boolean).filter((c) => c !== 'animate-spin' && c !== 'shrink-0');
    const w = parts.find((c) => /^w-[\d.]+$/.test(c));
    const h = parts.find((c) => /^h-[\d.]+$/.test(c));
    const num = w ? w.slice(2) : '4';
    const size = SIZE[num];
    const rest = parts.filter((c) => c !== w && c !== h && !(size && /^(w|h)-[\d.]+$/.test(c)));
    if (!size && w) rest.unshift(w, h || `h-${num}`); // tamaños no estándar (w-5): se conservan
    // Grandes o con color de marca = carga de una zona: se anuncian. Pequeños = dentro de un botón.
    const announced = ['6', '8'].includes(num);
    n++;
    const attrs = [`size="${size || 'md'}"`];
    if (!announced) attrs.push('label=""');
    if (rest.length) attrs.push(`className="${rest.join(' ')}"`);
    return `<Spinner ${attrs.join(' ')} />`;
  });
  if (!n) continue;

  // Import de Spinner
  if (!/\bSpinner\b[^;]*from '@\/shared\/ui'/.test(out)) {
    const m = out.match(/import \{([^}]*)\} from '@\/shared\/ui'/);
    if (m) out = out.replace(m[0], `import {${m[1].replace(/\s*$/, '')}, Spinner } from '@/shared/ui'`);
    else {
      const lines = out.split('\n');
      let last = -1;
      lines.forEach((l, i) => {
        if (/^import .* from ['"].*['"];?\s*$/.test(l) || /^\} from ['"].*['"];?\s*$/.test(l)) last = i;
      });
      lines.splice(last + 1, 0, "import { Spinner } from '@/shared/ui'");
      out = lines.join('\n');
    }
  }
  // Quitar Loader2 del import de lucide si ya no se usa
  if (!/<Loader2\b|Loader2[,\s]*\}?\s*as|\bLoader2\b(?!,|\s*\})/.test(out.replace(/import[^;]*lucide-react['"];?/gs, ''))) {
    out = out.replace(/(import \{)([^}]*)(\} from 'lucide-react')/s, (_m, a, names, b) => {
      const kept = names.split(',').map((s) => s.trim()).filter((s) => s && s !== 'Loader2');
      return kept.length ? `${a} ${kept.join(', ')} ${b}` : '';
    });
  }
  fs.writeFileSync(file, out);
  files++;
  total += n;
}
console.log(`Spinner: ${total} reemplazos en ${files} archivos`);
