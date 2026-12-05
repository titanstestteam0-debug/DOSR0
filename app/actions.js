'use server';

import bcrypt from 'bcryptjs';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { pool, q } from '@/lib/db';
import { createSession, destroySession, requirePerm } from '@/lib/auth';
import { RES, permsFor } from '@/lib/resources';

class UserError extends Error {}

// Used so a missing account takes as long to check as a real one.
const DUMMY_HASH = bcrypt.hashSync('dosr-dummy-password', 12);

const str = (fd, k, max = 255) => String(fd.get(k) ?? '').trim().slice(0, max);
const num = (fd, k) => Number.parseInt(String(fd.get(k) ?? ''), 10);
const go = (path, kind, msg) => redirect(`${path}?${kind}=${encodeURIComponent(msg)}`);
const fail = (path, e) =>
  go(path, 'error', e instanceof UserError ? e.message : 'Something went wrong. Please try again.');

async function withTx(fn) {
  const c = await pool.getConnection();
  try {
    await c.beginTransaction();
    const out = await fn(c);
    await c.commit();
    return out;
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}

async function audit(c, actor, action, type, id, detail) {
  await c.query(
    'INSERT INTO audit_log (actor_id, action, target_type, target_id, detail) VALUES (?,?,?,?,?)',
    [actor, action, type, String(id), JSON.stringify(detail ?? {})],
  );
}

// Builds DOSR-<division>-<rank>-<NNN> using the per-division/rank counter.
async function nextCode(c, div, rank) {
  const [[d]] = await c.query('SELECT code FROM divisions WHERE id = ? AND is_active = 1', [div]);
  const [[k]] = await c.query('SELECT code FROM ranks WHERE id = ? AND is_active = 1', [rank]);
  if (!d || !k) throw new UserError('Choose a valid division and rank.');
  await c.query(
    `INSERT INTO personnel_code_counters (division_id, rank_id, last_seq) VALUES (?,?,1)
     ON DUPLICATE KEY UPDATE last_seq = last_seq + 1`,
    [div, rank],
  );
  const [[n]] = await c.query(
    'SELECT last_seq FROM personnel_code_counters WHERE division_id = ? AND rank_id = ?',
    [div, rank],
  );
  return `DOSR-${d.code}-${k.code}-${String(n.last_seq).padStart(3, '0')}`;
}

/* ------------------------------ login / logout ------------------------------ */

export async function login(fd) {
  const code = str(fd, 'code', 24).toUpperCase();
  const pw = String(fd.get('password') ?? '').slice(0, 200);
  const bad = 'Wrong ID code or password.';

  const [u] = await q(
    `SELECT id, password_hash, status, (locked_until IS NOT NULL AND locked_until > NOW()) AS locked
     FROM personnel WHERE personnel_code = ?`,
    [code],
  );

  if (!u) {
    // An old code from before a rank change: after the password checks out, point to the new code.
    const [h] = await q(
      `SELECT p.password_hash, p.personnel_code FROM personnel_code_history h
       JOIN personnel p ON p.id = h.personnel_id
       WHERE h.old_code = ? ORDER BY h.id DESC LIMIT 1`,
      [code],
    );
    const ok = await bcrypt.compare(pw, h?.password_hash ?? DUMMY_HASH);
    if (h && ok) return go('/login', 'error', `That code was replaced after a rank change. Use ${h.personnel_code}.`);
    return go('/login', 'error', bad);
  }

  if (u.locked) return go('/login', 'error', 'Too many attempts. Try again in 15 minutes.');

  const ok = await bcrypt.compare(pw, u.password_hash);
  if (!ok) {
    await q(
      `UPDATE personnel
       SET locked_until = IF(failed_logins + 1 >= 5, DATE_ADD(NOW(), INTERVAL 15 MINUTE), locked_until),
           failed_logins = failed_logins + 1
       WHERE id = ?`,
      [u.id],
    );
    return go('/login', 'error', bad);
  }
  if (u.status !== 'active') return go('/login', 'error', 'This account is archived. Contact an admin.');

  await q('UPDATE personnel SET failed_logins = 0, locked_until = NULL, last_login_at = NOW() WHERE id = ?', [u.id]);
  await createSession(u.id);
  return redirect('/panel');
}

export async function logout() {
  await destroySession();
  redirect('/');
}

/* -------------------------------- personnel -------------------------------- */

export async function createPersonnel(fd) {
  const me = await requirePerm('personnel.manage');
  const name = str(fd, 'name', 120);
  const pw = String(fd.get('password') ?? '');
  const div = num(fd, 'division');
  const rank = num(fd, 'rank');
  const role = num(fd, 'role');
  const clr = num(fd, 'clearance');
  let code;
  try {
    if (!name || ![div, rank, role, clr].every(Number.isInteger)) throw new UserError('Fill in every field.');
    if (pw.length < 10) throw new UserError('The password must be at least 10 characters.');
    const hash = await bcrypt.hash(pw, 12);
    code = await withTx(async (c) => {
      const next = await nextCode(c, div, rank);
      const [r] = await c.query(
        `INSERT INTO personnel
           (personnel_code, character_name, password_hash, division_id, rank_id, role_id, clearance_id, created_by)
         VALUES (?,?,?,?,?,?,?,?)`,
        [next, name, hash, div, rank, role, clr, me.id],
      );
      await audit(c, me.id, 'personnel.create', 'personnel', r.insertId, { code: next });
      return next;
    });
  } catch (e) {
    return fail('/panel/personnel', e);
  }
  revalidatePath('/panel/personnel');
  return go('/panel/personnel', 'ok', `Account created. Login code: ${code}`);
}

export async function changeRank(fd) {
  const me = await requirePerm('personnel.manage');
  const id = num(fd, 'id');
  const rank = num(fd, 'rank');
  let next;
  try {
    next = await withTx(async (c) => {
      const [[p]] = await c.query(
        'SELECT division_id, rank_id, personnel_code FROM personnel WHERE id = ? FOR UPDATE',
        [id],
      );
      if (!p) throw new UserError('Account not found.');
      if (p.rank_id === rank) throw new UserError('The rank has not changed.');
      const code = await nextCode(c, p.division_id, rank);
      await c.query('UPDATE personnel SET rank_id = ?, personnel_code = ? WHERE id = ?', [rank, code, id]);
      await c.query(
        'INSERT INTO personnel_code_history (personnel_id, old_code, new_code, changed_by) VALUES (?,?,?,?)',
        [id, p.personnel_code, code, me.id],
      );
      await audit(c, me.id, 'personnel.rank_change', 'personnel', id, { from: p.personnel_code, to: code });
      return code;
    });
  } catch (e) {
    return fail('/panel/personnel', e);
  }
  revalidatePath('/panel/personnel');
  return go('/panel/personnel', 'ok', `Rank changed. New code: ${next}`);
}

export async function resetPassword(fd) {
  const me = await requirePerm('personnel.manage');
  const id = num(fd, 'id');
  const pw = String(fd.get('password') ?? '');
  try {
    if (pw.length < 10) throw new UserError('The password must be at least 10 characters.');
    const hash = await bcrypt.hash(pw, 12);
    await withTx(async (c) => {
      await c.query(
        'UPDATE personnel SET password_hash = ?, failed_logins = 0, locked_until = NULL WHERE id = ?',
        [hash, id],
      );
      await audit(c, me.id, 'personnel.reset_password', 'personnel', id, {});
    });
  } catch (e) {
    return fail('/panel/personnel', e);
  }
  return go('/panel/personnel', 'ok', 'Password updated.');
}

export async function toggleArchive(fd) {
  const me = await requirePerm('personnel.manage');
  const id = num(fd, 'id');
  try {
    if (id === me.id) throw new UserError('You cannot archive your own account.');
    await withTx(async (c) => {
      await c.query(
        "UPDATE personnel SET status = IF(status = 'active', 'archived', 'active') WHERE id = ?",
        [id],
      );
      await audit(c, me.id, 'personnel.toggle_archive', 'personnel', id, {});
    });
  } catch (e) {
    return fail('/panel/personnel', e);
  }
  revalidatePath('/panel/personnel');
  return go('/panel/personnel', 'ok', 'Status updated.');
}

/* ------------------------------- master data ------------------------------- */

export async function saveResource(fd) {
  const slug = str(fd, 'slug', 40);
  const r = RES[slug];
  if (!r) return go('/panel', 'error', 'Unknown resource.');
  await requirePerm(permsFor(r).edit);
  const path = `/panel/data/${slug}`;
  const id = num(fd, 'id');
  const name = str(fd, 'name', 150);
  const order = num(fd, 'display_order') || 0;
  const active = fd.get('is_active') === '0' ? 0 : 1;
  let code = str(fd, 'code', 64);
  if (r.upper) code = code.toUpperCase();
  const div = num(fd, 'division_id');
  try {
    if (!name) throw new UserError('Name is required.');
    if (r.parent) {
      if (!Number.isInteger(div)) throw new UserError('Choose a division.');
      if (id) {
        await q('UPDATE subdivisions SET division_id = ?, name = ?, display_order = ?, is_active = ? WHERE id = ?', [div, name, order, active, id]);
      } else {
        await q('INSERT INTO subdivisions (division_id, name, display_order, is_active) VALUES (?,?,?,?)', [div, name, order, active]);
      }
    } else {
      if (!code) throw new UserError('Code is required.');
      if (id) {
        await q(`UPDATE ${r.table} SET code = ?, name = ?, display_order = ?, is_active = ? WHERE id = ?`, [code, name, order, active, id]);
      } else {
        await q(`INSERT INTO ${r.table} (code, name, display_order, is_active) VALUES (?,?,?,?)`, [code, name, order, active]);
      }
    }
  } catch (e) {
    if (e?.code === 'ER_DUP_ENTRY') return go(path, 'error', 'That code or name already exists.');
    return fail(path, e);
  }
  revalidatePath(path);
  return go(path, 'ok', 'Saved.');
}

export async function deleteResource(fd) {
  const slug = str(fd, 'slug', 40);
  const r = RES[slug];
  if (!r) return go('/panel', 'error', 'Unknown resource.');
  await requirePerm(permsFor(r).edit);
  const path = `/panel/data/${slug}`;
  try {
    await q(`DELETE FROM ${r.table} WHERE id = ?`, [num(fd, 'id')]);
  } catch (e) {
    if (e?.code === 'ER_ROW_IS_REFERENCED_2' || e?.errno === 1451) {
      return go(path, 'error', 'It is still in use. Set it to inactive instead of deleting it.');
    }
    return fail(path, e);
  }
  revalidatePath(path);
  return go(path, 'ok', 'Deleted.');
}

/* ----------------------------- lore logs, characters ----------------------------- */

export async function saveLog(fd) {
  const me = await requirePerm('content.write');
  const id = num(fd, 'id');
  const title = str(fd, 'title', 200);
  const date = str(fd, 'log_date', 80);
  const body = str(fd, 'body', 20000);
  try {
    if (!title || !date || !body) throw new UserError('Fill in the title, date and entry.');
    if (id) await q('UPDATE lore_logs SET title = ?, log_date = ?, body = ? WHERE id = ?', [title, date, body, id]);
    else await q('INSERT INTO lore_logs (title, log_date, body, author_id) VALUES (?,?,?,?)', [title, date, body, me.id]);
  } catch (e) {
    return fail('/panel/logs', e);
  }
  revalidatePath('/lore');
  revalidatePath('/panel/logs');
  return go('/panel/logs', 'ok', 'Log saved.');
}

export async function deleteLog(fd) {
  await requirePerm('content.write');
  await q('DELETE FROM lore_logs WHERE id = ?', [num(fd, 'id')]);
  revalidatePath('/lore');
  revalidatePath('/panel/logs');
  return go('/panel/logs', 'ok', 'Log deleted.');
}

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

async function uploadPhoto(file) {
  if (!file || typeof file === 'string' || file.size === 0) return null;
  if (!IMAGE_TYPES.includes(file.type)) throw new UserError('The photo must be a JPG, PNG, WebP or GIF image.');
  if (file.size > 4 * 1024 * 1024) throw new UserError('The photo must be 4 MB or smaller.');
  if (!process.env.BLOB_READ_WRITE_TOKEN) throw new UserError('Photo storage is not set up yet (BLOB_READ_WRITE_TOKEN).');
  const { put } = await import('@vercel/blob');
  const ext = file.type.split('/')[1];
  const blob = await put(`characters/photo.${ext}`, file, { access: 'public', addRandomSuffix: true });
  return blob.url;
}

export async function saveCharacter(fd) {
  const me = await requirePerm('content.write');
  const id = num(fd, 'id');
  const name = str(fd, 'name', 120);
  const title = str(fd, 'title', 120) || null;
  const div = num(fd, 'division_id');
  const rank = num(fd, 'rank_id');
  const bio = str(fd, 'bio', 5000) || null;
  const order = num(fd, 'display_order') || 0;
  try {
    if (!name) throw new UserError('Name is required.');
    const photo = await uploadPhoto(fd.get('photo'));
    const vals = [name, title, Number.isInteger(div) ? div : null, Number.isInteger(rank) ? rank : null, bio, order];
    if (id) {
      await q('UPDATE characters SET name = ?, title = ?, division_id = ?, rank_id = ?, bio = ?, display_order = ? WHERE id = ?', [...vals, id]);
      if (photo) await q('UPDATE characters SET photo_url = ? WHERE id = ?', [photo, id]);
      else if (fd.get('remove_photo') === 'on') await q('UPDATE characters SET photo_url = NULL WHERE id = ?', [id]);
    } else {
      await q('INSERT INTO characters (name, title, division_id, rank_id, bio, display_order, photo_url, created_by) VALUES (?,?,?,?,?,?,?,?)', [...vals, photo, me.id]);
    }
  } catch (e) {
    return fail('/panel/characters', e);
  }
  revalidatePath('/characters');
  revalidatePath('/panel/characters');
  return go('/panel/characters', 'ok', 'Character saved.');
}

export async function deleteCharacter(fd) {
  await requirePerm('content.write');
  await q('DELETE FROM characters WHERE id = ?', [num(fd, 'id')]);
  revalidatePath('/characters');
  revalidatePath('/panel/characters');
  return go('/panel/characters', 'ok', 'Character deleted.');
}

/* ------------------------- site pages, role/permission matrix ------------------------- */

export async function savePage(fd) {
  const me = await requirePerm('content.write');
  const slug = str(fd, 'slug', 40);
  const title = str(fd, 'title', 150);
  const body = str(fd, 'body', 60000);
  try {
    if (!title || !body) throw new UserError('Fill in the title and the text.');
    const [p] = await q('SELECT slug FROM site_pages WHERE slug = ?', [slug]);
    if (!p) throw new UserError('Page not found.');
    await q('UPDATE site_pages SET title = ?, body = ?, updated_by = ? WHERE slug = ?', [title, body, me.id, slug]);
  } catch (e) {
    return fail('/panel/pages', e);
  }
  revalidatePath('/', 'layout');
  return go('/panel/pages', 'ok', 'Page saved.');
}

export async function saveMatrix(fd) {
  const me = await requirePerm('personnel.manage');
  const pairs = fd
    .getAll('rp')
    .map(String)
    .filter((v) => /^\d+:\d+$/.test(v))
    .map((v) => v.split(':').map(Number));
  try {
    const [adm] = await q(
      "SELECT r.id AS rid, p.id AS pid FROM roles r JOIN permissions p ON p.code = 'personnel.manage' WHERE r.code = 'ADMIN'",
    );
    if (!adm || !pairs.some(([r, p]) => r === adm.rid && p === adm.pid)) {
      throw new UserError('The ADMIN role must keep the personnel.manage permission.');
    }
    await withTx(async (c) => {
      await c.query(
        `DELETE FROM role_permissions
         WHERE role_id IN (SELECT id FROM roles WHERE is_active = 1)
           AND permission_id IN (SELECT id FROM permissions WHERE is_active = 1)`,
      );
      for (const [r, p] of pairs) {
        await c.query('INSERT IGNORE INTO role_permissions (role_id, permission_id) VALUES (?,?)', [r, p]);
      }
      await audit(c, me.id, 'access.matrix_save', 'role_permissions', 'all', { count: pairs.length });
    });
  } catch (e) {
    return fail('/panel/matrix', e);
  }
  revalidatePath('/panel/matrix');
  return go('/panel/matrix', 'ok', 'Permissions saved.');
}
