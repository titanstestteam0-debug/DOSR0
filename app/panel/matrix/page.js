import { q } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import Msg from '@/components/Msg';
import { saveMatrix } from '@/app/actions';

export const metadata = { title: 'Role and permissions | DOSR' };

export default async function Matrix({ searchParams }) {
  await requirePerm('personnel.manage');
  const sp = await searchParams;
  const [roles, perms, links] = await Promise.all([
    q('SELECT id, code, name FROM roles WHERE is_active = 1 ORDER BY display_order'),
    q('SELECT id, code, name FROM permissions WHERE is_active = 1 ORDER BY display_order'),
    q('SELECT role_id, permission_id FROM role_permissions'),
  ]);
  const on = new Set(links.map((l) => `${l.role_id}:${l.permission_id}`));
  return (
    <>
      <p className="eyebrow">Access control</p>
      <div className="head">
        <div>
          <h2>Role &harr; Permissions</h2>
          <p className="mut" style={{ maxWidth: '62ch' }}>Tick what each role may do, then save. The ADMIN role always keeps personnel.manage so you cannot lock yourself out.</p>
        </div>
      </div>
      <Msg sp={sp} />
      <form action={saveMatrix}>
        <div className="card tablebox">
          <table>
            <thead>
              <tr><th>Role</th>{perms.map((p) => (<th key={p.id} title={p.name}>{p.code}</th>))}</tr>
            </thead>
            <tbody>
              {roles.map((r) => (
                <tr key={r.id}>
                  <td>{r.name} <span className="code mut">({r.code})</span></td>
                  {perms.map((p) => (
                    <td key={p.id}>
                      <input type="checkbox" name="rp" value={`${r.id}:${p.id}`} defaultChecked={on.has(`${r.id}:${p.id}`)} aria-label={`${r.name}: ${p.code}`} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button className="btn" style={{ marginTop: '1rem' }}>Save permissions</button>
      </form>
    </>
  );
}
