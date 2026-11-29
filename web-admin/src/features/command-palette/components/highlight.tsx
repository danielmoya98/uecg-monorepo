import { matchRanges } from '../lib/text'

/** Resalta las palabras buscadas dentro de `text` (sin tildes ni mayúsculas). */
export function Highlight({ text, query }: { text: string; query: string }) {
  const ranges = matchRanges(text, query)
  if (!ranges.length) return <>{text}</>
  const parts: React.ReactNode[] = []
  let at = 0
  ranges.forEach(([a, b], i) => {
    if (a > at) parts.push(text.slice(at, a))
    parts.push(
      <mark key={i} className="bg-transparent text-uecg-blue underline decoration-2 underline-offset-2">
        {text.slice(a, b)}
      </mark>,
    )
    at = b
  })
  if (at < text.length) parts.push(text.slice(at))
  return <>{parts}</>
}
