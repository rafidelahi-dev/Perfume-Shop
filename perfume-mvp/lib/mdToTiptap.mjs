// Minimal Markdown -> Tiptap JSON for blog drafts written outside the editor.
// Supports: ## / ### headings, paragraphs, - and 1. lists, > quotes, ---, ![alt](src) on its own line,
// | tables |, and inline **bold**, *italic*, [links](url).
// shortcut: no nested lists or nested inline marks; add a real parser if articles need them.

const text = (t, marks) => (t ? [{ type: 'text', text: t, ...(marks ? { marks } : {}) }] : [])

export function inline(s) {
  const out = []
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)\s]+)\)|\*([^*\s][^*]*?)\*/g
  let last = 0
  for (let m; (m = re.exec(s)); last = re.lastIndex) {
    out.push(...text(s.slice(last, m.index)))
    if (m[1] !== undefined) out.push(...text(m[1], [{ type: 'bold' }]))
    else if (m[2] !== undefined) out.push(...text(m[2], [{ type: 'link', attrs: { href: m[3] } }]))
    else out.push(...text(m[4], [{ type: 'italic' }]))
  }
  out.push(...text(s.slice(last)))
  return out
}

const para = (s) => {
  const content = inline(s)
  return content.length ? { type: 'paragraph', content } : { type: 'paragraph' }
}
const cells = (row) => row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim())

export function mdToTiptap(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n')
  const doc = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    if (!line.trim()) { i++; continue }
    let m
    if ((m = line.match(/^(#{2,3})\s+(.*)$/))) {
      doc.push({ type: 'heading', attrs: { level: m[1].length }, content: inline(m[2].trim()) }); i++
    } else if (/^---+\s*$/.test(line)) {
      doc.push({ type: 'horizontalRule' }); i++
    } else if ((m = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/))) {
      doc.push({ type: 'image', attrs: { src: m[2], alt: m[1] || null, title: null } }); i++
    } else if (/^\s*[-*]\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line)) {
      const ordered = /^\s*\d/.test(line)
      const item = ordered ? /^\s*\d+[.)]\s+(.*)$/ : /^\s*[-*]\s+(.*)$/
      const items = []
      while (i < lines.length && (m = lines[i].match(item))) {
        items.push({ type: 'listItem', content: [para(m[1].trim())] }); i++
      }
      doc.push({ type: ordered ? 'orderedList' : 'bulletList', content: items })
    } else if (line.startsWith('>')) {
      const buf = []
      while (i < lines.length && lines[i].startsWith('>')) buf.push(lines[i++].replace(/^>\s?/, ''))
      doc.push({ type: 'blockquote', content: [para(buf.join(' ').trim())] })
    } else if (line.trim().startsWith('|') && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1] ?? '')) {
      const head = cells(line); i += 2
      const rows = [{ type: 'tableRow', content: head.map((c) => ({ type: 'tableHeader', content: [para(c)] })) }]
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push({ type: 'tableRow', content: cells(lines[i++]).map((c) => ({ type: 'tableCell', content: [para(c)] })) })
      }
      doc.push({ type: 'table', content: rows })
    } else {
      const buf = []
      while (i < lines.length && lines[i].trim() && !/^(#{2,3}\s|[-*]\s|\d+[.)]\s|>|\||!\[|---)/.test(lines[i].trim())) buf.push(lines[i++].trim())
      if (!buf.length) buf.push(lines[i++].trim())
      doc.push(para(buf.join(' ')))
    }
  }
  return { type: 'doc', content: doc }
}

/** Splits a draft file: JSON front matter between the first two `---` lines, Markdown after. */
export function splitDraft(file) {
  const m = file.replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/)
  if (!m) throw new Error('Draft must start with ---, a JSON front matter block, then ---')
  return { meta: JSON.parse(m[1]), body: m[2] }
}
