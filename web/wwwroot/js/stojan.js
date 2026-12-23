// Parametricky model stojanku – port model.py (manifold-3d). Rozmery v mm.
export const DEFAULTS = {
  dIn: 100, wall: 10, height: 150, floor: 10, dBot: 50, coneH: 50,
  span: 520, screwFromTop: 30, td: 16, tp: 3.5,
  clr: 0.3, rib: 0.4, tGap: 0.25, legT: 5, ribN: 8, hollow: 1,
};

export function makeBuilder(wasm) {
  const { Manifold, CrossSection } = wasm;
  const pool = [];
  const keep = (m) => { pool.push(m); return m; };
  // obal: vsechny mezivysledky jdou do poolu a po exportu se uvolni
  const W = (m) => keep(m);
  const free = () => { while (pool.length) { const m = pool.pop(); try { m.delete(); } catch (e) {} } };

  function build(P, res = "lo") {
    const SEG = res === "lo" ? 56 : 128;
    const THR_N = res === "lo" ? 40 : 96;
    const R_IN = P.dIn / 2, WALL = P.wall, H = P.height, R_OUT = R_IN + WALL;
    const FLOOR = P.floor, R_BOT = P.dBot / 2, CONE_H = P.coneH;
    const BOSS_W = 44, BOSS_FACE = R_OUT + 22, BOSS_H = Math.min(74, H - 30);
    const SLOT_DEPTH = 12, HW_MOUTH = 8, HW_BASE = 13, TAPER = 1, CLR = P.clr, RIB = P.rib, CHAMF = 0.8;
    const SLOPE = (HW_BASE - HW_MOUTH) / SLOT_DEPTH;
    const LEG_W = 30, TOP_W = 8, LEG_T = P.legT ?? 5, HOLLOW = (P.hollow ?? 1) && (P.legT ?? 5) < 15, WALL_J = 4, L = (P.span / 2 - BOSS_FACE) / 2, L1 = L, L2 = L;
    const H_ROOT = BOSS_H, JOINT_H = Math.max(36, Math.min(52, BOSS_H - 14)), H_TIP = 22, FLARE = 30;
    const TD = P.td, TP = P.tp, TH = Math.min(TD * 0.09, (TP - 1.0) / 2), TCREST = (TP - 2 * TH) / 2;
    const T_GAP = P.tGap, SCREW_Z = H - P.screwFromTop;
    const COLLAR_R = TD / 2 + 9, COLLAR_END = R_OUT + 15;
    const THREAD_LEN = COLLAR_END - 27, NECK_D = 8, NECK_L = 3.6, HEAD_D = 12, HEAD_L = 3;
    const KNOB_D = Math.max(46, TD * 2.6), KNOB_H = 14;

    const cyl = (h, r, r2, seg = SEG) => W(Manifold.cylinder(h, r, r2 ?? r, seg, false));
    const box = (x0, x1, y0, y1, z0, z1) => W(Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]));
    const hull = (pts) => W(Manifold.hull(pts));
    const U = (ms) => W(Manifold.union(ms));
    const T = (m, v) => W(m.translate(v));
    const R = (m, v) => W(m.rotate(v));
    const add = (a, b) => W(a.add(b)), sub = (a, b) => W(a.subtract(b)), isec = (a, b) => W(a.intersect(b));

    const prof = (xf, z, height, off, depthOff = 0, ext = 1) => {
      const t = TAPER * Math.max(0, z) / height, xo = xf + ext, xb = xf - SLOT_DEPTH + depthOff, pts = [];
      for (const s of [1, -1]) pts.push([xo, s * (HW_MOUTH - ext * SLOPE - t + off), z],
        [xb, s * (HW_MOUTH + (xf - xb) * SLOPE - t + off), z]);
      return pts;
    };
    // lichobeznikovy profil nohy zmenseny o 'inset' kolmo na steny (osa x), z od -1
    const trapSec = (x, h, inset, wb = BOSS_W, wt = TOP_W) => {
      const run = (wb - wt) / 2, slope = run / h, hw0 = wb / 2 - inset / Math.sin(Math.atan2(h, run));
      let zt = h - inset, hwt = hw0 - slope * zt;
      if (hwt < 0.4) { zt = (hw0 - 0.4) / slope; hwt = 0.4; }
      return [[x, hw0 + slope, -1], [x, -(hw0 + slope), -1], [x, hwt, zt], [x, -hwt, zt]];
    };
    const trapIn = (xa, xb, h, inset) => hull([...trapSec(xa, h, inset), ...trapSec(xb, h, inset)]);
    // rybina: velky lalok se zaoblenym koncem, z jeho oblouku vybiha mensi lalok
    const TAPER_S = TAPER / 70, HW_MOUTH2 = 5, HW_BASE2 = 8;
    const dsecYZ = (hw, zc, off, zb = -1) => { const pts = [];
      for (let i = 0; i < 4; i++) { const z = zb + (zc - zb) * i / 3, w = hw - TAPER_S * Math.max(z, 0) + off; pts.push([z, w], [z, -w]); }
      const r = hw - TAPER_S * zc + off;
      for (let i = 0; i <= 36; i++) { const th = Math.PI * i / 36; pts.push([zc + r * Math.sin(th), r * Math.cos(th)]); }
      return pts; };
    const dsec = (x, hw, zc, off, zb = -1) => dsecYZ(hw, zc, off, zb).map(([z, y]) => [x, y, z]);
    const fitZc = (hProf, hwB, zb, z0) => {
      const run = (BOSS_W - TOP_W) / 2, sl = run / hProf, hw0 = BOSS_W / 2 - WALL_J / Math.sin(Math.atan2(hProf, run));
      const fits = (zc) => dsecYZ(hwB, zc, 0, zb).every(([z, y]) => Math.abs(y) <= hw0 - sl * Math.max(z, 0) + 1e-6 && z <= hProf - WALL_J);
      let zc = z0; while (zc < 300 && fits(zc + 0.25)) zc += 0.25; return zc; };
    const dove = (hProf) => { const z1 = fitZc(hProf, HW_BASE, -1, 6), z2 = fitZc(hProf, HW_BASE2, z1, z1); return [z1, z2 >= z1 + 4 ? z2 : null]; };
    const doveTop = (hProf) => { const [z1, z2] = dove(hProf); return z2 ? z2 + HW_BASE2 : z1 + HW_BASE; };
    const lobe = (xf, hwM, hwB, zc, off, zb, dOff = 0) => { const sl = (hwB - hwM) / SLOT_DEPTH, xb = xf - SLOT_DEPTH + dOff;
      return hull([...dsec(xf + 1, hwM - sl, zc, off, zb), ...dsec(xb, hwM + (xf - xb) * sl, zc, off, zb)]); };
    const slot = (xf, hProf) => { const [z1, z2] = dove(hProf);
      let m = lobe(xf, HW_MOUTH, HW_BASE, z1, 0, -1);
      if (z2) m = add(m, lobe(xf, HW_MOUTH2, HW_BASE2, z2, 0, z1));
      return add(m, hull([...prof(xf, -1, 70, CHAMF + 1, -(CHAMF + 1)), ...prof(xf, CHAMF, 70, 0)])); };
    const tongue = (xf, hProf) => {
      const [z1, z2] = dove(hProf), d = Math.max(0.2, 0.3 + CLR);   // pero vzdy aspon 0,2 mm kratsi nez drazka
      let m = lobe(xf, HW_MOUTH, HW_BASE, z1, -CLR, CHAMF, d);
      if (z2) m = add(m, lobe(xf, HW_MOUTH2, HW_BASE2, z2, -CLR, z1, d));
      m = add(m, hull([...prof(xf, 0, 70, -CLR - CHAMF, d + CHAMF), ...prof(xf, CHAMF + 0.01, 70, -CLR, d)]));
      const dx = SLOT_DEPTH - d, Lf = Math.hypot(dx, dx * SLOPE);
      const u = [-dx / Lf, dx * SLOPE / Lf], n = [dx * SLOPE / Lf, dx / Lf], ribH = RIB;   // vyska zebirka nad skutecnym povrchem pera
      if (RIB > 0) for (const s of [1, -1]) for (const f of [0.3, 0.72]) {
        const pts = [];
        for (const z of [6, Math.max(7, z1 - 1)]) {
          const M = [xf, HW_MOUTH - TAPER_S * z - CLR], Pp = [M[0] + f * Lf * u[0], M[1] + f * Lf * u[1]];
          for (const q of [[Pp[0] + .45 * u[0] - .1 * n[0], Pp[1] + .45 * u[1] - .1 * n[1]],
                           [Pp[0] - .45 * u[0] - .1 * n[0], Pp[1] - .45 * u[1] - .1 * n[1]],
                           [Pp[0] + ribH * n[0], Pp[1] + ribH * n[1]]]) pts.push([q[0], s * q[1], z]);
        }
        m = add(m, hull(pts));
      }
      return m;
    };

    const prof_r = (u) => {
      const rMaj = TD / 2, rMin = TD / 2 - TH, fl = (TP - 2 * TCREST) / 2;
      u = ((u % TP) + TP) % TP;
      if (u < TCREST) return rMin;
      if (u < TCREST + fl) return rMin + (u - TCREST) / fl * TH;
      if (u < TCREST + fl + TCREST) return rMaj;
      return rMaj - (u - 2 * TCREST - fl) / fl * TH;
    };
    const thread = (len, grow) => {
      const pts = [];
      for (let k = 0; k < THR_N; k++) { const th = 2 * Math.PI * k / THR_N, r = prof_r(TP * k / THR_N) + grow; pts.push([r * Math.cos(th), r * Math.sin(th)]); }
      const turns = len / TP;
      return W(Manifold.extrude([pts], len, Math.floor(turns * THR_N / 2) + 1, 360 * turns));
    };

    const sec = (x, w, h, ch = 2) => { const p = []; for (const s of [1, -1]) p.push([x, s * w / 2, 0], [x, s * w / 2, h - ch], [x, s * (w / 2 - ch), h]); return p; };
    // vyska nohy: vnitrni dil primka, koncovy dil hladka krivka (Hermite) navazujici sklonem na vnitrni dil
    // a vodorovne dobihajici do spicky, aby boky v kazde vrstve plynule presly do zaobleneho konce
    const legH = (x) => {
      const x0 = BOSS_FACE, x1 = BOSS_FACE + L1, x2 = BOSS_FACE + L1 + L2 - 18;
      if (x <= x0) return H_ROOT; if (x >= x2) return H_TIP;
      const s1 = (JOINT_H - H_ROOT) / (x1 - x0);
      if (x <= x1) return H_ROOT + s1 * (x - x0);
      const L = x2 - x1, t = (x - x1) / L, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * JOINT_H + (t3 - 2 * t2 + t) * L * s1 + (-2 * t3 + 3 * t2) * H_TIP;
    };

    const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
    const loft = (secs) => { const ps = []; for (let i = 0; i + 1 < secs.length; i++) ps.push(hull([...secs[i], ...secs[i + 1]])); return U(ps); };
    // hladky loft lichobezniku: jedna uzavrena sit pres huste prurezy (obalky mezi prurezy delaly ve vrstvach schudky);
    // boky maji mezilehle body po vysce, aby zkrouceni plochy mezi prurezy nedelalo ve vrstvach zubky
    // prurez v poradi [dole +y, dole -y, nahore +y, nahore -y]
    const trapLoft = (secs, nLev = 12) => {
      const lerp = (a, b, w) => [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w];
      const rings = secs.map(([b1, b2, t1, t2]) => {
        const r = [];
        for (let k = 0; k < nLev; k++) r.push(lerp(b1, t1, k / nLev));
        for (let k = 0; k <= nLev; k++) r.push(lerp(t2, b2, k / nLev));
        r.splice(nLev, 0, t1); return r.map((p) => p.map(Math.fround));
      });
      const K = rings[0].length, M = rings.length, v = [], t = [];
      for (const rg of rings) for (const p of rg) v.push(...p);
      const id = (i, j) => i * K + (j % K);
      for (let i = 0; i + 1 < M; i++) for (let j = 0; j < K; j++) t.push(id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i, j), id(i + 1, j + 1), id(i + 1, j));
      for (const [ri, flip] of [[0, true], [M - 1, false]]) {   // vika: vejir ze stredu (prurez je konvexni)
        const c = v.length / 3, cen = [0, 0, 0];
        for (const p of rings[ri]) for (let q = 0; q < 3; q++) cen[q] += p[q] / K;
        v.push(...cen.map(Math.fround));
        for (let j = 0; j < K; j++) flip ? t.push(c, id(ri, j + 1), id(ri, j)) : t.push(c, id(ri, j), id(ri, j + 1));
      }
      let vol = 0;
      for (let i = 0; i < t.length; i += 3) { const [a, b, c] = [t[i] * 3, t[i + 1] * 3, t[i + 2] * 3];
        vol += v[a] * (v[b + 1] * v[c + 2] - v[b + 2] * v[c + 1]) - v[a + 1] * (v[b] * v[c + 2] - v[b + 2] * v[c]) + v[a + 2] * (v[b] * v[c + 1] - v[b + 1] * v[c]); }
      if (vol < 0) for (let i = 0; i < t.length; i += 3) { const q = t[i + 1]; t[i + 1] = t[i + 2]; t[i + 2] = q; }
      return W(new Manifold(new wasm.Mesh({ numProp: 3, vertProperties: new Float32Array(v), triVerts: new Uint32Array(t) })));
    };
    // kapsa na valci: ostry lichobeznik (stejny prurez jako noha) + samostatne spojite zaobleni do valce
    const bossCyl = () => {
      const k = (BOSS_H - JOINT_H) / L1, hwB = BOSS_W / 2;
      const xa = Math.sqrt(Math.max(1, R_OUT * R_OUT - (hwB + 1) ** 2)) - 2;   // zacatek uvnitr steny
      const n = Math.max(2, Math.ceil((BOSS_FACE - xa) / 1)), secs = [];
      for (let i = 0; i <= n; i++) { const x = xa + (BOSS_FACE - xa) * i / n, h = BOSS_H + (BOSS_FACE - x) * k;
        secs.push([[x, hwB, 0], [x, -hwB, 0], [x, TOP_W / 2, h], [x, -TOP_W / 2, h]]); }
      const fm = bossFilletMesh({ R: R_OUT, hwB, hwT: TOP_W / 2, hAt: (x) => BOSS_H + (BOSS_FACE - x) * k, r: 8,
        eps: R_OUT * (1 - Math.cos(Math.PI / SEG)) + 0.03 });   // pod nejhlubsi misto mnohouhelniku valce
      // boky a vrch: uzavrene site; rohy: sjednoceni konvexnich kousku (vnitrni strana rohu by se jinak prehnula)
      const strips = fm.strips.map((m) => W(new Manifold(new wasm.Mesh({ numProp: 3, vertProperties: m.verts, triVerts: m.tris }))));
      const fil = U([...strips, ...fm.cornerHulls.map((pts) => hull(pts))]);
      return add(trapLoft(secs), isec(fil, box(0, R_OUT + 40, -80, 80, 0, 400)));
    };
    const flareIn = (x0) => { const r = []; for (let i = 0; i <= 6; i++) { const x = x0 + FLARE * i / 6; r.push(sec(x, LEG_W + (BOSS_W - LEG_W) * (1 - smooth(i / 6)), legH(x))); } return r; };
    function collar() {
      const pts = [];
      // zakladna lezi na valci 3 mm pod povrchem (ne v rovine), aby bok limce vychazel primo ze steny bez zarezu
      const Rb = R_OUT - 3;
      for (let k = 0; k < 48; k++) { const t = 2 * Math.PI * k / 48, yb = (COLLAR_R + 10) * Math.cos(t);
        pts.push([Math.sqrt(Rb * Rb - yb * yb), yb, SCREW_Z + (COLLAR_R + 19) * Math.sin(t)]);
        pts.push([COLLAR_END, COLLAR_R * Math.cos(t), SCREW_Z + COLLAR_R * Math.sin(t)]); }
      return hull(pts);
    }
    // ---- vystredovaci zebra se zaoblenou patou + zaobleni koutu dno/stena
    const FIL_FLOOR = 10, FIL_RIB = 6, RIB_T = 4, RIB_CORNER = 16;
    const v3 = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
      cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      sc: (a, k) => [a[0] * k, a[1] * k, a[2] * k], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
      norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; } };
    const filletProfile = (r, n = 16, e = 0.6) => { const pts = [[-e, -e], [r, -e]];
      for (let i = 0; i <= n; i++) { const th = (270 - 90 * i / n) * Math.PI / 180; pts.push([r + r * Math.cos(th), r + r * Math.sin(th)]); }
      pts.push([-e, r]); return [pts]; };
    const filletStrip = (pFull, pEnd, legA, legB, r, endScale = 0.06) => {
      let ed = v3.sub(pEnd, pFull); const L = Math.hypot(...ed); ed = v3.sc(ed, 1 / L);
      const perp = (v) => v3.norm(v3.sub(v, v3.sc(ed, v3.dot(v, ed))));
      let A = perp(legA), Bv = perp(legB);
      let m = W(Manifold.extrude(filletProfile(r), L, 1, 0, [endScale, endScale]));
      const det = v3.dot(A, v3.cross(Bv, ed));
      if (det < 0) { [A, Bv] = [Bv, A]; m = W(m.mirror([1, -1, 0])); }
      return W(m.transform([A[0], A[1], A[2], 0, Bv[0], Bv[1], Bv[2], 0, ed[0], ed[1], ed[2], 0, pFull[0], pFull[1], pFull[2], 1]));
    };
    const planeCylPoint = (Pp, nrm, z, Rr, near) => {   // bod roviny na valci, jen do 40 st. od 'near'
      const ph0 = Math.atan2(near[1], near[0]);
      const f = (ph) => v3.dot(v3.sub([Rr * Math.cos(ph), Rr * Math.sin(ph), z], Pp), nrm);
      let lo = ph0 - 0.698, hi = ph0 + 0.698;
      for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (f(lo) * f(mid) <= 0) hi = mid; else lo = mid; }
      const ph = (lo + hi) / 2; return [Rr * Math.cos(ph), Rr * Math.sin(ph), z];
    };
    function ribFillets() {
      const out = [];
      for (const s_ of [1, -1]) {
        const A = [R_BOT, s_ * RIB_T / 2, FLOOR], Bc = [R_IN + 1, s_ * RIB_CORNER / 2, FLOOR], C = [R_IN + 1, s_ * RIB_T / 2, FLOOR + CONE_H];
        let nrm = v3.norm(v3.cross(v3.sub(Bc, A), v3.sub(C, A))); if (nrm[1] * s_ < 0) nrm = v3.sc(nrm, -1);
        const W0 = planeCylPoint(A, nrm, FLOOR, R_IN, Bc);
        const upFace = v3.sub([0, 0, 1], v3.sc(nrm, nrm[2]));
        out.push(filletStrip(W0, A, [nrm[0], nrm[1], 0], upFace, FIL_RIB));
        const W1 = planeCylPoint(A, nrm, FLOOR + CONE_H - 1, R_IN, C);
        const mid = v3.sc(v3.add(W0, W1), 0.5);
        let tang = v3.norm([-mid[1], mid[0], 0]); if (v3.dot(tang, nrm) < 0) tang = v3.sc(tang, -1);
        let inward = [-mid[0], -mid[1], 0]; inward = v3.sub(inward, v3.sc(nrm, v3.dot(inward, nrm)));
        out.push(filletStrip(W0, W1, tang, inward, FIL_RIB));
      }
      return U(out);
    }
    function floorFillet() {
      const rf = FIL_FLOOR, pts = [[R_IN - rf, FLOOR - 0.5], [R_IN + 1, FLOOR - 0.5], [R_IN + 1, FLOOR + rf], [R_IN, FLOOR + rf]];
      for (let i = 1; i < 24; i++) { const th = -Math.PI / 2 * i / 24; pts.push([R_IN - rf + rf * Math.cos(th), FLOOR + rf + rf * Math.sin(th)]); }
      pts.push([R_IN - rf, FLOOR]);
      return W(Manifold.revolve([pts], SEG));
    }
    function centeringRibs() {
      const rp = [];
      for (const y of [-RIB_T / 2, RIB_T / 2]) rp.push([R_BOT, y, FLOOR - 0.5], [R_IN + 1, y, FLOOR + CONE_H]);
      for (const y of [-RIB_CORNER / 2, RIB_CORNER / 2]) rp.push([R_IN + 1, y, FLOOR - 0.5]);
      const one = add(hull(rp), ribFillets()), nR = Math.max(3, Math.round(P.ribN ?? 8)), ribs = [];
      for (let k = 0; k < nR; k++) ribs.push(R(one, [0, 0, 360 / nR * k]));
      return add(U(ribs), floorFillet());
    }
    function center() {
      let body = isec(cyl(H, R_OUT), add(cyl(H - 2, R_OUT + 1), T(cyl(2.01, R_OUT, R_OUT - 2), [0, 0, H - 2.01])));
      const parts = [body];
      for (let a = 0; a < 4; a++) {
        parts.push(R(bossCyl(), [0, 0, 90 * a]));
        parts.push(R(collar(), [0, 0, 45 + 90 * a]));
      }
      let m = isec(U(parts), box(-400, 400, -400, 400, -1, H));
      m = sub(m, T(cyl(H, R_IN), [0, 0, FLOOR]));
      m = add(m, centeringRibs());
      m = sub(m, T(cyl(4.01, R_IN, R_IN + 3), [0, 0, H - 4]));
      const cuts = [];
      for (let a = 0; a < 4; a++) {
        cuts.push(R(slot(BOSS_FACE, BOSS_H), [0, 0, 90 * a]));
        const hole = T(R(thread(COLLAR_END - R_IN + 6, T_GAP), [0, 90, 0]), [R_IN - 3, 0, SCREW_Z]);
        const cs = T(R(cyl(2, TD / 2 - 0.5, TD / 2 + 1.5), [0, 90, 0]), [COLLAR_END - 2 + 0.01, 0, SCREW_Z]);
        cuts.push(R(add(hole, cs), [0, 0, 45 + 90 * a]));
      }
      return sub(m, U(cuts));
    }
    const tsec = (x, h) => [[x, BOSS_W / 2, 0], [x, -BOSS_W / 2, 0], [x, TOP_W / 2, h], [x, -TOP_W / 2, h]];
    const stepsX = (xa, xb) => { const n = Math.max(2, Math.ceil((xb - xa) / 1)), r = []; for (let i = 0; i <= n; i++) r.push(xa + (xb - xa) * i / n); return r; };
    const cavity = (xa, xb) => trapLoft(stepsX(xa, xb).map((x) => trapSec(x, legH(x), LEG_T)));
    const legLoft = (xa, xb) => trapLoft(stepsX(xa, xb).map((x) => tsec(x, legH(x))));
    function legInner() {
      const x0 = BOSS_FACE + 0.3, x1 = BOSS_FACE + L1;
      let m = add(legLoft(x0, x1), tongue(BOSS_FACE, BOSS_H));
      m = sub(m, slot(x1, JOINT_H));
      return HOLLOW ? sub(m, cavity(x0 + 8, x1 - SLOT_DEPTH - 6)) : m;
    }
    function legOuter() {
      // konec nohy: polovina kuzele se stejnym prurezem jako noha, takze kazda vrstva je rovny bok + pulkruh bez zlomu
      const x0 = BOSS_FACE + L1, xe = x0 + L2, xf = xe - 18, hT = legH(xf);
      const halfX = (m) => isec(m, box(0, 100, -100, 100, -10, 100));
      const tipOut = T(halfX(W(Manifold.revolve([[[0, 0], [BOSS_W / 2, 0], [TOP_W / 2, hT], [0, hT]]], SEG))), [xf, 0, 0]);
      const body = legLoft(x0 + 0.3, xf);
      const m = U([body, tipOut, tongue(x0, JOINT_H)]);
      if (!HOLLOW) return m;
      const [, b1, t1] = trapSec(xf, hT, LEG_T);   // [x, y, z]: dolni a horni roh dutiny
      const tipIn = T(halfX(W(Manifold.revolve([[[0, -1], [b1[1], -1], [t1[1], t1[2]], [0, t1[2]]].map(([r, z]) => [Math.abs(r), z])], SEG))), [xf, 0, 0]);
      return sub(m, add(cavity(x0 + 8, xf), tipIn));
    }
    function screw(threadLen = THREAD_LEN, withTip = true) {
      let knob = cyl(KNOB_H, KNOB_D / 2);
      const nl = [];
      for (let k = 0; k < 6; k++) nl.push(R(T(cyl(KNOB_H + 2, 7.5), [KNOB_D / 2 + 2.5, 0, -1]), [0, 0, 60 * k]));
      knob = sub(knob, U(nl));
      knob = isec(knob, U([cyl(2, KNOB_D / 2 - 2, KNOB_D / 2 + 1), T(cyl(KNOB_H - 4, KNOB_D / 2 + 1), [0, 0, 2]),
        T(cyl(2, KNOB_D / 2 + 1, KNOB_D / 2 - 2), [0, 0, KNOB_H - 2])]));
      const neck = T(cyl(4, TD / 2 + 2, TD / 2 - 1), [0, 0, KNOB_H - 0.01]);
      let th = T(thread(threadLen, -T_GAP), [0, 0, KNOB_H]);
      th = isec(th, add(T(cyl(threadLen - 2, TD), [0, 0, KNOB_H]), T(cyl(2.01, TD / 2, TD / 2 - 2), [0, 0, KNOB_H + threadLen - 2])));
      const parts = [knob, neck, th];
      if (withTip) { const z = KNOB_H + threadLen;
        parts.push(T(cyl(NECK_L + 0.01, NECK_D / 2), [0, 0, z - 0.01]), T(cyl(HEAD_L, HEAD_D / 2, HEAD_D / 2 - 1), [0, 0, z + NECK_L])); }
      return U(parts);
    }
    function pad() {
      const D = 32, Tt = 10;
      let p = add(T(cyl(Tt - 1, D / 2), [0, 0, 1]), cyl(1.01, D / 2 - 1, D / 2));
      p = isec(p, add(cyl(Tt - 1.5, D / 2 + 1), T(cyl(1.5, D / 2, D / 2 - 1.5), [0, 0, Tt - 1.5])));
      const cn = NECK_D / 2 + 0.3, ch = HEAD_D / 2 + 0.3;
      const cuts = [box(-ch, D, -ch, ch, Tt - 1.6 - HEAD_L - 0.5, Tt - 1.6), T(cyl(HEAD_L + 0.5, ch), [0, 0, Tt - 1.6 - HEAD_L - 0.5]),
        box(-cn, D, -cn, cn, Tt - 1.61, Tt + 1), T(cyl(3, cn), [0, 0, Tt - 1.61])];
      for (const k of [-8, 0, 8]) cuts.push(box(-20, 20, k - 0.8, k + 0.8, -1, 0.8));
      return sub(p, U(cuts));
    }
    function testNut() {
      const b = box(-COLLAR_R, COLLAR_R, 0, 20, 0, 2 * COLLAR_R);
      const hole = T(R(thread(24, T_GAP), [-90, 0, 0]), [0, -2, COLLAR_R]);
      const cs = T(R(cyl(2, TD / 2 + 1.5, TD / 2 - 0.5), [90, 0, 0]), [0, 1.99, COLLAR_R]);
      return sub(b, add(hole, cs));
    }

    const info = { L1, L2, BOSS_FACE, COLLAR_END, KNOB_H, THREAD_LEN, NECK_L, SCREW_Z,
      trunkMin: 2 * (COLLAR_END - THREAD_LEN - NECK_L - 8.4 + 8.4 - 0) , R_IN, CONE_H, FLOOR, R_BOT };
    // poloha lice patky pri hlave na limci: r = COLLAR_END - (THREAD_LEN + NECK_L + 8.4) + ...
    info.padR0 = COLLAR_END - THREAD_LEN - NECK_L - 8.4 + 0; // viz assembly.py
    return { center, legInner, legOuter, screw, pad, testNut, info,
      testSlot: () => isec(center(), box(R_OUT - 6, BOSS_FACE + 1, -BOSS_W / 2 - 1, BOSS_W / 2 + 1, 0, doveTop(BOSS_H) + 5)),
      testTongue: () => isec(legInner(), box(BOSS_FACE - 22, BOSS_FACE + 20, -30, 30, 0, doveTop(BOSS_H) + 5)),
      testScrew: () => screw(24, false) };
  }

  // sit pro export: slouci vrcholy, ktere Manifold zdvojuje na hranach (mergeFromVert -> mergeToVert),
  // aby STL i 3MF byly uzavrene (vodotesne) site
  function mesh(m) {
    const g = m.getMesh();
    const np = g.numProp, nv = g.vertProperties.length / np;
    const to = new Uint32Array(nv); for (let i = 0; i < nv; i++) to[i] = i;
    if (g.mergeFromVert) for (let i = 0; i < g.mergeFromVert.length; i++) to[g.mergeFromVert[i]] = g.mergeToVert[i];
    const newId = new Int32Array(nv).fill(-1); let n = 0;
    for (let i = 0; i < nv; i++) if (to[i] === i) newId[i] = n++;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < nv; i++) if (newId[i] >= 0) { const j = newId[i]; pos[3 * j] = g.vertProperties[np * i]; pos[3 * j + 1] = g.vertProperties[np * i + 1]; pos[3 * j + 2] = g.vertProperties[np * i + 2]; }
    const tv = g.triVerts, idx = new Uint32Array(tv.length);
    for (let i = 0; i < tv.length; i++) idx[i] = newId[to[tv[i]]];
    return { pos, idx, vol: m.volume(), bb: m.boundingBox() };
  }
  return { build, mesh, free };
}

export function stl(m, name = "part") {
  const nt = m.idx.length / 3, buf = new ArrayBuffer(84 + 50 * nt), dv = new DataView(buf);
  const hdr = new TextEncoder().encode(("stojan " + name).slice(0, 79));
  new Uint8Array(buf, 0, hdr.length).set(hdr);
  dv.setUint32(80, nt, true);
  let o = 84; const p = m.pos;
  for (let t = 0; t < nt; t++) {
    const a = 3 * m.idx[3 * t], b = 3 * m.idx[3 * t + 1], c = 3 * m.idx[3 * t + 2];
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1;
    dv.setFloat32(o, nx / l, true); dv.setFloat32(o + 4, ny / l, true); dv.setFloat32(o + 8, nz / l, true); o += 12;
    for (const v of [a, b, c]) { dv.setFloat32(o, p[v], true); dv.setFloat32(o + 4, p[v + 1], true); dv.setFloat32(o + 8, p[v + 2], true); o += 12; }
    o += 2;
  }
  return new Uint8Array(buf);
}

// minimalni ZIP (bez komprese)
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (u) => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function zip(files) {
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = f.data, crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint32(14, crc, true);
    h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint32(16, crc, true);
    c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), name);
    off += 30 + name.length + data.length;
  }
  const cs = central.reduce((s, a) => s + a.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, cs, true); e.setUint32(16, off, true);
  const all = [...parts, ...central, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((s, a) => s + a.length, 0));
  let p = 0; for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}

// ZIP s kompresi deflate (CompressionStream v prohlizeci); bez podpory se ulozi bez komprese.
export async function zipDeflate(files) {
  const canDeflate = typeof CompressionStream !== "undefined";
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  for (const f of files) {
    const name = enc.encode(f.name), raw = f.data, crc = crc32(raw);
    let data = raw, method = 0;
    if (canDeflate && raw.length > 256) {
      const c = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
      if (c.length < raw.length) { data = c; method = 8; }
    }
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(8, method, true); h.setUint32(14, crc, true);
    h.setUint32(18, data.length, true); h.setUint32(22, raw.length, true); h.setUint16(26, name.length, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(10, method, true); c.setUint32(16, crc, true);
    c.setUint32(20, data.length, true); c.setUint32(24, raw.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), name);
    off += 30 + name.length + data.length;
  }
  const cs = central.reduce((s, a) => s + a.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
  e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)]);
}


// ---- zaobleni prechodu kapsy (lichobeznik) do valce jako jedna spojita sit
// Pro kazdy bod obrysu kapsy (levy bok, roh, vrch, roh, pravy bok) se v rovine dane osou x a normalou plochy
// spocita presny oblouk tecny k plose kapsy i k valci; sousedni prurezy se spoji do uzavrene site.
export function bossFilletMesh({ R, hwB, hwT, hAt, r, nSide = 34, nCorner = 10, nTop = 6, nArc = 18, eps = 0.05, epsF = 0.01 }) {
  // eps / epsF: oblouk je o tolik zanoreny do valce / do plochy kapsy, aby se plochy protinaly pod malym uhlem a ne presne tecne
  // (tecny prunik dava v rezu drobny zub)
  const xCyl = (y) => Math.sqrt(Math.max(0, R * R - y * y));
  const xCylE = (y) => Math.sqrt(Math.max(0, (R - eps) ** 2 - y * y));
  const kx = (x) => (hAt(x + 0.5) - hAt(x - 0.5));          // dh/dx (zaporne: kapsa ke konci klesa)
  const stations = [];
  // kazda stanice: bod P na hrane kapsa/valec, vnejsi normala plochy v rovine yz a podil vysky w (z = w * h)
  const sideSt = (sgn, w) => {
    const y = sgn * (hwB - (hwB - hwT) * w), xs = xCyl(y), h = hAt(xs), L = Math.hypot(h, hwB - hwT);
    return { y, z: w * h, xs, w, n: [sgn * h / L, (hwB - hwT) / L] };
  };
  const cornerSt = (sgn, f) => {
    const y = sgn * hwT, xs = xCyl(y), h = hAt(xs), L = Math.hypot(h, hwB - hwT);
    const a0 = Math.atan2((hwB - hwT) / L, sgn * h / L), a = a0 + (Math.PI / 2 - a0) * f;
    return { y, z: h, xs, w: 1, n: [Math.cos(a), Math.sin(a)] };
  };
  const topSt = (v) => { const y = v * hwT, xs = xCyl(y); return { y, z: hAt(xs), xs, w: 1, n: [0, 1] }; };
  const w0 = -0.04;                      // zacatek kousek pod podlozkou (pak se orizne)
  for (let i = 0; i <= nSide; i++) stations.push(sideSt(-1, w0 + (1 - w0) * i / nSide));
  for (let i = 1; i < nCorner; i++) stations.push(cornerSt(-1, i / nCorner));
  for (let i = 0; i <= nTop; i++) stations.push(topSt(-1 + 2 * i / nTop));
  for (let i = nCorner - 1; i >= 1; i--) stations.push(cornerSt(1, i / nCorner));
  for (let i = nSide; i >= 0; i--) stations.push(sideSt(1, w0 + (1 - w0) * i / nSide));

  const rings = stations.map(({ y, z, xs, w, n }) => {
    // rovina prurezu: e1 = smer plochy kapsy podel delky (pri stalem podilu vysky), e2 = normala plochy kolma na e1
    const d1 = [1, 0, kx(xs) * w], l1 = Math.hypot(...d1), e1 = d1.map((v) => v / l1);
    const n3 = [0, n[0], n[1]], dp = n3[0] * e1[0] + n3[2] * e1[2];
    const d2 = [n3[0] - dp * e1[0], n3[1], n3[2] - dp * e1[2]], l2 = Math.hypot(...d2), e2 = d2.map((v) => v / l2);
    // valec v rovine (a, t): bod P + a e1 + t e2 lezi na valci
    const ac = (t) => (xCylE(y + t * e2[1]) - xs - t * e2[0]) / e1[0];
    const dist = (c) => {
      let bt = 0, bd = Infinity;
      for (let i = 0; i <= 48; i++) { const t = -r + 4 * r * i / 48, d = Math.hypot(c[0] - ac(t), c[1] - t); if (d < bd) { bd = d; bt = t; } }
      let lo = bt - 4 * r / 48, hi = bt + 4 * r / 48;
      for (let i = 0; i < 40; i++) { const a = lo + (hi - lo) * 0.382, b = lo + (hi - lo) * 0.618;
        if (Math.hypot(c[0] - ac(a), c[1] - a) < Math.hypot(c[0] - ac(b), c[1] - b)) hi = b; else lo = a; }
      const t = (lo + hi) / 2; return [Math.hypot(c[0] - ac(t), c[1] - t), t];
    };
    // stred oblouku (u, r): tecny k plose kapsy (t = 0) a ke valci
    let lo = 0, hi = 3 * r;
    for (let i = 0; i < 50; i++) { const mid = (lo + hi) / 2; if (dist([mid, r - epsF])[0] < r) lo = mid; else hi = mid; }
    const u = (lo + hi) / 2, tT = dist([u, r - epsF])[1];
    let aT = Math.atan2(tT - (r - epsF), ac(tT) - u); const aF = -Math.PI / 2;
    if (aT - aF > Math.PI) aT -= 2 * Math.PI; if (aF - aT > Math.PI) aT += 2 * Math.PI;
    const pts2 = [];
    for (let i = 0; i <= nArc; i++) { const a = aF + (aT - aF) * i / nArc; pts2.push([u + r * Math.cos(a), r - epsF + r * Math.sin(a)]); }
    pts2.push([ac(tT) - 2.5, tT], [-2.5, -1.5], [u, -1.5]);
    // zaokrouhleno na float32, aby site (Float32Array) i obalky rohu mely presne stejne body
    return pts2.map(([a, t]) => [xs + a * e1[0] + t * e2[0], y + t * e2[1], z + a * e1[2] + t * e2[2]].map(Math.fround));
  });
  // indexy useku: levy bok | levy roh | vrch | pravy roh | pravy bok (sousedni useky sdileji krajni prurez)
  const iL = nSide, iT0 = nSide + nCorner, iT1 = iT0 + nTop, iR = iT1 + nCorner, M = rings.length;
  const strips = [[0, iL], [iT0, iT1], [iR, M - 1]].map(([a, b]) => ringsMesh(rings.slice(a, b + 1)));
  // roh: pro kazdou dvojici sousednich prurezu konvexni kousky (trojuhelniky z vnitrniho bodu K) spojene obalkou
  const cornerHulls = [];
  const K = rings[0].length, iK = K - 2, iW = K - 3, iB = K - 1, nA = K - 3;   // poradi: oblouk (nA bodu), W, K, B
  for (const [a, b] of [[iL, iT0], [iT1, iR]]) for (let i = a; i < b; i++) {
    const tri = (rg) => { const out = []; for (let k = 0; k + 1 < nA; k++) out.push([rg[iK], rg[k], rg[k + 1]]);
      out.push([rg[iK], rg[nA - 1], rg[iW]], [rg[iK], rg[iB], rg[0]]); return out; };
    const t0 = tri(rings[i]), t1 = tri(rings[i + 1]);
    for (let k = 0; k < t0.length; k++) cornerHulls.push([...t0[k], ...t1[k]]);
  }
  return { strips, cornerHulls, rings };
}

// uzavrena sit z posloupnosti prurezu (plast + vika), kladne orientovana
function ringsMesh(rings) {
  const K = rings[0].length, M = rings.length, verts = [], tris = [];
  for (const rg of rings) for (const p of rg) verts.push(p[0], p[1], p[2]);
  const id = (i, j) => i * K + (j % K);
  for (let i = 0; i + 1 < M; i++) for (let j = 0; j < K; j++) {
    tris.push(id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i, j), id(i + 1, j + 1), id(i + 1, j));
  }
  // vika: vejir z vnitrniho bodu K (predposledni bod prurezu), ze ktereho je videt cely obrys
  for (const [ri, flip] of [[0, true], [M - 1, false]]) {
    const c = K - 2;
    for (let j = c + 1; j < c + K - 1; j++) flip ? tris.push(id(ri, c), id(ri, j + 1), id(ri, j)) : tris.push(id(ri, c), id(ri, j), id(ri, j + 1));
  }
  let vol = 0;
  for (let i = 0; i < tris.length; i += 3) {
    const a = tris[i] * 3, b = tris[i + 1] * 3, c = tris[i + 2] * 3;
    vol += verts[a] * (verts[b + 1] * verts[c + 2] - verts[b + 2] * verts[c + 1]) - verts[a + 1] * (verts[b] * verts[c + 2] - verts[b + 2] * verts[c]) + verts[a + 2] * (verts[b] * verts[c + 1] - verts[b + 1] * verts[c]);
  }
  if (vol < 0) for (let i = 0; i < tris.length; i += 3) { const t = tris[i + 1]; tris[i + 1] = tris[i + 2]; tris[i + 2] = t; }
  return { verts: new Float32Array(verts), tris: new Uint32Array(tris) };
}
