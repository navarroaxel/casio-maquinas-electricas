// Casio fx-9860GIII program TRIPAR: two or three transformers in parallel (same primary, common load).
// Symbols follow the course notes: Sn, ucc / uRcc / uXcc per unit, U20 (no-load secondary voltage = U2n, it carries the turns
// ratio), c = I/In the load index of a unit, Ic the circulating current. Each unit is its U20 behind Z = (uRcc + j·uXcc)·U20²/Sn;
// Y = 1/Z, Ys = ΣY, Ubar = Σ(Y·U20)/Ys is the no-load voltage of the set and
//   Ik = (Yk/Ys)·I2 + Ick,   Ick = Yk·(U20k − Ubar)   (the circulating current: it exists when the ratios differ, ΣIck = 0).
// With equal ratios Ick = 0 and |Ik|/|I2| = |Yk/Ys|, so the sharing does not depend on the power factor of the load.
// The load S is taken at the voltage |Ubar| and its angle is measured from Ubar; the S shown for a unit is c·Sn (its load at the
// rated voltage). Data persist in the Lists, one element per unit:
//   List 1 = Sn [kVA], List 2 = ucc [pu], List 3 = uRcc [pu], List 4 = U20 [V], List 5 = {N} (0 = no data yet);
//   Lists 6..10 are scratch: Re Y, Im Y, Re Ic, Im Ic, In [A].
//  1. DATOS — 2 or 3 units: Sn (kVA), ucc %, uRcc %, U20 (0 = the same as unit 1; unit 1 with 0 = 1 V: only the currents in A
//     lose their meaning).
//  2. REPARTO — a load S (kVA) (and cos φ with its sign if the ratios differ): S and c of each unit, the ones above 1 marked.
//  3. CARGA MAXIMA — the largest S that overloads no unit, the unit that limits it, c of each at that load.
//  4. CIRCULANTE — Ic of each unit at no load, in A and in % of its In.
// `src/lib/parallel.ts` is the same arithmetic in TypeScript (solving the circuit by Millman instead), so the tests compare.
import { PAUSE, menuLines, pickMenu } from "./basicKit";

export const TRIPAR_NAME = "TRIPAR";

// A value of the table, rounded to `dec` decimals, at column `col` of line `r`
const row = (r: number, label: string, v: string, dec = 2, col = 10): string[] => {
  if (label.length >= col) throw new Error(`label too long for column ${col}: ${label}`);
  const k = 10 ** dec;
  return [`Locate 1,${r},"${label}"`, `Locate ${col},${r},Intg (${v}×${k}+0.5)÷${k}`];
};
const msg = (text: string): string[] => ["ClrText", `Locate 1,3,"${text}"`, ...PAUSE];

// Per unit K: Y = 1/Z in Lists 6 7, the rated current in List 10; then Ys = A + jB, T = |Ys|², Ubar = E + jF, M = |Ubar|,
// the circulating currents in Lists 8 9, Z = 1 if some U20 differs from the first one.
const SETUP = [
  "List 5[1]→N",
  "0→A:0→B:0→C:0→D:0→Z",
  "For 1→K To N",
  "List 4[K]→U",
  "If Abs (U–List 4[1])>0:Then 1→Z:IfEnd",
  "U×U÷(1000×List 1[K])→H",
  "List 3[K]×H→P",
  "√(Abs (List 2[K]×List 2[K]–List 3[K]×List 3[K]))×H→Q",
  "P×P+Q×Q→R",
  "P÷R→P",
  "–Q÷R→Q",
  "P→List 6[K]:Q→List 7[K]",
  "1000×List 1[K]÷U→List 10[K]",
  "A+P→A:B+Q→B",
  "C+P×U→C:D+Q×U→D",
  "Next",
  "A×A+B×B→T",
  "(C×A+D×B)÷T→E",
  "(D×A–C×B)÷T→F",
  "√(E×E+F×F)→M",
  "For 1→K To N",
  "List 6[K]→P:List 7[K]→Q",
  "List 4[K]–E→G",
  "P×G+Q×F→H",
  "Q×G–P×F→I",
  "H→List 8[K]:I→List 9[K]",
  "Next",
];

// The direction of the load current, from the no-load voltage Ubar: (C, J) = (E + jF)/M · (cos φ – j·f·sen φ), f = +1 inductive.
// Asks for cos φ and its sign only when the ratios differ (Z = 1): with equal ratios the angle does not matter.
const LOAD_ANGLE = [
  "1→V:1→H",
  "If Z=1:Then",
  "ClrText",
  '"COS FI"?→V',
  ...pickMenu({ title: "CARGA", items: ["INDUCTIVA", "CAPACITIVA"], choice: "Q" }),
  "If Q=2:Then –1→H:IfEnd",
  "IfEnd",
  "–H×√(Abs (1–V×V))→X",
  "E÷M→C:F÷M→J",
  "C×V–J×X→P",
  "J×V+C×X→Q",
  "P→C:Q→J",
];

// p = (Yk/Ys)·(C + jJ) → (P, Q) for the unit K
const SHARE_P = [
  "List 6[K]→G:List 7[K]→H",
  "(G×A+H×B)÷T→I",
  "(H×A–G×B)÷T→X",
  "I×C–X×J→P",
  "I×J+X×C→Q",
];
// the current of the unit K when I2 has the magnitude `i`: c = |p·i + Ic| / In → I
const UNIT_C = (i: string) => [
  ...SHARE_P,
  `P×${i}+List 8[K]→G`,
  `Q×${i}+List 9[K]→H`,
  "√(G×G+H×H)→R",
  "R÷List 10[K]→I",
];

const MAIN_TITLES = ["DATOS", "REPARTO", "CARGA MAXIMA", "CIRCULANTE", "SALIR"];

export const TRIPAR_LINES = [
  ...pickMenu({ title: "DATOS", items: ["NUEVOS", "SEGUIR GUARDADOS"], choice: "A" }),
  // EXIT is "seguir": it never wipes the stored data
  "If A=1:Then",
  "{0,0,0}→List 1:{0,0,0}→List 2:{0,0,0}→List 3:{0,0,0}→List 4:{0}→List 5",
  "{0,0,0}→List 6:{0,0,0}→List 7:{0,0,0}→List 8:{0,0,0}→List 9:{0,0,0}→List 10",
  "IfEnd",
  "While 1=1",
  ...menuLines({
    count: 5,
    exit: "item",
    choice: "O",
    flag: "Y",
    sel: "R",
    row0: 1,
    draw: MAIN_TITLES.map((t, i) => `Locate 3,${i + 1},"${t}"`),
  }),
  "If O=0:Then Stop:IfEnd",
  // everything needs the data: go and ask for it
  "If O>1:Then",
  "If List 5[1]=0:Then",
  ...msg("PRIMERO LOS DATOS"),
  "1→O",
  "IfEnd",
  "IfEnd",
  // ---- 1: the units
  "If O=1:Then",
  ...pickMenu({ title: "UNIDADES", items: ["2 UNIDADES", "3 UNIDADES"], choice: "T" }),
  "If T>0:Then",
  "T+1→N",
  "ClrText",
  ...[1, 2, 3].flatMap((k) => [
    ...(k === 3 ? ["If N=3:Then"] : []),
    `"SN${k} KVA"?→A`,
    `"UCC${k} %"?→B`,
    `"URCC${k} %"?→C`,
    k === 1 ? '"U20 V (0=1)"?→D' : `"U20 ${k} V (0=IGUAL)"?→D`,
    `If D=0:Then ${k === 1 ? 1 : "List 4[1]"}→D:IfEnd`,
    `A→List 1[${k}]:B÷100→List 2[${k}]:C÷100→List 3[${k}]:D→List 4[${k}]`,
    ...(k === 3 ? ["IfEnd"] : []),
  ]),
  "N→List 5[1]",
  "0→Z:0→S",
  "For 1→K To N",
  "S+List 1[K]→S",
  "If Abs (List 4[K]–List 4[1])>0:Then 1→Z:IfEnd",
  "Next",
  "ClrText",
  ...row(1, "UNIDADES", "N", 0),
  ...row(2, "SN TOT", "S"),
  'If Z=0:Then Locate 1,3,"RELACIONES IGUALES":IfEnd',
  'If Z=1:Then Locate 1,3,"RELACIONES DISTINTAS":IfEnd',
  ...PAUSE,
  "IfEnd",
  "IfEnd",
  // ---- 2: a load
  "If O=2:Then",
  ...SETUP,
  "ClrText",
  '"S KVA"?→L',
  ...LOAD_ANGLE,
  "L×1000÷M→D",
  "0→V",
  "ClrText",
  'Locate 1,1,"U S KVA    C"',
  "For 1→K To N",
  ...UNIT_C("D"),
  "Locate 1,K+1,K",
  "Locate 3,K+1,Intg (I×List 1[K]×100+0.5)÷100",
  "Locate 12,K+1,Intg (I×1000+0.5)÷1000",
  'If I>1.00001:Then V+1→V:Locate 17,K+1,"SOBRE":IfEnd',
  "Next",
  ...row(5, "I2 A", "D"),
  'If V>0:Then Locate 1,6,"HAY SOBRECARGA":IfEnd',
  'If V=0:Then Locate 1,6,"NINGUNA SOBRECARGA":IfEnd',
  ...PAUSE,
  "IfEnd",
  // ---- 3: the largest load that overloads none. Per unit |p·I + b|² = In²: A·I² + 2B·I + C = 0 (A = |p|², B = Re(p·b*),
  // C = |b|² – In²), the positive root; the smallest of the units is the limit (0 if the circulating current alone overloads one)
  "If O=3:Then",
  ...SETUP,
  ...LOAD_ANGLE,
  "1000000000→V:0→L:0→S",
  "For 1→K To N",
  ...SHARE_P,
  "S+List 1[K]→S",
  "P×P+Q×Q→R",
  "P×List 8[K]+Q×List 9[K]→X",
  "List 8[K]×List 8[K]+List 9[K]×List 9[K]–List 10[K]×List 10[K]→Y",
  "0→G",
  "If Y<0:Then (√(X×X–R×Y)–X)÷R→G:IfEnd",
  "If G<V:Then G→V:K→L:IfEnd",
  "Next",
  "ClrText",
  ...row(1, "SMAX KVA", "V×M÷1000"),
  ...row(2, "I2MAX A", "V"),
  ...row(3, "LIMITA U", "L", 0),
  ...row(4, "UTIL %", "V×M÷S÷10", 1),
  'Locate 1,5,"C DE CADA UNIDAD"',
  "For 1→K To N",
  ...UNIT_C("V"),
  "Locate 1+7×(K–1),6,Intg (I×1000+0.5)÷1000",
  "Next",
  ...PAUSE,
  "IfEnd",
  // ---- 4: circulating currents at no load
  "If O=4:Then",
  ...SETUP,
  "ClrText",
  'Locate 1,1,"U IC A      %IN"',
  "For 1→K To N",
  "√(List 8[K]×List 8[K]+List 9[K]×List 9[K])→R",
  "Locate 1,K+1,K",
  "Locate 3,K+1,Intg (R×100+0.5)÷100",
  "Locate 13,K+1,Intg (R÷List 10[K]×1000+0.5)÷10",
  "Next",
  ...row(5, "U20 COM V", "M"),
  'If Z=0:Then Locate 1,6,"RELACIONES IGUALES":IfEnd',
  ...PAUSE,
  "IfEnd",
  "WhileEnd",
];
