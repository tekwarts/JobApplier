// Small country flags as SVG shapes (emoji flags differ by OS and don't render on Windows).
const R = (x, y, w, h, fill) => ({ d: `M${x} ${y}h${w}v${h}h${-w}z`, fill });
const C = (cx, cy, r, fill) => ({ d: `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`, fill });
const L = (d, stroke, sw) => ({ d, fill: 'none', stroke, sw });
const star = (cx, cy, r, fill) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .42 : r; d += (i ? 'L' : 'M') + (cx + rr * Math.cos(a)).toFixed(2) + ' ' + (cy + rr * Math.sin(a)).toFixed(2); } return { d: d + 'Z', fill }; };
const h3 = (a, b, c) => [R(0, 0, 30, 6.67, a), R(0, 6.67, 30, 6.67, b), R(0, 13.33, 30, 6.67, c)];
const v3 = (a, b, c) => [R(0, 0, 10, 20, a), R(10, 0, 10, 20, b), R(20, 0, 10, 20, c)];
const uk = (w, h) => [L(`M0 0L${w} ${h}M${w} 0L0 ${h}`, '#fff', h / 5), L(`M0 0L${w} ${h}M${w} 0L0 ${h}`, '#C8102E', h / 14), R(w * .4167, 0, w / 6, h, '#fff'), R(0, h * .375, w, h / 4, '#fff'), R(w * .45, 0, w / 10, h, '#C8102E'), R(0, h * .425, w, h * .15, '#C8102E')];
const us = [R(0, 0, 30, 20, '#fff')]; for (let i = 0; i < 7; i++) us.push(R(0, +(i * 40 / 13).toFixed(2), 30, 1.54, '#B22234')); us.push(R(0, 0, 12, 10.77, '#3C3B6E'));
export const SHAPES = {
  CA: [R(0, 0, 30, 20, '#fff'), R(0, 0, 7.5, 20, '#D52B1E'), R(22.5, 0, 7.5, 20, '#D52B1E'), { d: 'M15 4L16.2 7L18 6.2L17.4 10L19.6 8.8L19.2 10.6L21 11L17.8 13.6L18.2 14.6L15.4 14.2L15.4 17L14.6 17L14.6 14.2L11.8 14.6L12.2 13.6L9 11L10.8 10.6L10.4 8.8L12.6 10L12 6.2L13.8 7Z', fill: '#D52B1E' }],
  US: us, GB: [R(0, 0, 30, 20, '#012169'), ...uk(30, 20)],
  AU: [R(0, 0, 30, 20, '#012169'), ...uk(15, 10), star(7.5, 15, 2.2, '#fff'), star(22.5, 4, 1.2, '#fff'), star(19, 9, 1.2, '#fff'), star(26, 8, 1.2, '#fff'), star(22.5, 16, 1.2, '#fff')],
  NZ: [R(0, 0, 30, 20, '#012169'), ...uk(15, 10), star(22, 5, 1.3, '#C8102E'), star(19.5, 10, 1.3, '#C8102E'), star(25, 9, 1.3, '#C8102E'), star(22, 15.5, 1.3, '#C8102E')],
  DE: h3('#1B1B1B', '#DD0000', '#FFCE00'), NL: h3('#AE1C28', '#fff', '#21468B'),
  IN: [...h3('#FF9933', '#fff', '#138808'), L('M12.6 10a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0z', '#000080', .6)],
  FR: v3('#002395', '#fff', '#ED2939'), IE: v3('#169B62', '#fff', '#FF883E'), MX: [...v3('#006847', '#fff', '#CE1126'), C(15, 10, 2, '#8C6A3F')],
  ES: [R(0, 0, 30, 20, '#AA151B'), R(0, 5, 30, 10, '#F1BF00')], JP: [R(0, 0, 30, 20, '#fff'), C(15, 10, 6, '#BC002D')],
  CN: [R(0, 0, 30, 20, '#DE2910'), star(5.5, 5.5, 3, '#FFDE00'), star(10.5, 2.2, .9, '#FFDE00'), star(12.4, 4.2, .9, '#FFDE00'), star(12.4, 7, .9, '#FFDE00'), star(10.5, 9, .9, '#FFDE00')],
  SG: [R(0, 0, 30, 10, '#EF3340'), R(0, 10, 30, 10, '#fff'), C(7, 5, 3.3, '#fff'), C(8.4, 5, 3.1, '#EF3340'), C(11.6, 3.4, .6, '#fff'), C(13, 5, .6, '#fff'), C(12.4, 7, .6, '#fff'), C(10.6, 7, .6, '#fff'), C(10.1, 5, .6, '#fff')],
};
const NAMES = { canada: 'CA', 'united states': 'US', usa: 'US', 'united states of america': 'US', 'united kingdom': 'GB', uk: 'GB', england: 'GB', australia: 'AU', 'new zealand': 'NZ', germany: 'DE', netherlands: 'NL', india: 'IN', france: 'FR', ireland: 'IE', mexico: 'MX', spain: 'ES', japan: 'JP', china: 'CN', singapore: 'SG' };
export const flagCode = country => { const s = String(country || '').trim(); return SHAPES[s.toUpperCase()] ? s.toUpperCase() : NAMES[s.toLowerCase()] || ''; };
export const COUNTRIES = ['Canada', 'United States', 'United Kingdom', 'Australia', 'Germany', 'India', 'France', 'Ireland', 'Netherlands', 'Singapore', 'Japan', 'Mexico', 'Spain', 'New Zealand', 'China'];
export const CURRENCIES = [['CAD', 'Canadian dollar', 'Canada'], ['USD', 'US dollar', 'United States'], ['GBP', 'British pound', 'United Kingdom'], ['EUR', 'Euro', 'Germany'], ['AUD', 'Australian dollar', 'Australia'], ['INR', 'Indian rupee', 'India']];
