import { q } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import Msg from '@/components/Msg';
import { savePage } from '@/app/actions';

export const metadata = { title: 'Site pages | DOSR' };

const WHERE = {
  prologue: 'Home (excerpt) and Lore',
  rules: '/rules',
  join: '/join',
  'oc-template': 'Characters page',
  faq: '/faq',
  staff: '/staff',
  updates: '/updates',
};

export default async function SitePages({ searchParams }) {
  await requirePerm('content.write');
  const sp = await searchParams;
  let pages = [];
  let missing = false;
  try {
    pages = await q('SELECT slug, title, body, updated_at FROM site_pages ORDER BY display_order');
  } catch {
    missing = true;
  }
  return (
    <>
      <p className="eyebrow">Content</p>
      <div className="head">
        <div>
          <h2>Site pages</h2>
          <p className="mut" style={{ maxWidth: '62ch' }}>
            Edit the text of the public pages. Format: <span className="code">## Heading</span>, <span className="code">- bullet</span>, <span className="code">1. step</span>, and a blank line between paragraphs.
          </p>
        </div>
      </div>
      <Msg sp={sp} />
      {missing && <p className="msg bad">The site_pages table does not exist yet. Run database/002-site-pages.sql first.</p>}
      <div className="card tablebox">
        <table>
          <thead><tr><th>Page</th><th>Shown on</th><th>Actions</th></tr></thead>
          <tbody>
            {pages.map((p) => (
              <tr key={p.slug}>
                <td>{p.title}</td>
                <td className="code">{WHERE[p.slug] ?? p.slug}</td>
                <td>
                  <details>
                    <summary className="btn ghost sm">Edit</summary>
                    <form action={savePage}>
                      <input type="hidden" name="slug" value={p.slug} />
                      <label htmlFor={`t-${p.slug}`}>Title</label>
                      <input id={`t-${p.slug}`} name="title" required maxLength={150} defaultValue={p.title} />
                      <label htmlFor={`b-${p.slug}`}>Text</label>
                      <textarea id={`b-${p.slug}`} name="body" rows={14} required maxLength={60000} defaultValue={p.body} style={{ minWidth: '320px' }} />
                      <button className="btn sm" style={{ marginTop: '.8rem' }}>Save page</button>
                    </form>
                  </details>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
