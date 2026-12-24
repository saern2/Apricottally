/** Articles are plain text: a blank line starts a paragraph, "## " a heading and "- " a list. */
export function Text({ text }: { text: string }) {
  return text.split(/\n\s*\n/).filter((b) => b.trim()).map((block, i) => {
    const t = block.trim();
    if (t.startsWith("## ")) { const [h, ...rest] = t.slice(3).split("\n"); return <div key={i}><h2>{h}</h2>{rest.length > 0 && <Text text={rest.join("\n")} />}</div>; }
    const lines = t.split("\n");
    if (lines.every((l) => l.startsWith("- "))) return <ul key={i}>{lines.map((l, j) => <li key={j}>{l.slice(2)}</li>)}</ul>;
    return <p key={i}>{t}</p>;
  });
}
