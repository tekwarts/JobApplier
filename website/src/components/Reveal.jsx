// Fades and lifts its children in the first time they scroll into view (instantly with reduced motion).
// useInView(ref) is the same signal for components that animate themselves.
import { useEffect, useRef, useState } from 'react';

export function useInView(ref, threshold = .25) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (typeof IntersectionObserver !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setShown(true); io.disconnect(); } }, { threshold });
    io.observe(el); return () => io.disconnect();
  }, [ref, threshold]);
  return shown;
}

export function Reveal({ as: Tag = 'div', className = '', delay = 0, children, ...rest }) {
  const ref = useRef(null), shown = useInView(ref);
  return <Tag ref={ref} className={`reveal${shown ? ' in' : ''} ${className}`} style={{ '--delay': `${delay}ms` }} {...rest}>{children}</Tag>;
}
