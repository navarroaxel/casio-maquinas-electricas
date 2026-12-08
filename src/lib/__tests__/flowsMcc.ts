// What the user does in MCC, step by step, for the tests: each step gives the keys it presses in the menus (the number key of
// the item) and the values it types at the prompts, in the order the program asks.
import { newGfx, newMem, runBasic, type Gfx, type Mem } from "./casioBasic";

const DIGIT = [71, 72, 62, 52, 73, 63, 53, 74, 64, 54]; // the codes of the number keys 0-9
export interface Flow {
  inputs: number[];
  keys: number[];
}
export const flow = (...parts: Flow[]): Flow => ({ inputs: parts.flatMap((p) => p.inputs), keys: parts.flatMap((p) => p.keys) });
const step = (digits: number[], inputs: number[] = []): Flow => ({ keys: digits.map((d) => DIGIT[d]), inputs });

export const nuevo = (): Flow => step([1]);
export const seguir = (): Flow => step([2]);
export const exit = (): Flow => step([0]);
// 1 DATOS MOTOR: U, ra, rf, ΔUb, Prot, Padd
export const datos = (U: number, ra: number, rf: number, dUb = 0, Prot = 0, Padd = 0): Flow => step([1], [U, ra, rf, dUb, Prot, Padd]);
// 2 MOTOR DERIV: kind 1 = line current, 2 = armature current
export const motor = (kind: number, current: number, rpm: number): Flow => step([2, kind], [current, rpm]);
// 3 NUEVO PUNTO: Ia (0 = the stored one), extra armature resistance
export const punto = (Ia: number, Rad = 0): Flow => step([3], [Ia, Rad]);
// 4 TENSION REDUC: kind 1 = constant torque, 2 = constant power
export const tension = (kind: number, U2: number): Flow => step([4, kind], [U2]);
// 5 ARRANQUE: the limit of Ia
export const arranque = (IaMax: number): Flow => step([5], [IaMax]);
// 6 MOTOR SERIE: kind 1 = from Ia, 2 = from torque; U, R, Ia rated, n rated, then the Ia or the torque
export const serie = (kind: number, U: number, R: number, Ia: number, rpm: number, target: number): Flow => step([6, kind], [U, R, Ia, rpm, target]);
// 7 GEN COMPUESTO: kind 1 = long, 2 = short, 3 = shunt (no rs asked)
export const gen = (kind: number, v: { U: number; I: number; ra: number; rs?: number; rd: number; dUb?: number }): Flow =>
  step([7, kind], [v.U, v.I, v.ra, ...(kind < 3 ? [v.rs ?? 0] : []), v.rd, v.dUb ?? 0]);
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
export const said = (g: Gfx, text: string) => g.screens.some((sc) => sc.some((x) => x[2] === text));
