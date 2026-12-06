// The team on /about: code names (not real names) and illustrated portraits, each in front of their city.
// Clouds drift and the person breathes; on hover the head tilts. Edit TEAM to change people, cities or hobbies.
export const TEAM = [
  { code: 'Atlas', role: 'Cofounder · Product & Engineering', city: 'Toronto', flag: '🇨🇦',
    look: { scene: 'lake', skin: '#F3CDAE', shade: '#E3A98A', hair: '#2E241D', hairLit: '#4A3A2E', hairStyle: 'short', eyes: '#3B2A20', top: 'sweater', cloth: '#2F4A7A', clothLit: '#3E5E96', glasses: true },
    line: 'Turns “why is this form so hard?” into features. Has filled more Workday pages than anyone should.',
    hobbies: ['Cycles the Toronto waterfront all winter, snow included', 'Restores old mechanical keyboards', 'Ranks every butter tart within a 50 km radius'] },
  { code: 'Nova', role: 'Cofounder · AI & Platform', city: 'Vancouver', flag: '🇨🇦',
    look: { scene: 'mountains', skin: '#EDC09C', shade: '#D49A78', hair: '#1E1A1C', hairLit: '#3A3236', hairStyle: 'bun', eyes: '#2A1D17', top: 'jacket', cloth: '#3F6B4F', clothLit: '#538A66' },
    line: 'Teaches JobFiller to write answers that sound like you, then checks every one of them.',
    hobbies: ['Hikes the Grouse Grind before work, then writes prompts', 'Keeps a ranked map of Vancouver’s best ramen', 'Builds tiny robots out of old phones'] },
  { code: 'Pixel', role: 'UI Designer', city: 'New York', flag: '🇺🇸',
    look: { scene: 'skyline', skin: '#F6D5BC', shade: '#E6AE8E', hair: '#8C4A2B', hairLit: '#B0663E', hairStyle: 'wavy', eyes: '#4A3020', top: 'turtleneck', cloth: '#F1E6D2', clothLit: '#FBF5EA', scarf: '#D99A2B', beret: '#C8453B' },
    line: 'Makes the dock feel calm on top of the busiest job sites. Owns every sparkle you see.',
    hobbies: ['Shoots film on long walks across the Brooklyn Bridge', 'Draws a pixel-art cat a day (day 400-something)', 'Can’t pass a stationery shop without buying a notebook'] },
  { code: 'Echo', role: 'Software Engineer', city: 'Toronto', flag: '🇨🇦',
    look: { scene: 'dusk', skin: '#C98E66', shade: '#A86E4C', hair: '#161112', hairLit: '#342A2B', hairStyle: 'short', eyes: '#24170F', top: 'hoodie', cloth: '#5C6470', clothLit: '#76808D' },
    line: 'Keeps JobFiller fast on every job site, and fixes the strange ones: iframes, shadow DOM, stubborn dropdowns.',
    hobbies: ['Boulders twice a week, and plans routes like bug fixes', 'Runs a Sunday pickup basketball game on the Danforth', 'Restores a 1990s Game Boy, one tiny screw at a time'] },
];

// The painted backdrop: a watercolour sky with drifting clouds, and each person's city in the distance.
function Scene({ id, kind }) {
  const sky = { lake: ['#7FB8E8', '#D7ECFA'], mountains: ['#8DC3E6', '#E4F2F7'], skyline: ['#F2A97E', '#FCE3C6'], dusk: ['#5B6FB5', '#F3B9A0'] }[kind];
  return <>
    <defs><linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sky[0]} /><stop offset="1" stopColor={sky[1]} /></linearGradient></defs>
    <rect width="160" height="160" fill={`url(#${id}-sky)`} />
    <g className="pt-clouds" filter={`url(#${id}-soft)`} fill={kind === 'dusk' ? '#FBD6C4' : '#fff'} opacity={kind === 'skyline' || kind === 'dusk' ? .55 : .85}>
      <g><ellipse cx="34" cy="34" rx="18" ry="8" /><ellipse cx="46" cy="29" rx="12" ry="9" /><ellipse cx="24" cy="31" rx="9" ry="6" /></g>
      <g><ellipse cx="124" cy="22" rx="16" ry="6" /><ellipse cx="134" cy="18" rx="9" ry="7" /></g>
      <g><ellipse cx="170" cy="44" rx="14" ry="5" /><ellipse cx="180" cy="40" rx="8" ry="6" /></g>
    </g>
    {kind === 'lake' ? <g>
      <path d="M0 104 C20 96 40 100 60 96 S110 92 160 100 V160 H0Z" fill="#9CC59A" opacity=".75" />
      <path d="M0 112 C40 106 80 110 160 106 V160 H0Z" fill="#6FA4C9" />
      <path d="M10 118 h24 M50 124 h30 M104 116 h28" stroke="#fff" strokeOpacity=".5" strokeWidth="1.2" strokeLinecap="round" />
    </g> : null}
    {kind === 'mountains' ? <g>
      <path d="M-4 112 L30 66 L48 84 L72 52 L104 92 L124 74 L164 110 V160 H-4Z" fill="#7C9DB5" opacity=".8" />
      <path d="M30 66 L38 77 L33 75 L27 79Z M72 52 L82 66 L75 63 L68 68 L64 63Z M124 74 L131 81 L126 80 L120 83Z" fill="#fff" opacity=".9" />
      <path d="M-4 118 C30 104 60 112 90 104 S140 108 164 102 V160 H-4Z" fill="#5E8C6A" />
      <g fill="#3F6B50">{[14, 26, 132, 146].map(x => <path key={x} d={`M${x} 118 l6 -16 l6 16z`} />)}</g>
    </g> : null}
    {kind === 'dusk' ? <g>
      <g fill="#3E4A78" opacity=".8">{[[6, 92, 10], [18, 80, 12], [32, 96, 10], [114, 86, 12], [128, 74, 10], [140, 94, 14]].map(([x, y, w]) => <rect key={x} x={x} y={y} width={w} height={160 - y} />)}
        <path d="M148 94 v-30 l2 -4 v-10 l1.5 -14 l1.5 14 v10 l2 4 v30z" /></g>
      <g fill="#FFD98A">{[[9, 98], [21, 86], [22, 96], [35, 102], [117, 92], [131, 80], [131, 92], [143, 100]].map(([x, y]) => <rect key={x + '-' + y} x={x} y={y} width="2" height="2" />)}</g>
      <path d="M0 110 C40 104 80 108 160 104 V160 H0Z" fill="#4C5E95" />
      <path d="M12 118 h22 M56 124 h28 M106 116 h26" stroke="#F3B9A0" strokeOpacity=".55" strokeWidth="1.2" strokeLinecap="round" />
    </g> : null}
    {kind === 'skyline' ? <g fill="#B8806A" opacity=".55">
      {[[4, 88, 12], [18, 74, 10], [30, 94, 14], [112, 80, 12], [126, 64, 9], [137, 90, 16], [150, 78, 10]].map(([x, y, w]) => <rect key={x} x={x} y={y} width={w} height={160 - y} />)}
      <path d="M128 64 l2.5 -12 l2.5 12z" />
      <rect x="0" y="108" width="160" height="52" fill="#C99079" opacity=".6" />
    </g> : null}
  </>;
}

// Clothes: a shirt collar under a sweater, a zip jacket, or a turtleneck with a scarf.
function Clothes({ look }) {
  const { top, cloth, clothLit, scarf } = look;
  return <g className="pt-body">
    <path d="M30 160 C32 128 52 112 80 112 C108 112 128 128 130 160Z" fill={cloth} />
    <path d="M44 132 C52 122 64 117 80 116 C66 122 56 134 52 160 H40 C40 150 41 140 44 132Z" fill={clothLit} opacity=".55" />
    {top === 'sweater' ? <path d="M68 112 L80 126 L92 112 L88 110 L80 118 L72 110Z" fill="#F4F1EA" /> : null}
    {top === 'hoodie' ? <><path d="M58 116 C62 104 70 100 80 100 C90 100 98 104 102 116 C94 110 66 110 58 116Z" fill={clothLit} /><path d="M74 118 l-2 16 M86 118 l2 16" stroke="#E8ECF1" strokeWidth="1.6" strokeLinecap="round" /></> : null}
    {top === 'jacket' ? <><path d="M70 110 C72 118 76 124 80 128 C84 124 88 118 90 110" fill="none" stroke="#2D4F39" strokeWidth="3" /><path d="M80 128 V160" stroke="#C9D3CC" strokeWidth="1.6" /></> : null}
    {top === 'turtleneck' ? <><rect x="70" y="102" width="20" height="14" rx="6" fill={cloth} /><path d="M62 110 C70 119 90 119 98 110 L101 117 C93 127 67 127 59 117Z" fill={scarf} /><path d="M86 121 L93 146 L84 148 L79 123Z" fill={scarf} /><path d="M64 116 C72 122 88 122 96 116" stroke="#B87F1E" strokeWidth="1.2" fill="none" opacity=".6" /></> : null}
  </g>;
}

// A portrait: the city scene, the face (public/team/<code>.svg, made by scripts/team-avatars.mjs from DiceBear
// "Lorelei", CC0) with clothes drawn over the shoulders, then a soft light and watercolour-paper grain.
function Portrait({ code, look }) {
  const id = 'pt-' + code;
  return <svg className="tm-face" viewBox="0 0 160 160" role="img" aria-label={`${code}’s portrait`}>
    <defs>
      <clipPath id={`${id}-clip`}><circle cx="80" cy="80" r="80" /></clipPath>
      <filter id={`${id}-soft`} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6" /></filter>
      <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="10" /></filter>
      <filter id={`${id}-grain`} x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch" /><feColorMatrix values="0 0 0 0 .35  0 0 0 0 .27  0 0 0 0 .2  0 0 0 .09 0" /></filter>
    </defs>
    <g clipPath={`url(#${id}-clip)`}>
      <Scene id={id} kind={look.scene} />
      <g className="pt-person">
        <g className="pt-head"><image href={`/team/${code.toLowerCase()}.svg`} x="20" y="8" width="120" height="120" /></g>
        <Clothes look={look} />
      </g>
      <circle cx="132" cy="26" r="34" fill="#FFF8E7" opacity=".35" filter={`url(#${id}-glow)`} />
      <rect width="160" height="160" filter={`url(#${id}-grain)`} opacity=".45" />
    </g>
  </svg>;
}

export function Team() {
  return <ul className="tm">{TEAM.map((p, i) => <li key={p.code} className="tm-card" style={{ '--i': i }}>
    <Portrait code={p.code} look={p.look} />
    <div className="tm-who"><b>{p.code}</b><small>{p.role}</small><span className="tm-city"><span aria-hidden="true">{p.flag}</span> {p.city}</span></div>
    <p className="tm-line">{p.line}</p>
    <p className="tm-h">Off the clock</p>
    <ul className="tm-hobbies">{p.hobbies.map(h => <li key={h}>{h}</li>)}</ul>
  </li>)}</ul>;
}
