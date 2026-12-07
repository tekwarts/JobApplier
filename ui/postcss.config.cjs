// rem → px: the dock lives inside employers' pages, and some set the root font size (Gem: 10px), which would shrink
// every rem-based size of the dock while its pixel font sizes stay. Pixels keep the dock identical on every site.
const remToPx = () => ({ postcssPlugin: 'rem-to-px', Declaration(decl) { if (decl.value.includes('rem')) decl.value = decl.value.replace(/(-?\d*\.?\d+)rem\b/g, (_, n) => `${+(parseFloat(n) * 16).toFixed(3)}px`); } });
remToPx.postcss = true;
module.exports = { plugins: [require('tailwindcss')({ config: __dirname + '/tailwind.config.cjs' }), remToPx(), require('autoprefixer')] };
