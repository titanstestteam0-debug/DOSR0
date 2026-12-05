import Link from 'next/link';
import { getSession } from '@/lib/auth';
import NavLink from '@/components/NavLink';

export default async function SiteLayout({ children }) {
  const me = await getSession();
  return (
    <div className="wrap">
      <nav className="top">
        <Link className="logo" href="/">DOSR</Link>
        <NavLink href="/" exact>Home</NavLink>
        <NavLink href="/lore">Lore</NavLink>
        <NavLink href="/structure">Structure</NavLink>
        <NavLink href="/rules">Rules</NavLink>
        <NavLink href="/join">Join</NavLink>
        <NavLink href="/characters">Characters</NavLink>
        <Link className="btn sm" href={me ? '/panel' : '/login'}>{me ? 'Panel' : 'Login'}</Link>
      </nav>
      {children}
      <footer className="site-foot">
        <Link href="/faq">FAQ</Link>
        <Link href="/staff">Staff and contact</Link>
        <Link href="/updates">Updates log</Link>
      </footer>
    </div>
  );
}
