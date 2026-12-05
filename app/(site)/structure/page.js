import { Fragment } from 'react';
import { q } from '@/lib/db';

export const metadata = { title: 'Structure | DOSR' };

export default async function Structure() {
  const [divs, subs, ranks, levels, phases] = await Promise.all([
    q('SELECT id, code, name FROM divisions WHERE is_active = 1 ORDER BY display_order'),
    q('SELECT division_id, name FROM subdivisions WHERE is_active = 1 ORDER BY display_order'),
    q('SELECT code, name FROM ranks WHERE is_active = 1 ORDER BY display_order'),
    q('SELECT code, name FROM clearance_levels WHERE is_active = 1 ORDER BY display_order'),
    q('SELECT code, name FROM phases WHERE is_active = 1 ORDER BY display_order'),
  ]);
  return (
    <main className="page">
      <h1>Structure</h1>

      <h2 style={{ marginTop: '1.5rem' }}>Divisions</h2>
      <div className="grid">
        {divs.map((d) => (
          <div className="card" key={d.id}>
            <h3><span className="code">{d.code}</span> {d.name}</h3>
            <p className="mut">{subs.filter((s) => s.division_id === d.id).map((s) => s.name).join(', ')}</p>
          </div>
        ))}
      </div>

      <h2>Division roadmap</h2>
      <div className="grid">
        {phases.map((p) => (
          <div className="card" key={p.code}>
            <h3>{p.name}</h3>
            <p className="mut code">{p.code}</p>
          </div>
        ))}
      </div>
      <p className="hint">Divisions are rolled out in phases. Details are added as the roleplay progresses.</p>

      <h2 style={{ marginTop: '2rem' }}>Rank and clearance</h2>
      <div className="twin">
        <div className="card tablebox">
          <table style={{ minWidth: 0 }}>
            <thead><tr><th>Rank key</th><th>Rank</th></tr></thead>
            <tbody>{ranks.map((r) => (<tr key={r.code}><td className="code">{r.code}</td><td>{r.name}</td></tr>))}</tbody>
          </table>
        </div>
        <div className="card tablebox">
          <table style={{ minWidth: 0 }}>
            <thead><tr><th>Level</th><th>Clearance</th></tr></thead>
            <tbody>{levels.map((l) => (<tr key={l.code}><td className="code">{l.code}</td><td>{l.name}</td></tr>))}</tbody>
          </table>
        </div>
      </div>

      <h2 style={{ marginTop: '2rem' }}>Abbreviation glossary</h2>
      <div className="twin">
        <div className="card">
          <h3>Division keys</h3>
          <dl className="gl">{divs.map((d) => (<Fragment key={d.id}><dt>{d.code}</dt><dd>{d.name}</dd></Fragment>))}</dl>
        </div>
        <div className="card">
          <h3>Rank keys</h3>
          <dl className="gl">{ranks.map((r) => (<Fragment key={r.code}><dt>{r.code}</dt><dd>{r.name}</dd></Fragment>))}</dl>
        </div>
      </div>
      <p className="hint" style={{ marginTop: '1rem' }}>
        Personnel codes look like <span className="code">DOSR-ER-SR-001</span>: division, rank, then a running number. The code changes when the rank changes.
      </p>
    </main>
  );
}
