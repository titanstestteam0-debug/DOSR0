import { notFound } from 'next/navigation';
import { getPage } from '@/lib/pages';
import Rich from '@/components/Rich';

// Only these slugs are public pages (prologue and oc-template are shown inside other pages).
const PUBLIC = ['rules', 'join', 'faq', 'staff', 'updates'];

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const page = PUBLIC.includes(slug) ? await getPage(slug) : null;
  return { title: page ? `${page.title} | DOSR` : 'DOSR' };
}

export default async function SitePage({ params }) {
  const { slug } = await params;
  if (!PUBLIC.includes(slug)) notFound();
  const page = await getPage(slug);
  if (!page) notFound();
  return (
    <main className="page" style={{ maxWidth: '70ch' }}>
      <h1>{page.title}</h1>
      <Rich text={page.body} />
    </main>
  );
}
