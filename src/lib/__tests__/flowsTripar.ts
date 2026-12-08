// Flows of TRIPAR for the tests (see flows.ts for the idea): keys pressed in the menus and values typed at the prompts, two
// separate streams in the order the program asks.
import { type Flow } from "./flows";
export { exit, flow, go, nuevo, press, seguir, typed, KEY, type Flow } from "./flows";
import { type Gfx } from "./casioBasic";

const DIGIT = [71, 72, 62, 52, 73, 63, 53, 74, 64, 54];
const step = (digits: number[], inputs: number[] = []): Flow => ({ keys: digits.map((d) => DIGIT[d]), inputs });

export interface UnitData {
  kVA: number;
  uccPct: number;
  uRccPct: number;
  U20?: number; // 0 or missing: the same as unit 1
}
// main menu: 1 DATOS 2 REPARTO 3 CARGA MAXIMA 4 CIRCULANTE, 0 leaves
export const datos = (...units: UnitData[]): Flow =>
  step([1, units.length - 1], units.flatMap((u) => [u.kVA, u.uccPct, u.uRccPct, u.U20 ?? 0]));
// kind: 1 inductive, 2 capacitive; the program only asks for cos φ and the kind when the ratios differ
export const reparto = (kVA: number, cos = 1, kind = 1, differ = false): Flow =>
  differ ? step([2, kind], [kVA, cos]) : step([2], [kVA]);
export const maxima = (cos = 1, kind = 1, differ = false): Flow => (differ ? step([3, kind], [cos]) : step([3]));
export const circulante = (): Flow => step([4]);

// a text screen: the last one whose line `row` holds `text` at column 1
export const screenWith = (g: Gfx, row: number, text: string) =>
  [...g.screens].reverse().find((sc) => sc.some((x) => x[0] === 1 && x[1] === row && x[2] === text));
export const at = (sc: Gfx["screens"][number] | undefined, col: number, row: number) =>
  sc?.find((x) => x[0] === col && x[1] === row)?.[2];
