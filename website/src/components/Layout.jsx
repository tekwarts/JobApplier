// Every page's frame: the sticky nav (section links only on the home page) and the footer.
import { STORE_URL, SUPPORT } from '../config.js';

export function StoreButton({ children = 'Add to Chrome', variant = 'primary', className = '' }) {
  return <a className={`btn btn-${variant} ${className}`} href={STORE_URL} target="_blank" rel="noopener">{children}</a>;
}

export function Nav({ sections = false }) {
  return <header className="nav"><div className="wrap">
    <a className="brand" href="/"><img src="/icon.svg" alt="" />ApplyKit</a>
    <nav aria-label="Sections">{sections ? <>
      <a href="#how">How it works</a><a href="#features">Features</a><a href="#privacy">Privacy</a><a href="#pricing">Pricing</a><a href="#faq">FAQ</a></> : null}</nav>
    <StoreButton className="btn-sm" />
  </div></header>;
}

export function Footer() {
  return <footer><div className="wrap">
    <a className="brand small" href="/"><img src="/icon.svg" alt="" />ApplyKit</a>
    <span>© {new Date().getFullYear()} ApplyKit</span>
    <div className="links"><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a><a href={`mailto:${SUPPORT}`}>Contact</a></div>
  </div></footer>;
}

export function Page({ sections, children }) {
  return <><Nav sections={sections} /><main>{children}</main><Footer /></>;
}
