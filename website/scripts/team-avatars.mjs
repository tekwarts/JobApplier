// Renders the team portraits once into public/team/<code>.svg (DiceBear "Lorelei" by Lisa Wischofsky, CC0 1.0), so the
// website ships plain SVG files and not the avatar library. Run: node scripts/team-avatars.mjs
// The painted city behind each face is drawn by src/components/Team.jsx.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createAvatar } from '@dicebear/core';
import { lorelei } from '@dicebear/collection';

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../public/team');
const none = { beardProbability: 0, frecklesProbability: 0, earringsProbability: 0, hairAccessoriesProbability: 0, glassesProbability: 0 };
export const PEOPLE = {
  atlas: { hair: ['variant06'], hairColor: ['2e241d'], skinColor: ['f3cdae'], eyes: ['variant05'], eyebrows: ['variant05'], mouth: ['happy01'], nose: ['variant01'], head: ['variant01'], glasses: ['variant01'], glassesProbability: 100, glassesColor: ['3a3330'] },
  nova: { hair: ['variant45'], hairColor: ['1e1a1c'], skinColor: ['edc09c'], eyes: ['variant04'], eyebrows: ['variant03'], mouth: ['happy02'], nose: ['variant02'], head: ['variant02'], earrings: ['variant01'], earringsProbability: 100, earringsColor: ['d9b24a'] },
  pixel: { hair: ['variant35'], hairColor: ['8c4a2b'], skinColor: ['f6d5bc'], eyes: ['variant21'], eyebrows: ['variant06'], mouth: ['happy04'], nose: ['variant03'], head: ['variant03'], freckles: ['variant01'], frecklesProbability: 100, frecklesColor: ['c98a6a'] },
  echo: { hair: ['variant20'], hairColor: ['161112'], skinColor: ['b97c56'], eyes: ['variant02'], eyebrows: ['variant02'], mouth: ['happy03'], nose: ['variant04'], head: ['variant04'] },
};

mkdirSync(out, { recursive: true });
for (const [code, look] of Object.entries(PEOPLE)) {
  const svg = createAvatar(lorelei, { seed: code, ...none, ...look }).toString();
  writeFileSync(resolve(out, `${code}.svg`), svg);
  console.log(`public/team/${code}.svg`, `${(svg.length / 1024).toFixed(1)} KB`);
}
