/**
 * LOA reserve: the part of each LOA Schedule A network quantity (BSL-N-SNT-20-2026-27, 02-11-2026,
 * all five stations together) that the station plans do not draw, kept at each station as reserve /
 * spare, so that the five stations' materials add up to the LOA quantity exactly. The cameras, the
 * face-recognition licences and servers and the GI poles are all drawn (no reserve); for the network
 * items the drawings stay what is drawn, and the reserve is added on top in the materials list.
 *
 * The balance (LOA − drawn, all five stations) is shared in proportion to what each station draws
 * (largest remainder; cable and duct in whole 10 m); pigtails and splices stay 12 per LIU at every
 * station. `computeLoaReserve` works the table out from the drawn quantities, and a test checks that
 * LOA_RESERVE is what it gives for the current plans — a plan change that moves a drawn quantity
 * makes that test say the table must be worked out again.
 */

/** LOA quantities shared as drawn + reserve (Sch-A item → quantity, all five stations). */
export const LOA_RESERVED_ITEMS = Object.freeze({ 18: 793, 19: 849, 21: 754, 23: 754, 25: 58200, 26: 46560, 27: 76400, 29: 74400 });
/** Sch-A items counted in whole 10 m (cable and duct). */
const STEP = Object.freeze({ 25: 10, 26: 10, 27: 10, 29: 10 });
/** Station order for ties. */
const ORDER = Object.freeze(['nashik', 'devlali', 'odha', 'kherwadi', 'kasbe']);

/** Reserve at each station, by Sch-A item (Nos; m for 25, 26, 27, 29). */
export const LOA_RESERVE = Object.freeze({
  nashik: Object.freeze({ 18: 183, 19: 202, 21: 169, 23: 169, 22: 2028, 24: 2028, 25: 13120, 26: 8530, 27: 4920, 29: 4580 }),
  devlali: Object.freeze({ 18: 101, 19: 111, 21: 93, 23: 93, 22: 1116, 24: 1116, 25: 6640, 26: 4310, 27: 6040, 29: 5620 }),
  odha: Object.freeze({ 18: 78, 19: 87, 21: 72, 23: 72, 22: 864, 24: 864, 25: 5550, 26: 3610, 27: 8700, 29: 8090 }),
  kherwadi: Object.freeze({ 18: 78, 19: 87, 21: 72, 23: 72, 22: 864, 24: 864, 25: 3990, 26: 2590, 27: 4470, 29: 4160 }),
  kasbe: Object.freeze({ 18: 76, 19: 85, 21: 71, 23: 71, 22: 852, 24: 852, 25: 3930, 26: 2550, 27: 4550, 29: 4230 }),
});

/**
 * Work out the reserve table from each station's drawn quantities.
 * @param {Record<string, Record<string, number>>} drawn station id, then Sch-A item, to drawn quantity
 * @returns {Record<string, Record<string, number>>}
 */
export function computeLoaReserve(drawn) {
  const out = Object.fromEntries(ORDER.map((id) => [id, {}]));
  for (const [schA, loa] of Object.entries(LOA_RESERVED_ITEMS)) {
    const st = STEP[schA] ?? 1;
    const units = loa / st;
    const d = Object.fromEntries(ORDER.map((id) => [id, drawn[id][schA] / st]));
    const total = ORDER.reduce((s, id) => s + d[id], 0);
    const raw = Object.fromEntries(ORDER.map((id) => [id, (units * d[id]) / total]));
    const share = Object.fromEntries(ORDER.map((id) => [id, Math.floor(raw[id])]));
    let left = units - ORDER.reduce((s, id) => s + share[id], 0);
    const byRemainder = [...ORDER].sort((a, b) => raw[b] - share[b] - (raw[a] - share[a]) || ORDER.indexOf(a) - ORDER.indexOf(b));
    for (const id of byRemainder) {
      if (left <= 0) break;
      share[id] += 1;
      left -= 1;
    }
    for (const id of ORDER) out[id][schA] = (share[id] - d[id]) * st;
  }
  // Pigtails (Sch-A 22) and fusion splices (Sch-A 24): 12 for every LIU
  for (const id of ORDER) out[id][22] = out[id][24] = 12 * out[id][21];
  return out;
}

/** Reserve at a station for a Sch-A item (0 where none). */
export const loaReserve = (stationId, schA) => LOA_RESERVE[stationId]?.[schA] ?? 0;
