# casio-maquinas-electricas

**Casio fx-9860GIII** Basic programs for the Máquinas Eléctricas I exams (UTN FRBA), built with the same tooling as
[casio-electrotecnia](../casio-electrotecnia): the listings are data (`src/lib/*.ts`), a `.g1m` writer turns them into files for the
calculator, and a small Casio Basic interpreter runs every listing in the tests and compares it with an independent model
(`src/lib/transformer.ts`) using data from past exams.

## Programs

| Program | Status | What it does |
| --- | --- | --- |
| **TRAFO1** | done | Single-phase transformer: nameplate, no-load and short-circuit tests (either side, or given in %), a load (Δ, U2, I2, P2, η, losses), maximum efficiency and the inverse problems. |
| **TRIPAR** | done | Transformers in parallel (2 or 3): load sharing, maximum load without overloading any unit, circulating current when the ratios differ. |
| **TRIF3** | planned | Three-phase transformers: vector groups, tests, unbalanced loads. |
| **MCC** | done | DC machines: shunt motor (operating point, new point, reduced voltage, starting), series motor, compound generator. |

### TRAFO1

Start menu: `1` **NUEVOS** (clears the stored data) / `2` **SEGUIR GUARDADOS** (`EXIT` is "seguir"). Main menu (arrow keys + `EXE`, or the
number key of the item; `EXIT` / `0` leave). Data persist in List 1 = {Sn, U1n, U2n, P0, I0, uRcc, uXcc} (pu). An item that needs data
that is not there says so and goes to the one that asks for it.

1. **PLACA** — Sn (kVA), U1n, U2n → I1n, I2n, U1n/U2n.
2. **ENSAYO VACIO** — measured on the HV or LV side (`U0 = 0` means the rated voltage; a reading at another voltage is brought to Un with P ∝ U², I ∝ U), or P0 and I0 in % → P0 and I0 at Un, Gp, Bm, cos φ0, Rp, Xm (ohm, on the side of the test).
3. **ENSAYO CORTOCIRC** — HV or LV side (`Icc = 0` means the rated current; brought to In with Pcc ∝ I², Ucc ∝ I), or ucc and Pcc in % → ucc, uRcc, uXcc, cos φcc, Pcc at In, re, xe (ohm, on the side of the test; secondary when given in %).
4. **CARGA** — c = I2/I2n (0 = 1), cos φ, inductive / capacitive → Δ (exact: |re·c + cos φ + j(xe·c + sen φ)| − 1), U2 with U1 = U1n (U2n/(1 + Δ)), I2, P2, η, Pfe, Pcu.
5. **REND MAXIMO** — cos φ → c = √(P0/Pcc), I2, P2, ηmax.
6. **INVERSOS** — *desde ηmax* (ηmax, its c and cos φ, optionally ucc → P0, Pcc, uXcc), *dos rendimientos* (η, c, cos φ at two loads), *c para regulación* (Δ, cos φ → c, I2, S2, P2). The first two store P0, Pcc and uXcc, so CARGA and REND MAXIMO work right after them.

**Worked example** (exam: 500 kVA 3300/500 V, ηmax = 97 % at c = 3/4 with cos φ = 1, ucc = 10 %; Δ at cos φ = 0,8 inductive): `1` NUEVOS, `PLACA` `500, 3300, 500`; `INVERSOS` → `1` `97, 0.75, 1, 10` (P0 = 0,0116 pu, Pcc = 0,0206 pu); `CARGA` `1, 0.8`, `1` (inductive): Δ = 7,72 %, U2 = 464,2 V, η = 96,1 %.

### TRIPAR

Menu: `1` **DATOS**, `2` **REPARTO**, `3` **CARGA MAXIMA**, `4` **CIRCULANTE**, `0` leaves. Start menu NUEVOS / SEGUIR as TRAFO1; an item without data says so and goes to DATOS.

1. **DATOS** — 2 or 3 units; per unit Sn (kVA), ucc %, uRcc % and U20 (V, the no-load secondary voltage: it carries the turns ratio; 0 = same as unit 1, and for unit 1 0 means 1 V, which keeps kVA and c right but not the amps).
2. **REPARTO** — total S (kVA) → S = c·Sn and c of each unit (`SOBRE` if c > 1), I2. With equal ratios the sharing does not depend on cos φ; with different ratios it asks cos φ and inductive / capacitive.
3. **CARGA MAXIMA** — Smax, I2max, the limiting unit, useful % (Smax / total Sn) and c of each unit. Covers the circulating current (0 if it alone overloads a unit).
4. **CIRCULANTE** — Ic of each unit at no load, in A and in % of In, and the common no-load voltage.

**Worked example** (A: 100 kVA, ucc 4 %, uRcc 1,6 %; B: 200 kVA, 6 %, 2,4 %; both 400 V): `DATOS` `100, 4, 1.6, 400, 200, 6, 2.4, 0`; `REPARTO` 250 kVA → S_A = 107,14 kVA (c = 1,071, SOBRE), S_B = 142,86 kVA; `CARGA MAXIMA` → 233,33 kVA, limited by unit 1.

### MCC

Menu (7 items; `0` / `EXIT` leave): **DATOS MOTOR** (U, ra, rf, ΔUb, Prot, Padd), **MOTOR DERIV** (from the line current or Ia, and n → If, Ia, I, E, KΦ, Pin, Pem, Peje, Te, useful torque, η, losses), **NUEVO PUNTO** (new Ia and an extra armature resistance → E, n, Te, Pem, Peje, I, η), **TENSION REDUC** (constant torque or power → Ia', n, Te), **ARRANQUE** (Ia limit → direct-start Ia, Rarr, heat, torque), **MOTOR SERIE** (from Ia or torque) and **GEN COMPUESTO** (long / short / shunt → E, Ia, Ifd, Ifs, P, Pem). Data persist in List 1; items without data go to the one that asks for it.

**Worked example** (230 V, ra = 0,2 Ω, rf = 115 Ω, Prot = 500 W): `DATOS MOTOR` `230, 0.2, 115, 0, 500, 0`; `MOTOR DERIV` → Ia, `200, 1200`: If = 2 A, I = 202 A, E = 190 V, KΦ = 1,5119, Pem = 38 000 W, Te = 302,39 N·m, η = 80,71 %. `ARRANQUE` with 400 A: direct Ia = 1150 A, Rarr = 0,375 Ω.

Left out: no-load curve interpolation, self-excitation, the external characteristic by iteration, armature reaction, series-motor stability, speed-dependent Prot.

## Build and test

```
npm install
npm run build   # g1m/*.g1m and listings/*.txt
npm test        # listings vs the model with exam data, screens, stack and list limits, files
```

Copy `g1m/*.g1m` into the calculator's `@MainMem` folder over USB, or type `listings/<program>.txt` in `PRGM` mode.

## Notes

- A string cannot contain `+` or `-` (the writer refuses it); the 21 × 7 text-screen limits are enforced by the interpreter.
- Same verification status as the sibling project: the listings are run by an interpreter, **not yet on a real calculator**.

## License

MIT
