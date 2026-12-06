// The team on /about: first name, role, city, what they do, and an optional one-line personal note (fun).
// Edit TEAM to change people.
export const TEAM = [
  { code: 'Eddie', role: 'Cofounder · Product & Engineering', city: 'Toronto', flag: '🇨🇦',
    line: 'Turns “why is this form so hard?” into features. Has filled more Workday pages than anyone should.',
    fun: 'A devoted Lord of the Rings fan and a regular at Indigo, where a quick visit usually turns into a whole afternoon among the shelves.' },
  { code: 'Rachel', role: 'Cofounder · AI & Platform', city: 'Vancouver', flag: '🇨🇦',
    line: 'Teaches JobFiller to write answers that sound like you, then checks every one of them.',
    fun: 'A devoted Harry Potter fan who also loves a slow browse at Indigo, and a patisserie lover always on the hunt for the perfect croissant.' },
  { code: 'Jessica', role: 'UI Designer', city: 'New York', flag: '🇺🇸',
    line: 'Makes the dock feel calm on top of the busiest job sites. Owns every sparkle you see.',
    fun: 'Happiest with a sketchbook and a good coffee, and always noticing the small details in everyday design, from signs to menus.' },
  { code: 'Richard', role: 'Software Engineer', city: 'Toronto', flag: '🇨🇦',
    line: 'Keeps JobFiller fast on every job site, and fixes the strange ones: iframes, shadow DOM, stubborn dropdowns.',
    fun: 'Loves a good puzzle, at work or away from it: the weirder the bug, the better the weekend story.' },
];

export function Team() {
  return <ul className="tm">{TEAM.map((p, i) => <li key={p.code} className="tm-card" style={{ '--i': i }}>
    <div className="tm-who"><b>{p.code}</b><small>{p.role}</small><span className="tm-city"><span aria-hidden="true">{p.flag}</span> {p.city}</span></div>
    <p className="tm-line">{p.line}</p>
    {p.fun ? <p className="tm-fun">{p.fun}</p> : null}
  </li>)}</ul>;
}
