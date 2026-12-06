// Every page's frame: the sticky nav (section links only on the home page) and the footer.
import { STORE_URL, SUPPORT } from '../config.js';

export function StoreButton({ children = 'Add to Chrome', variant = 'primary', className = '' }) {
  return <a className={`btn btn-${variant} ${className}`} href={STORE_URL} target="_blank" rel="noopener">{children}</a>;
}

export function Nav({ sections = false, cta = true }) {
  return <header className="nav"><div className="wrap">
    <a className="brand" href="/"><img src="/icon.svg" alt="" />JobFiller</a>
    <nav aria-label="Sections">{sections ? <>
      <a href="/#story">How it works</a><a href="/#privacy">Privacy</a><a href="/#pricing">Pricing</a></> : <a href="/">Home</a>}<a href="/welcome">Try it</a><a href="/about">About</a></nav>
    {cta ? <StoreButton className="btn-sm" /> : null}
  </div></header>;
}

export function Footer() {
  return <footer><div className="wrap">
    <a className="brand small" href="/"><img src="/icon.svg" alt="" />JobFiller</a>
    <span>© {new Date().getFullYear()} JobFiller</span>
    <div className="links"><a href="/welcome">Practice run</a><a href="/about">About</a><a href="/careers">Careers</a><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a><a href={`mailto:${SUPPORT}`}>Contact</a></div>
  </div></footer>;
}

export function Page({ sections, cta = true, children }) {
  return <><Nav sections={sections} cta={cta} /><main>{children}</main><Footer /></>;
}
