import Link from 'next/link';
import { getPage } from '@/lib/pages';

export default async function Home() {
  const prologue = await getPage('prologue');
  const text = prologue?.body?.replace(/\s+/g, ' ').trim() ?? '';
  const excerpt = text.length > 280 ? text.slice(0, 280).replace(/\s+\S*$/, '') + '...' : text;
  return (
    <>
      <section className="hero">
        <span className="sign">DOSR Facility, isolated rainforest continent</span>
        <h1>The dinosaurs are still alive.<br />So is the infection.</h1>
        <p>A long-term roleplay project about containment, research, and survival on a continent cut off from the outside world.</p>
        <Link className="btn" href="/join">How to join</Link>{' '}
        <Link className="btn ghost" href="/lore">Read the lore</Link>
      </section>
      {excerpt && (
        <div className="card" style={{ margin: '0 0 1.5rem' }}>
          <h3>Prologue</h3>
          <p className="mut">{excerpt}</p>
          <Link href="/lore">Read the full prologue</Link>
        </div>
      )}
      <div className="menu">
        <Link href="/lore"><b>Lore and world</b><span>Prologue, setting, infection</span></Link>
        <Link href="/structure"><b>Structure</b><span>Divisions, ranks, glossary</span></Link>
        <Link href="/rules"><b>Rules</b><span>OOC conduct and canon rules</span></Link>
        <Link href="/join"><b>How to join</b><span>Recruitment tracks</span></Link>
        <Link href="/characters"><b>Characters</b><span>OC template and canon cast</span></Link>
        <Link href="/login"><b>Personnel login</b><span>Staff access only</span></Link>
      </div>
    </>
  );
}
