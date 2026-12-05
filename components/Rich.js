// Small, safe text format used for site pages (no HTML is ever rendered):
//   ## Heading      - bullet      1. numbered step      blank line = new paragraph
export default function Rich({ text }) {
  const blocks = [];
  let list = null;
  const flush = () => { if (list) { blocks.push(list); list = null; } };
  String(text ?? '').split('\n').forEach((raw, i) => {
    const line = raw.trimEnd();
    let m;
    if (!line.trim()) { flush(); return; }
    if ((m = line.match(/^##\s+(.*)/))) { flush(); blocks.push({ t: 'h', v: m[1], k: i }); return; }
    if ((m = line.match(/^[-*]\s+(.*)/))) {
      if (!list || list.t !== 'ul') { flush(); list = { t: 'ul', items: [], k: i }; }
      list.items.push(m[1]); return;
    }
    if ((m = line.match(/^\d+\.\s+(.*)/))) {
      if (!list || list.t !== 'ol') { flush(); list = { t: 'ol', items: [], k: i }; }
      list.items.push(m[1]); return;
    }
    flush();
    blocks.push({ t: 'p', v: line, k: i });
  });
  flush();
  return blocks.map((b) => {
    if (b.t === 'h') return <h3 key={b.k} style={{ marginTop: '1.5rem' }}>{b.v}</h3>;
    if (b.t === 'p') return <p key={b.k}>{b.v}</p>;
    const Tag = b.t;
    return <Tag key={b.k}>{b.items.map((x, j) => <li key={j}>{x}</li>)}</Tag>;
  });
}
