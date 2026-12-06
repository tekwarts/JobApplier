// The team on /about: first name, role, city, what they do and what they do off the clock.
// Edit TEAM to change people, cities or hobbies.
export const TEAM = [
  { code: 'Eddie', role: 'Cofounder · Product & Engineering', city: 'Toronto', flag: '🇨🇦',
    line: 'Turns “why is this form so hard?” into features. Has filled more Workday pages than anyone should.',
    hobbies: ['Cycles the Toronto waterfront all winter, snow included', 'Restores old mechanical keyboards', 'Ranks every butter tart within a 50 km radius'] },
  { code: 'Rachel', role: 'Cofounder · AI & Platform', city: 'Vancouver', flag: '🇨🇦',
    line: 'Teaches JobFiller to write answers that sound like you, then checks every one of them.',
    hobbies: ['Hikes the Grouse Grind before work, then writes prompts', 'Keeps a ranked map of Vancouver’s best ramen', 'Builds tiny robots out of old phones'] },
  { code: 'John', role: 'UI Designer', city: 'New York', flag: '🇺🇸',
    line: 'Makes the dock feel calm on top of the busiest job sites. Owns every sparkle you see.',
    hobbies: ['Shoots film on long walks across the Brooklyn Bridge', 'Draws a pixel-art cat a day (day 400-something)', 'Can’t pass a stationery shop without buying a notebook'] },
  { code: 'Richard', role: 'Software Engineer', city: 'Toronto', flag: '🇨🇦',
    line: 'Keeps JobFiller fast on every job site, and fixes the strange ones: iframes, shadow DOM, stubborn dropdowns.',
    hobbies: ['Boulders twice a week, and plans routes like bug fixes', 'Runs a Sunday pickup basketball game on the Danforth', 'Restores a 1990s Game Boy, one tiny screw at a time'] },
];

export function Team() {
  return <ul className="tm">{TEAM.map((p, i) => <li key={p.code} className="tm-card" style={{ '--i': i }}>
    <div className="tm-who"><b>{p.code}</b><small>{p.role}</small><span className="tm-city"><span aria-hidden="true">{p.flag}</span> {p.city}</span></div>
    <p className="tm-line">{p.line}</p>
    <p className="tm-h">Off the clock</p>
    <ul className="tm-hobbies">{p.hobbies.map(h => <li key={h}>{h}</li>)}</ul>
  </li>)}</ul>;
}
