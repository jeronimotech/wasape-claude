// What Claude writes, as WhatsApp shows it.

/** Markdown to WhatsApp's own marks, leaving code alone. */
export function toWhatsApp(markdown: string): string {
  return markdown
    .split(/(```[\s\S]*?```|`[^`\n]+`)/)
    .map((part, i) => {
      if (i % 2) return part.replace(/^```[\w+-]*\n/, '```\n')
      return part
        .replace(/^#{1,6}\s+(.+?)\s*#*$/gm, (_, t: string) => `*${t.replace(/\*\*/g, '')}*`)
        .replace(/\*\*(\S(?:.*?\S)?)\*\*/g, '*$1*')
        .replace(/~~(\S(?:.*?\S)?)~~/g, '~$1~')
        .replace(/!?\[([^\]\n]+)\]\((https?:[^\s)]+)\)/g, (_, t: string, u: string) => (t === u ? u : `${t} (${u})`))
    })
    .join('')
}

/** Pieces of at most `max` characters, cut where a reader would. */
export function split(text: string, max = 4000): string[] {
  const out: string[] = []
  let rest = text.trim()
  while (rest.length > max) {
    const head = rest.slice(0, max)
    const at = [head.lastIndexOf('\n\n'), head.lastIndexOf('\n'), head.lastIndexOf(' ')].find((n) => n > max / 2) ?? max
    let piece = rest.slice(0, at)
    rest = rest.slice(at).trimStart()
    // A block of code cut in two stays code on both sides.
    if ((piece.match(/```/g)?.length ?? 0) % 2) {
      piece += '\n```'
      rest = '```\n' + rest
    }
    out.push(piece.trimEnd())
  }
  if (rest) out.push(rest)
  return out
}
