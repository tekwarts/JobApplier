// Fades and lifts its children in the first time they scroll into view (instantly with reduced motion).
import { useEffect, useRef, useState } from 'react';

export function Reveal({ as: Tag = 'div', className = '', delay = 0, children, ...rest }) {
  const ref = useRef(null), [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (typeof IntersectionObserver !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { threshold: .25 });
    io.observe(el); return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`reveal${shown ? ' in' : ''} ${className}`} style={{ '--delay': `${delay}ms` }} {...rest}>{children}</Tag>;
}
