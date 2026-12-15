/**
 * Inline emphasis for streamed replies: **bold** first (it may contain a
 * single *), then *italic* in the plain stretches. A ** still waiting for its
 * closing pair while a reply streams is hidden rather than shown raw — raw
 * asterisks in chat were the bug this replaces. Mirrors the website's
 * components/ChatMarkdown.tsx.
 */
export function inlineSegments(
  text: string
): Array<{ kind: "text" | "bold" | "italic"; text: string }> {
  let line = text;
  const pairs = line.match(/\*\*/g)?.length ?? 0;
  if (pairs % 2 === 1) {
    const at = line.lastIndexOf("**");
    line = line.slice(0, at) + line.slice(at + 2);
  }
  const out: Array<{ kind: "text" | "bold" | "italic"; text: string }> = [];
  const italics = (chunk: string) => {
    const re = /\*([^\s*](?:[^*\n]*?[^\s*])?)\*/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(chunk)) !== null) {
      if (m.index > last) out.push({ kind: "text", text: chunk.slice(last, m.index) });
      out.push({ kind: "italic", text: m[1] });
      last = re.lastIndex;
    }
    if (last < chunk.length) out.push({ kind: "text", text: chunk.slice(last) });
  };
  const bold = /\*\*(.+?)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = bold.exec(line)) !== null) {
    if (m.index > last) italics(line.slice(last, m.index));
    out.push({ kind: "bold", text: m[1].replace(/\*([^*]+)\*/g, "$1") });
    last = bold.lastIndex;
  }
  if (last < line.length) italics(line.slice(last));
  return out;
}
