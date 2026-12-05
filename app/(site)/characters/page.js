import { q } from '@/lib/db';
import { getPage } from '@/lib/pages';
import Rich from '@/components/Rich';

export const metadata = { title: 'Characters | DOSR' };

export default async function Characters() {
  const [template, list] = await Promise.all([
    getPage('oc-template'),
    q(
      `SELECT c.id, c.name, c.title, c.bio, c.photo_url, d.code AS division, k.code AS rank_code
       FROM characters c
       LEFT JOIN divisions d ON d.id = c.division_id
       LEFT JOIN ranks k ON k.id = c.rank_id
       WHERE c.is_published = 1 ORDER BY c.display_order, c.id`,
    ),
  ]);
  return (
    <main className="page">
      <h1>Characters</h1>
      <h2 style={{ marginTop: '1.5rem' }}>Canon cast</h2>
      <p className="mut">The canon cast of DOSR. Select Bio on a badge to read more.</p>
      {list.length === 0 && <p className="mut">No characters have been added yet.</p>}
      <div className="stage">
        <div className="badges">
          {list.map((c) => {
            const line = [c.division, c.rank_code].filter(Boolean).join(' / ');
            return (
              <article className="badge" key={c.id}>
                <div className="bh">DOSR</div>
                <div className="bp">
                  {c.title && <span className="bt">{c.title}</span>}
                  {c.photo_url ? <img src={c.photo_url} alt={`Portrait of ${c.name}`} /> : <span className="bno">No photo</span>}
                </div>
                <div className="bn">{c.name}</div>
                {line && <div className="bs">{line}</div>}
                {c.bio && (<details className="bd"><summary>Bio</summary><p>{c.bio}</p></details>)}
              </article>
            );
          })}
        </div>
      </div>
      {template && (
        <section className="card" style={{ marginTop: '2rem' }}>
          <h2>{template.title}</h2>
          <Rich text={template.body} />
        </section>
      )}
    </main>
  );
}
