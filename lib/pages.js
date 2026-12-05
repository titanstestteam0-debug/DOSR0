import { q } from '@/lib/db';

// Returns null if the page (or the site_pages table) does not exist yet, so the
// site keeps working before database/002-site-pages.sql has been run.
export async function getPage(slug) {
  try {
    const [row] = await q('SELECT slug, title, body FROM site_pages WHERE slug = ?', [slug]);
    return row ?? null;
  } catch {
    return null;
  }
}
