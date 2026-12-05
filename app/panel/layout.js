import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { logout } from '@/app/actions';
import { q } from '@/lib/db';
import { RES, permsFor } from '@/lib/resources';
import NavLink from '@/components/NavLink';
import Clock from '@/components/Clock';

export const metadata = { title: 'Panel | DOSR' };

export default async function PanelLayout({ children }) {
  const me = await getSession();
  if (!me) redirect('/login');
  const can = (p) => me.perms.includes(p);

  // Real round trip to the database, shown next to "Online".
  let ms = null;
  const t0 = Date.now();
  try { await q('SELECT 1'); ms = Date.now() - t0; } catch { ms = null; }

  const groups = {};
  for (const [slug, r] of Object.entries(RES)) {
    if (!can(permsFor(r).view)) continue;
    (groups[r.group] ||= []).push([`/panel/data/${slug}`, r.title]);
  }
  if (can('personnel.manage')) (groups['Access control'] ||= []).push(['/panel/matrix', 'Role \u2194 Permissions']);

  const Group = ({ name, items }) =>
    items?.length ? (
      <div>
        <p className="grp">{name}</p>
        {items.map(([href, title]) => (
          <NavLink key={href} className="nav" href={href}>{title}</NavLink>
        ))}
      </div>
    ) : null;

  const content = can('content.write')
    ? [['/panel/logs', 'Lore logs'], ['/panel/characters', 'Characters'], ['/panel/pages', 'Site pages']]
    : [];

  return (
    <div className="app">
      <aside>
        <Link className="logo" href="/">DOSR</Link>
        <span className="sub">Command console</span>
        <NavLink className="nav" href="/panel" exact>Overview</NavLink>
        {can('personnel.manage') && <NavLink className="nav" href="/panel/personnel">Personnel</NavLink>}
        <Group name="Org structure" items={groups['Org structure']} />
        <Group name="Operations" items={groups['Operations']} />
        <Group name="Content" items={content} />
        <Group name="Access control" items={groups['Access control']} />
        <div className="who">
          <Link className="btn ghost sm" href="/">Homepage</Link>
          <form action={logout}><button className="btn ghost sm">Sign out</button></form>
        </div>
      </aside>
      <div>
        <div className="topbar">
          <span className={ms === null ? 'dot off' : 'dot'} />
          {ms === null ? <span style={{ color: 'var(--bad)' }}>Database unreachable</span> : <>Online <span className="mut code">{ms}ms</span></>}
          <span className="sp" />
          <Clock />
          <span className="chip"><b>{me.name}</b><small className="code">{me.code}</small></span>
        </div>
        <main className="panel">{children}</main>
      </div>
    </div>
  );
}
