'use client';

import { useEffect, useState } from 'react';

export default function Clock() {
  const [t, setT] = useState('');
  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setT(
        d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) +
          '  ' + d.toLocaleTimeString('en-GB'),
      );
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return <span className="mut" suppressHydrationWarning>{t}</span>;
}
