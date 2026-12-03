/**
 * Generated data packs for the stations other than Nashik Road (Nashik keeps its hand-built
 * modules in ./nashik). Each pack has the same exports as the Nashik modules, grouped by module.
 */
import { makePack } from './generate.js';
import { DEVLALI, KASBE, KHERWADI, ODHA } from './specs.js';

export const PACKS = Object.freeze({
  devlali: makePack(DEVLALI),
  odha: makePack(ODHA),
  kherwadi: makePack(KHERWADI),
  kasbe: makePack(KASBE),
});
