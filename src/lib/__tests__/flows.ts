// What the user does, step by step, for the tests: each step gives the keys it presses in the menus (the number key of the item)
// and the values it types at the prompts. Keys and values are two separate streams, each in the order the program asks.
import { newGfx, newMem, runBasic, type Gfx, type Mem } from "./casioBasic";

const DIGIT = [71, 72, 62, 52, 73, 63, 53, 74, 64, 54]; // the codes of the number keys 0-9
export const KEY = { EXE: 31, EXIT: 47, UP: 28, DOWN: 37 };
export interface Flow {
  inputs: number[];
  keys: number[];
}
export const flow = (...parts: Flow[]): Flow => ({ inputs: parts.flatMap((p) => p.inputs), keys: parts.flatMap((p) => p.keys) });
const step = (digits: number[], inputs: number[] = []): Flow => ({ keys: digits.map((d) => DIGIT[d]), inputs });

// the start menu: 1 NUEVOS, 2 SEGUIR GUARDADOS
export const nuevo = (): Flow => step([1]);
export const seguir = (): Flow => step([2]);
// TRAFO1 main menu: 1 PLACA 2 VACIO 3 CORTOCIRC 4 CARGA 5 REND MAXIMO 6 INVERSOS, 0 / EXIT leaves
export const exit = (): Flow => step([0]);
export const placa = (kVA: number, U1: number, U2: number): Flow => step([1], [kVA, U1, U2]);
// side: 1 AT, 2 BT, 3 given in % (P0 and I0, or ucc and Pcc)
export const vacio = (side: number, values: number[]): Flow => step([2, side], values);
export const cc = (side: number, values: number[]): Flow => step([3, side], values);
// kind: 1 inductive, 2 capacitive
export const carga = (c: number, cosPhi: number, kind = 1): Flow => step([4, kind], [c, cosPhi]);
export const rendMax = (cosPhi: number): Flow => step([5], [cosPhi]);
export const desdeEtaMax = (etaPct: number, c: number, cosPhi: number, uccPct = 0): Flow => step([6, 1], [etaPct, c, cosPhi, uccPct]);
export const dosRend = (a: [number, number, number], b: [number, number, number], uccPct = 0): Flow => step([6, 2], [...a, ...b, uccPct]);
export const cParaReg = (deltaPct: number, cosPhi: number, kind = 1): Flow => step([6, 3, kind], [deltaPct, cosPhi]);
// raw key codes (EXE, the arrows…) and typed values, for the tests of the menus themselves
export const press = (...codes: number[]): Flow => ({ keys: codes, inputs: [] });
export const typed = (...values: number[]): Flow => ({ keys: [], inputs: values });

export const go = (lines: string[], f: Flow, mem: Mem = newMem()): Gfx => {
  const g = newGfx();
  runBasic(lines, f.inputs, g, mem, f.keys);
  return g;
};
// the value shown next to `label` in the last screen that has it (undefined if no screen does)
export const shown = (g: Gfx, label: string): number | undefined => {
  for (const sc of [...g.screens].reverse()) {
    const l = sc.find((x) => x[0] === 1 && x[2] === label);
    if (l) return sc.find((x) => x[1] === l[1] && x[0] === 10)?.[2] as number | undefined;
  }
  return undefined;
};
