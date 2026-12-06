// The team on /about: code names (not real names) and drawn avatars that blink, float and wave on hover.
// Edit TEAM to change people, cities or hobbies.
export const TEAM = [
  { code: 'Atlas', role: 'Cofounder · Product & Engineering', city: 'Toronto', flag: '🇨🇦', look: { bg: ['#3366F0', '#6A4DF4'], skin: '#F2C7A5', hair: '#2B2118', style: 'short', extra: 'glasses' },
    line: 'Turns “why is this form so hard?” into features. Has filled more Workday pages than anyone should.',
    hobbies: ['Cycles the Toronto waterfront all winter, snow included', 'Restores old mechanical keyboards', 'Ranks every butter tart within a 50 km radius'] },
  { code: 'Nova', role: 'Cofounder · AI & Platform', city: 'Vancouver', flag: '🇨🇦', look: { bg: ['#EC4899', '#8B5CF6'], skin: '#E8B896', hair: '#1A1A1A', style: 'bun', extra: '' },
    line: 'Teaches JobFiller to write answers that sound like you, then checks every one of them.',
    hobbies: ['Hikes the Grouse Grind before work, then writes prompts', 'Keeps a ranked map of Vancouver’s best ramen', 'Builds tiny robots out of old phones'] },
  { code: 'Pixel', role: 'UI Designer', city: 'New York', flag: '🇺🇸', look: { bg: ['#12B886', '#3366F0'], skin: '#F5D0B5', hair: '#8A4B2A', style: 'curly', extra: 'beret' },
    line: 'Makes the dock feel calm on top of the busiest job sites. Owns every sparkle you see.',
    hobbies: ['Shoots film on long walks across the Brooklyn Bridge', 'Draws a pixel-art cat a day (day 400-something)', 'Can’t pass a stationery shop without buying a notebook'] },
];

// A friendly, drawn face. Eyes blink, the head floats; on hover the hand waves.
function Face({ code, look }) {
  const id = 'g-' + code, { bg, skin, hair, style, extra } = look;
  return <svg className="tm-face" viewBox="0 0 120 120" role="img" aria-label={`${code}’s avatar`}>
    <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={bg[0]} /><stop offset="1" stopColor={bg[1]} /></linearGradient></defs>
    <circle cx="60" cy="60" r="58" fill={`url(#${id})`} />
    <circle className="tm-orbit" cx="60" cy="60" r="50" fill="none" stroke="#fff" strokeOpacity=".25" strokeWidth="1.5" strokeDasharray="3 7" />
    <g className="tm-head">
      <path d="M28 120c2-22 15-32 32-32s30 10 32 32z" fill="#fff" fillOpacity=".92" />
      <rect x="53" y="76" width="14" height="12" rx="5" fill={skin} />
      {style === 'bun' ? <circle cx="60" cy="24" r="11" fill={hair} /> : null}
      {style === 'curly' ? <g fill={hair}>{[[38, 42], [46, 32], [58, 28], [70, 30], [80, 38], [84, 50], [36, 54]].map(([x, y]) => <circle key={x + '' + y} cx={x} cy={y} r="10" />)}</g> : null}
      <ellipse cx="60" cy="56" rx="23" ry="26" fill={skin} />
      {style === 'short' ? <path d="M36 52c0-18 11-26 24-26s25 8 24 26c-5-8-13-12-24-12s-19 4-24 12z" fill={hair} /> : null}
      {style === 'bun' ? <path d="M37 54c-1-17 10-25 23-25s24 8 23 25c-4-10-12-14-23-14s-19 4-23 14z" fill={hair} /> : null}
      {extra === 'beret' ? <path d="M38 40c2-12 14-17 26-15 10 2 17 8 17 15-12-5-30-6-43 0z" fill="#E5484D" /> : null}
      <g className="tm-eyes" fill="#1B1E24"><ellipse cx="51" cy="58" rx="2.8" ry="3.2" /><ellipse cx="69" cy="58" rx="2.8" ry="3.2" /></g>
      {extra === 'glasses' ? <g fill="none" stroke="#1B1E24" strokeWidth="2"><circle cx="51" cy="58" r="7" /><circle cx="69" cy="58" r="7" /><path d="M58 58h4" /></g> : null}
      <circle cx="45" cy="66" r="3.5" fill="#F08A8A" opacity=".45" /><circle cx="75" cy="66" r="3.5" fill="#F08A8A" opacity=".45" />
      <path d="M53 68c4 4 10 4 14 0" fill="none" stroke="#1B1E24" strokeWidth="2.2" strokeLinecap="round" />
    </g>
    <g className="tm-hand"><circle cx="96" cy="92" r="7" fill={skin} /><path d="M96 99v12" stroke={skin} strokeWidth="7" strokeLinecap="round" /></g>
  </svg>;
}

export function Team() {
  return <ul className="tm">{TEAM.map((p, i) => <li key={p.code} className="tm-card" style={{ '--i': i }}>
    <Face code={p.code} look={p.look} />
    <div className="tm-who"><b>{p.code}</b><small>{p.role}</small><span className="tm-city"><span aria-hidden="true">{p.flag}</span> {p.city}</span></div>
    <p className="tm-line">{p.line}</p>
    <p className="tm-h">Off the clock</p>
    <ul className="tm-hobbies">{p.hobbies.map(h => <li key={h}>{h}</li>)}</ul>
  </li>)}</ul>;
}
