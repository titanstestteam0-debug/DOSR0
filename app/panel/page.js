import { q } from '@/lib/db';
import { requirePerm } from '@/lib/auth';
import Msg from '@/components/Msg';

export default async function Overview({ searchParams }) {
  const me = await requirePerm();
  const sp = await searchParams;
  const [c] = await q(
    `SELECT
       (SELECT COUNT(*) FROM divisions) AS divisions,
       (SELECT COUNT(*) FROM subdivisions) AS subdivisions,
       (SELECT COUNT(*) FROM ranks) AS ranks,
       (SELECT COUNT(*) FROM clearance_levels) AS clearance,
       (SELECT COUNT(*) FROM recruitment_tracks) AS tracks,
       (SELECT COUNT(*) FROM phases) AS phases,
       (SELECT COUNT(*) FROM facility_zones) AS zones,
       (SELECT COUNT(*) FROM roles) AS roles,
       (SELECT COUNT(*) FROM permissions) AS permissions,
       (SELECT COUNT(*) FROM personnel WHERE status = 'active') AS people,
       (SELECT COUNT(*) FROM lore_logs) AS logs,
       (SELECT COUNT(*) FROM characters) AS characters`,
  );
  const canView = me.perms.includes('resources.view');
  const canManage = me.perms.includes('personnel.manage');
  const cards = [
    canView && ['Divisions', c.divisions],
    canView && ['Subdivisions', c.subdivisions],
    canView && ['Ranks', c.ranks],
    canView && ['Clearance levels', c.clearance],
    canView && ['Recruitment tracks', c.tracks],
    canView && ['Phases', c.phases],
    canView && ['Facility zones', c.zones],
    canManage && ['Roles', c.roles],
    canManage && ['Permissions', c.permissions],
    canManage && ['Active personnel', c.people],
    ['Lore logs', c.logs],
    ['Characters', c.characters],
  ].filter(Boolean);

  return (
    <>
      <div className="readout"><span className="src">{me.division}</span><b>{me.code}</b></div>
      <Msg sp={sp} />
      <h2>Welcome, {me.name}</h2>
      <p className="mut">Role: {me.role} · Rank: {me.rank_code} · Clearance: {me.clearance}</p>
      <div className="stats">
        {cards.map(([label, n]) => (
          <div className="card" key={label}><b>{n}</b><span>{label}</span></div>
        ))}
      </div>
      {me.division === 'ER' && (
        <p className="msg">The Ethics and Risk division is advisory only: it can recommend, but has no authority to decide.</p>
      )}
    </>
  );
}
