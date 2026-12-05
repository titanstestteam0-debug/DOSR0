'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function NavLink({ href, className = '', exact = false, children }) {
  const path = usePathname();
  const on = exact ? path === href : path === href || path.startsWith(href + '/');
  return (
    <Link href={href} className={`${className}${on ? ' on' : ''}`.trim()} aria-current={on ? 'page' : undefined}>
      {children}
    </Link>
  );
}
