// Xmas Tree Stand Studio – parametric 3D printable Christmas tree stand
// Interactive web configurator with 3D preview and print plates: https://xtss.mago.cz
// Same geometry as the web configurator (web/wwwroot/js/stojan.js). Units: mm.
// Tested with OpenSCAD 2021.01. Source: Xmas Tree Stand Studio repository (web configurator + OpenSCAD).

/* [Part to export] */
// Which part to generate. Print counts: cylinder 1x, legs 4x each, screws and pads 4x.
part = "center"; // [center:Center cylinder (1x), leg_inner:Inner leg part (4x), leg_outer:Outer leg part (4x), screw:Clamping screw (4x), pad:Pressure pad (4x), screws_and_pads:4 screws + 4 pads on one plate, test_joint:Test pieces - dovetail slot and tongue, test_thread:Test pieces - nut and short screw]

/* [Printer] */
// Dimensions are limited so every part fits on the bed (2 mm margin).
printer = "a1mini"; // [a1mini:Bambu Lab A1 mini (180x180x180), a1:Bambu Lab A1 (256x256x256), p1:Bambu Lab P1S / P1P / X1C (256x256x256), h2d:Bambu Lab H2D single nozzle (325x320x325), h2s:Bambu Lab H2S (340x320x340), mini:Prusa MINI+ (180x180x180), mk4:Prusa MK4S (250x210x220), core1:Prusa CORE One (250x220x270), xl:Prusa XL (360x360x360), e3se:Creality Ender-3 V3 SE (220x220x250), e3ke:Creality Ender-3 V3 KE (220x220x240), k1:Creality K1 / K1C (220x220x250), k1max:Creality K1 Max (300x300x300), k2:Creality K2 (260x260x260), k2pro:Creality K2 Pro (300x300x300), k2plus:Creality K2 Plus (350x350x350), kobra3:Anycubic Kobra 3 (250x250x260), custom:Custom size]
// Used only with "Custom size"
custom_bed_x = 220; // [160:1:1000]
custom_bed_y = 220; // [160:1:1000]
custom_bed_z = 250; // [150:1:1000]

/* [Cylinder] */
inner_diameter = 100; // [70:1:160]
wall_thickness = 10; // [6:0.5:15]
cylinder_height = 150; // [100:1:260]
floor_thickness = 10; // [5:0.5:20]
// Ribs at the bottom form a funnel that centers the trunk end; water stays between them.
centering_ribs = 8; // [4:1:12]
// Free diameter between the ribs at the floor
rib_free_diameter = 50; // [30:1:110]
// From the floor to where the ribs meet the wall
rib_height = 50; // [10:1:80]

/* [Legs] */
// Total span of the stand (each leg = 2 equal parts)
stand_span = 520; // [400:5:1000]
// Triangular legs, hollow and open at the bottom (print with 3 walls, 15 % infill)
hollow_legs = true;
leg_wall = 5; // [3:0.5:10]

/* [Clamping screws] */
screw_axis_below_rim = 30; // [22:1:60]
thread_diameter = 16; // [12:1:22]
thread_pitch = 3.5; // [2.5:0.5:5]

/* [Print tolerances] */
// Horizontal clearance per side (negative = interference fit)
dovetail_clearance = 0.3; // [-0.3:0.05:0.6]
// Height of the crush ribs above the tongue surface (0 = no ribs). They touch the slot when higher than the clearance.
crush_rib_height = 0.4; // [0:0.05:1]
// Radial clearance, applied to both screw and nut (negative = tighter)
thread_clearance = 0.25; // [-0.1:0.05:0.5]

/* [Quality] */
// Draft renders much faster; Fine gives smoother surfaces
quality = "normal"; // [draft:Draft, normal:Normal, fine:Fine]

/* [Hidden] */
EPS = 0.01;

// ------------------------------------------------------------ printer limits
BEDS = [["a1mini",180,180,180],["a1",256,256,256],["p1",256,256,256],["h2d",325,320,325],["h2s",340,320,340],
        ["mini",180,180,180],["mk4",250,210,220],["core1",250,220,270],["xl",360,360,360],["e3se",220,220,250],
        ["e3ke",220,220,240],["k1",220,220,250],["k1max",300,300,300],["k2",260,260,260],["k2pro",300,300,300],
        ["k2plus",350,350,350],["kobra3",250,250,260]];
function bed_of(id) = let(r = [for (b = BEDS) if (b[0] == id) b]) len(r) ? [r[0][1], r[0][2], r[0][3]] : [custom_bed_x, custom_bed_y, custom_bed_z];
BED = bed_of(printer);
B_SHORT = min(BED[0], BED[1]) - 4;
B_LONG = max(BED[0], BED[1]) - 4;

// effective (bed-limited) values
P_WALL = wall_thickness;
P_DIN = min(inner_diameter, floor(B_SHORT - 2 * P_WALL - 44));
P_H = min(cylinder_height, floor(BED[2] - 2));
P_FACE = P_DIN / 2 + P_WALL + 22;
P_SPAN = min(stand_span, floor(2 * (P_FACE + 2 * (B_LONG - 18)) / 5) * 5);
P_DBOT = min(rib_free_diameter, P_DIN - 6);

if (P_DIN < inner_diameter) echo(str("NOTE: inner diameter limited by the printer bed to ", P_DIN, " mm"));
if (P_H < cylinder_height) echo(str("NOTE: cylinder height limited by the printer bed to ", P_H, " mm"));
if (P_SPAN < stand_span) echo(str("NOTE: stand span limited by the printer bed to ", P_SPAN, " mm"));

// ------------------------------------------------------------ derived dimensions (as in stojan.js)
SEG = quality == "draft" ? 40 : quality == "fine" ? 128 : 72;
THR_N = quality == "draft" ? 24 : quality == "fine" ? 72 : 40;
ARC_N = quality == "draft" ? 12 : quality == "fine" ? 36 : 20;
LOFT_STEP = quality == "draft" ? 3 : quality == "fine" ? 1 : 1.5;   // trapezoid loft: section spacing
LOFT_LEV = quality == "draft" ? 4 : quality == "fine" ? 12 : 8;     // and points up each flank
$fn = SEG;

R_IN = P_DIN / 2; WALL = P_WALL; H = P_H; R_OUT = R_IN + WALL;
FLOOR = floor_thickness; R_BOT = P_DBOT / 2; CONE_H = rib_height;
BOSS_W = 44; BOSS_FACE = R_OUT + 22; BOSS_H = min(74, H - 30);
SLOT_DEPTH = 12; HW_MOUTH = 8; HW_BASE = 13; TAPER = 1; CLR = dovetail_clearance; RIB = crush_rib_height; CHAMF = 0.8;
SLOPE = (HW_BASE - HW_MOUTH) / SLOT_DEPTH;
TOP_W = 8; LEG_T = leg_wall; HOLLOW = hollow_legs; WALL_J = 4;
L1 = (P_SPAN / 2 - BOSS_FACE) / 2; L2 = L1;
JOINT_H = max(36, min(52, BOSS_H - 14)); H_TIP = 22;
TD = thread_diameter; TP = thread_pitch; TH = min(TD * 0.09, (TP - 1.0) / 2); TCREST = (TP - 2 * TH) / 2;
T_GAP = thread_clearance; SCREW_Z = H - screw_axis_below_rim;
COLLAR_R = TD / 2 + 9; COLLAR_END = R_OUT + 15;
THREAD_LEN = COLLAR_END - 27; NECK_D = 8; NECK_L = 3.6; HEAD_D = 12; HEAD_L = 3;
KNOB_D = max(46, TD * 2.6); KNOB_H = 14;
TAPER_S = TAPER / 70; HW_MOUTH2 = 5; HW_BASE2 = 8;
FIL_FLOOR = 10; FIL_RIB = 6; RIB_T = 4; RIB_CORNER = 16;

// ------------------------------------------------------------ helpers
module hull_pts(p) hull() polyhedron(points = p, faces = [[for (i = [0:len(p) - 1]) i]]);
module loft(secs) for (i = [0:len(secs) - 2]) hull_pts(concat(secs[i], secs[i + 1]));
function lin(a, b, n) = [for (i = [0:n]) a + (b - a) * i / n];
function unit(v) = v / norm(v);
function steps_x(a, b, st) = let(n = max(2, ceil((b - a) / st))) lin(a, b, n);

// leg height: straight on the inner part; on the outer part a smooth (Hermite) curve that continues the inner slope
// and runs out level into the tip, so the flanks blend into the rounded end in every layer
function leg_h(x) =
  let(x0 = BOSS_FACE, x1 = BOSS_FACE + L1, x2 = BOSS_FACE + L1 + L2 - 18, s1 = (JOINT_H - BOSS_H) / (x1 - x0))
  x <= x0 ? BOSS_H : x >= x2 ? H_TIP : x <= x1 ? BOSS_H + s1 * (x - x0) :
  let(L = x2 - x1, t = (x - x1) / L) (2 * t * t * t - 3 * t * t + 1) * JOINT_H + (t * t * t - 2 * t * t + t) * L * s1 + (3 * t * t - 2 * t * t * t) * H_TIP;
// one closed polyhedron through dense trapezoid sections [bottom +y, bottom -y, top +y, top -y]; extra points up the
// flanks keep the twisted flank surface from leaving tiny steps in the layers (hulls between sections did)
module trap_loft(secs) {
  n = LOFT_LEV;
  rings = [for (q = secs) concat([for (k = [0:n - 1]) q[0] + (q[2] - q[0]) * k / n], [q[2]], [for (k = [0:n]) q[3] + (q[1] - q[3]) * k / n])];
  M = len(rings); K = len(rings[0]);
  pts = [for (r = rings) each r];
  side = [for (i = [0:M - 2], j = [0:K - 1]) each [[i * K + j, i * K + (j + 1) % K, (i + 1) * K + (j + 1) % K], [i * K + j, (i + 1) * K + (j + 1) % K, (i + 1) * K + j]]];
  caps = [[for (j = [K - 1:-1:0]) j], [for (j = [0:K - 1]) (M - 1) * K + j]];
  tri = concat(side, [for (c = caps, k = [1:len(c) - 2]) [c[0], c[k], c[k + 1]]]);
  vol = sum_list([for (f = tri) pts[f[0]] * cross(pts[f[1]], pts[f[2]])]);
  faces0 = concat(side, caps);
  polyhedron(points = pts, faces = vol > 0 ? [for (f = faces0) [for (k = [len(f) - 1:-1:0]) f[k]]] : faces0, convexity = 4);
}

// ------------------------------------------------------------ dovetail (double lobe, rounded ends)
function prof(xf, z, height, off, dOff = 0, ext = 1) =
  let(t = TAPER * max(0, z) / height, xo = xf + ext, xb = xf - SLOT_DEPTH + dOff)
  [for (s = [1, -1]) each [[xo, s * (HW_MOUTH - ext * SLOPE - t + off), z], [xb, s * (HW_MOUTH + (xf - xb) * SLOPE - t + off), z]]];

function dsec_yz(hw, zc, off, zb = -1) = concat(
  [for (i = [0:3]) let(z = zb + (zc - zb) * i / 3, w = hw - TAPER_S * max(z, 0) + off) each [[z, w], [z, -w]]],
  let(r = hw - TAPER_S * zc + off) [for (i = [0:ARC_N]) let(th = 180 * i / ARC_N) [zc + r * sin(th), r * cos(th)]]);
function dsec(x, hw, zc, off, zb = -1) = [for (p = dsec_yz(hw, zc, off, zb)) [x, p[1], p[0]]];

function fits(hProf, hwB, zb, zc) =
  let(run = (BOSS_W - TOP_W) / 2, sl = run / hProf, hw0 = BOSS_W / 2 - WALL_J / sin(atan2(hProf, run)),
      ps = dsec_yz(hwB, zc, 0, zb))
  min([for (p = ps) hw0 - sl * max(p[0], 0) - abs(p[1])]) >= -1e-6 && max([for (p = ps) p[0]]) <= hProf - WALL_J;
function fit_zc(hProf, hwB, zb, zc) = (zc < 300 && fits(hProf, hwB, zb, zc + 0.25)) ? fit_zc(hProf, hwB, zb, zc + 0.25) : zc;
function dove(hProf) = let(z1 = fit_zc(hProf, HW_BASE, -1, 6), z2 = fit_zc(hProf, HW_BASE2, z1, z1)) [z1, z2 >= z1 + 4 ? z2 : undef];
function dove_top(hProf) = let(d = dove(hProf)) d[1] != undef ? d[1] + HW_BASE2 : d[0] + HW_BASE;

module lobe(xf, hwM, hwB, zc, off, zb, dOff = 0) {
  sl = (hwB - hwM) / SLOT_DEPTH; xb = xf - SLOT_DEPTH + dOff;
  hull_pts(concat(dsec(xf + 1, hwM - sl, zc, off, zb), dsec(xb, hwM + (xf - xb) * sl, zc, off, zb)));
}
module slot(xf, hProf) {
  d = dove(hProf);
  lobe(xf, HW_MOUTH, HW_BASE, d[0], 0, -1);
  if (d[1] != undef) lobe(xf, HW_MOUTH2, HW_BASE2, d[1], 0, d[0]);
  hull_pts(concat(prof(xf, -1, 70, CHAMF + 1, -(CHAMF + 1)), prof(xf, CHAMF, 70, 0)));
}
module tongue(xf, hProf) {
  d = dove(hProf); dd = max(0.2, 0.3 + CLR);   // tongue always at least 0.2 mm shorter than the slot
  lobe(xf, HW_MOUTH, HW_BASE, d[0], -CLR, CHAMF, dd);
  if (d[1] != undef) lobe(xf, HW_MOUTH2, HW_BASE2, d[1], -CLR, d[0], dd);
  hull_pts(concat(prof(xf, 0, 70, -CLR - CHAMF, dd + CHAMF), prof(xf, CHAMF + 0.01, 70, -CLR, dd)));
  // crush ribs on the slanted flanks of the big lobe
  dx = SLOT_DEPTH - dd; Lf = norm([dx, dx * SLOPE]);
  u = [-dx / Lf, dx * SLOPE / Lf]; n = [dx * SLOPE / Lf, dx / Lf]; ribH = RIB;   // rib height above the actual tongue surface
  if (RIB > 0) for (s = [1, -1], f = [0.3, 0.72])
    hull_pts([for (z = [6, max(7, d[0] - 1)]) let(M = [xf, HW_MOUTH - TAPER_S * z - CLR], Pp = M + f * Lf * u)
      each [for (q = [Pp + 0.45 * u - 0.1 * n, Pp - 0.45 * u - 0.1 * n, Pp + ribH * n]) [q[0], s * q[1], z]]]);
}

// leg trapezoid shrunk by 'inset' normal to the walls (vertical plane at x), from z = -1
function trap_sec(x, h, inset) =
  let(run = (BOSS_W - TOP_W) / 2, sl = run / h, hw0 = BOSS_W / 2 - inset / sin(atan2(h, run)),
      zt0 = h - inset, hwt0 = hw0 - sl * zt0,
      zt = hwt0 < 0.4 ? (hw0 - 0.4) / sl : zt0, hwt = hwt0 < 0.4 ? 0.4 : hwt0)
  [[x, hw0 + sl, -1], [x, -(hw0 + sl), -1], [x, hwt, zt], [x, -hwt, zt]];
function tsec(x, h) = [[x, BOSS_W / 2, 0], [x, -BOSS_W / 2, 0], [x, TOP_W / 2, h], [x, -TOP_W / 2, h]];

// ------------------------------------------------------------ thread (right hand, 45 deg flanks)
function thread_r(u0) =
  let(rMaj = TD / 2, rMin = TD / 2 - TH, fl = (TP - 2 * TCREST) / 2, u = u0 - TP * floor(u0 / TP))
  u < TCREST ? rMin : u < TCREST + fl ? rMin + (u - TCREST) / fl * TH :
  u < 2 * TCREST + fl ? rMaj : rMaj - (u - 2 * TCREST - fl) / fl * TH;
module thread(len, grow) {
  turns = len / TP;
  linear_extrude(height = len, twist = -360 * turns, slices = max(2, floor(turns * THR_N / 2) + 1), convexity = 10)
    polygon([for (k = [0:THR_N - 1]) let(th = 360 * k / THR_N, r = thread_r(TP * k / THR_N) + grow) [r * cos(th), r * sin(th)]]);
}

// ------------------------------------------------------------ center cylinder
// Pocket boss: a sharp trapezoid (same section as the leg) plus a separate continuous fillet into the wall.
// For every point of the boss outline (left flank, corner, top, corner, right flank) the exact arc tangent to the
// boss face and to the cylinder is computed in the plane given by the face direction and its normal; neighbouring
// sections are stitched into one closed polyhedron (as bossFilletMesh in stojan.js).
KB = (BOSS_H - JOINT_H) / L1; FIL_R = 8; FIL_EPSF = 0.01;
FIL_EPS = R_OUT * (1 - cos(180 / SEG)) + 0.03;   // arc sinks this much into the boss face / below the faceted wall
F_SIDE = quality == "draft" ? 14 : quality == "fine" ? 34 : 22;
F_CORNER = quality == "draft" ? 5 : quality == "fine" ? 10 : 7;
F_TOP = quality == "draft" ? 3 : quality == "fine" ? 6 : 4;
F_ARC = quality == "draft" ? 8 : quality == "fine" ? 18 : 12;
function boss_h(x) = BOSS_H + (BOSS_FACE - x) * KB;
function xcyl(y, Rr) = sqrt(max(0, Rr * Rr - y * y));
function boss_sec(x) = let(h = boss_h(x)) [[x, BOSS_W / 2, 0], [x, -BOSS_W / 2, 0], [x, TOP_W / 2, h], [x, -TOP_W / 2, h]];
module boss() {
  xa = sqrt(R_OUT * R_OUT - (BOSS_W / 2 + 1) * (BOSS_W / 2 + 1)) - 2;
  trap_loft([for (x = steps_x(xa, BOSS_FACE, LOFT_STEP)) boss_sec(x)]);
  intersection() { boss_fillet(); translate([0, -100, 0]) cube([R_OUT + 40, 200, 400]); }
}
// stations: [y, z, xs, w, n2]  (w = share of the height, n2 = outward face normal in the yz plane)
HWB = BOSS_W / 2; HWT = TOP_W / 2;
function st_side(sg, w) = let(y = sg * (HWB - (HWB - HWT) * w), xs = xcyl(y, R_OUT), h = boss_h(xs), L = norm([h, HWB - HWT]))
  [y, w * h, xs, w, [sg * h / L, (HWB - HWT) / L]];
function st_corner(sg, f) = let(y = sg * HWT, xs = xcyl(y, R_OUT), h = boss_h(xs), L = norm([h, HWB - HWT]),
  a0 = atan2((HWB - HWT) / L, sg * h / L), a = a0 + (90 - a0) * f) [y, h, xs, 1, [cos(a), sin(a)]];
function st_top(v) = let(y = v * HWT, xs = xcyl(y, R_OUT)) [y, boss_h(xs), xs, 1, [0, 1]];
W0 = -0.04;
STATIONS = concat(
  [for (i = [0:F_SIDE]) st_side(-1, W0 + (1 - W0) * i / F_SIDE)],
  [for (i = [1:F_CORNER - 1]) st_corner(-1, i / F_CORNER)],
  [for (i = [0:F_TOP]) st_top(-1 + 2 * i / F_TOP)],
  [for (i = [F_CORNER - 1:-1:1]) st_corner(1, i / F_CORNER)],
  [for (i = [F_SIDE:-1:0]) st_side(1, W0 + (1 - W0) * i / F_SIDE)]);

// in the section plane (a along e1, t along e2) the cylinder is a = fa(t)
function fa(F, t) = (xcyl(F[0] + t * F[2][1], R_OUT - FIL_EPS) - F[1] - t * F[2][0]) / F[3][0];
function dpt(F, c, t) = norm([c[0] - fa(F, t), c[1] - t]);
function gold(F, c, lo, hi, n) = n == 0 ? (lo + hi) / 2 :
  let(a = lo + (hi - lo) * 0.382, b = lo + (hi - lo) * 0.618)
  dpt(F, c, a) < dpt(F, c, b) ? gold(F, c, lo, b, n - 1) : gold(F, c, a, hi, n - 1);
function nearest_t(F, c) = let(N = 32, ts = [for (i = [0:N]) -FIL_R + 4 * FIL_R * i / N], ds = [for (t = ts) dpt(F, c, t)],
  m = min(ds), i = search(m, ds)[0], h = 4 * FIL_R / N) gold(F, c, ts[i] - h, ts[i] + h, 30);
function cdist(F, c) = dpt(F, c, nearest_t(F, c));
function fit_u(F, lo, hi, n) = n == 0 ? (lo + hi) / 2 :
  let(mid = (lo + hi) / 2) cdist(F, [mid, FIL_R - FIL_EPSF]) < FIL_R ? fit_u(F, mid, hi, n - 1) : fit_u(F, lo, mid, n - 1);
function fil_ring(st) =
  let(y = st[0], z = st[1], xs = st[2], w = st[3], n = st[4],
      d1 = [1, 0, (boss_h(xs + 0.5) - boss_h(xs - 0.5)) * w], e1 = d1 / norm(d1),
      n3 = [0, n[0], n[1]], dp = n3 * e1, d2 = n3 - dp * e1, e2 = d2 / norm(d2),
      F = [y, xs, [e2[0], e2[1]], e1],
      u = fit_u(F, 0, 3 * FIL_R, 36), c = [u, FIL_R - FIL_EPSF], tT = nearest_t(F, c),
      aT0 = atan2(tT - c[1], fa(F, tT) - u), aT = aT0 - (-90) > 180 ? aT0 - 360 : (-90) - aT0 > 180 ? aT0 + 360 : aT0,
      p2 = concat([for (i = [0:F_ARC]) let(a = -90 + (aT + 90) * i / F_ARC) [u + FIL_R * cos(a), c[1] + FIL_R * sin(a)]],
                  [[fa(F, tT) - 2.5, tT], [-2.5, -1.5], [u, -1.5]]))
  [for (q = p2) [xs + q[0] * e1[0] + q[1] * e2[0], y + q[1] * e2[1], z + q[0] * e1[2] + q[1] * e2[2]]];
// flanks and top: closed polyhedra; corners: union of small convex pieces (the inner side of a corner sweep folds)
module boss_fillet() {
  rings = [for (st = STATIONS) fil_ring(st)];
  iL = F_SIDE; iT0 = F_SIDE + F_CORNER; iT1 = iT0 + F_TOP; iR = iT1 + F_CORNER; M = len(rings);
  ring_solid([for (i = [0:iL]) rings[i]]);
  ring_solid([for (i = [iT0:iT1]) rings[i]]);
  ring_solid([for (i = [iR:M - 1]) rings[i]]);
  K = len(rings[0]); nA = K - 3; iW = K - 3; iK = K - 2; iB = K - 1;
  for (rg = [[iL, iT0], [iT1, iR]], i = [rg[0]:rg[1] - 1]) {
    r0 = rings[i]; r1 = rings[i + 1];
    for (k = [0:nA - 2]) hull_pts([r0[iK], r0[k], r0[k + 1], r1[iK], r1[k], r1[k + 1]]);
    hull_pts([r0[iK], r0[nA - 1], r0[iW], r1[iK], r1[nA - 1], r1[iW]]);
    hull_pts([r0[iK], r0[iB], r0[0], r1[iK], r1[iB], r1[0]]);
  }
}
// closed polyhedron through a sequence of rings; caps fanned from the inner point K (second to last), which sees the whole outline
module ring_solid(rings) {
  M = len(rings); K = len(rings[0]); c = K - 2;
  pts = [for (r = rings) each r];
  side = [for (i = [0:M - 2], j = [0:K - 1]) each [[i * K + j, i * K + (j + 1) % K, (i + 1) * K + (j + 1) % K], [i * K + j, (i + 1) * K + (j + 1) % K, (i + 1) * K + j]]];
  caps = concat([for (j = [c + 1:c + K - 2]) [c, (j + 1) % K, j % K]], [for (j = [c + 1:c + K - 2]) [(M - 1) * K + c, (M - 1) * K + j % K, (M - 1) * K + (j + 1) % K]]);
  faces0 = concat(side, caps);
  vol = sum_list([for (f = faces0) let(a = pts[f[0]], b = pts[f[1]], cc = pts[f[2]]) a * cross(b, cc)]);
  // OpenSCAD wants faces clockwise seen from outside
  polyhedron(points = pts, faces = vol > 0 ? [for (f = faces0) [f[0], f[2], f[1]]] : faces0, convexity = 6);
}
function sum_list(v, i = 0, acc = 0) = i >= len(v) ? acc : sum_list(v, i + 1, acc + v[i]);
// base ring lies on a cylinder 3 mm below the surface (not in a plane), so the collar flank starts inside the wall without a notch
module collar()
  hull_pts(concat([for (k = [0:47]) let(t = 360 * k / 48, yb = (COLLAR_R + 10) * cos(t), Rb = R_OUT - 3) [sqrt(Rb * Rb - yb * yb), yb, SCREW_Z + (COLLAR_R + 19) * sin(t)]],
                  [for (k = [0:47]) let(t = 360 * k / 48) [COLLAR_END, COLLAR_R * cos(t), SCREW_Z + COLLAR_R * sin(t)]]));

// fillet along a straight edge: full radius r at pFull, shrinking towards pEnd
module fillet_profile(r) polygon(concat([[-0.6, -0.6], [r, -0.6]], [for (i = [0:16]) let(th = 270 - 90 * i / 16) [r + r * cos(th), r + r * sin(th)]], [[-0.6, r]]));
module fillet_strip(pFull, pEnd, legA, legB, r) {
  L = norm(pEnd - pFull); ed = (pEnd - pFull) / L;
  A0 = unit(legA - ed * (legA * ed)); B0 = unit(legB - ed * (legB * ed));
  flip = cross(A0, B0) * ed < 0;
  A = flip ? B0 : A0; Bv = flip ? A0 : B0;
  multmatrix([[A[0], Bv[0], ed[0], pFull[0]], [A[1], Bv[1], ed[1], pFull[1]], [A[2], Bv[2], ed[2], pFull[2]], [0, 0, 0, 1]])
    if (flip) mirror([1, -1, 0]) linear_extrude(height = L, scale = 0.06) fillet_profile(r);
    else linear_extrude(height = L, scale = 0.06) fillet_profile(r);
}
// point of plane (P, nrm) at height z on the cylinder of radius Rr, within 40 deg of 'near'
function pcp_f(P, nrm, z, Rr, ph) = ([Rr * cos(ph), Rr * sin(ph), z] - P) * nrm;
function pcp_bis(P, nrm, z, Rr, lo, hi, n) =
  n == 0 ? (lo + hi) / 2 :
  let(mid = (lo + hi) / 2) pcp_f(P, nrm, z, Rr, lo) * pcp_f(P, nrm, z, Rr, mid) <= 0 ? pcp_bis(P, nrm, z, Rr, lo, mid, n - 1) : pcp_bis(P, nrm, z, Rr, mid, hi, n - 1);
function plane_cyl_point(P, nrm, z, Rr, near) = let(ph0 = atan2(near[1], near[0]), ph = pcp_bis(P, nrm, z, Rr, ph0 - 40, ph0 + 40, 50)) [Rr * cos(ph), Rr * sin(ph), z];

module rib_fillets() for (s = [1, -1]) {
  A = [R_BOT, s * RIB_T / 2, FLOOR]; Bc = [R_IN + 1, s * RIB_CORNER / 2, FLOOR]; C = [R_IN + 1, s * RIB_T / 2, FLOOR + CONE_H];
  n0 = unit(cross(Bc - A, C - A)); nrm = n0[1] * s < 0 ? -n0 : n0;
  W0 = plane_cyl_point(A, nrm, FLOOR, R_IN, Bc);
  fillet_strip(W0, A, [nrm[0], nrm[1], 0], [0, 0, 1] - nrm * nrm[2], FIL_RIB);
  W1 = plane_cyl_point(A, nrm, FLOOR + CONE_H - 1, R_IN, C);
  mid = (W0 + W1) / 2; t0 = unit([-mid[1], mid[0], 0]); tang = t0 * nrm < 0 ? -t0 : t0;
  inw = [-mid[0], -mid[1], 0]; inward = inw - nrm * (inw * nrm);
  fillet_strip(W0, W1, tang, inward, FIL_RIB);
}
module floor_fillet()
  rotate_extrude() polygon(concat([[R_IN - FIL_FLOOR, FLOOR - 0.5], [R_IN + 1, FLOOR - 0.5], [R_IN + 1, FLOOR + FIL_FLOOR], [R_IN, FLOOR + FIL_FLOOR]],
    [for (i = [1:23]) let(th = -90 * i / 24) [R_IN - FIL_FLOOR + FIL_FLOOR * cos(th), FLOOR + FIL_FLOOR + FIL_FLOOR * sin(th)]], [[R_IN - FIL_FLOOR, FLOOR]]));
module centering_ribs() {
  for (k = [0:centering_ribs - 1]) rotate([0, 0, 360 / centering_ribs * k]) {
    hull_pts(concat([for (y = [-RIB_T / 2, RIB_T / 2]) each [[R_BOT, y, FLOOR - 0.5], [R_IN + 1, y, FLOOR + CONE_H]]],
                    [for (y = [-RIB_CORNER / 2, RIB_CORNER / 2]) [R_IN + 1, y, FLOOR - 0.5]]));
    rib_fillets();
  }
  floor_fillet();
}

module center_part() {
  difference() {
    union() {
      difference() {
        intersection() {
          union() {
            intersection() { cylinder(h = H, r = R_OUT); union() { cylinder(h = H - 2, r = R_OUT + 1); translate([0, 0, H - 2 - EPS]) cylinder(h = 2 + EPS, r1 = R_OUT, r2 = R_OUT - 2); } }
            for (a = [0:3]) rotate([0, 0, 90 * a]) boss();
            for (a = [0:3]) rotate([0, 0, 45 + 90 * a]) collar();
          }
          translate([-400, -400, -1]) cube([800, 800, H + 1]);
        }
        translate([0, 0, FLOOR]) cylinder(h = H, r = R_IN);
      }
      centering_ribs();
    }
    translate([0, 0, H - 4]) cylinder(h = 4 + EPS, r1 = R_IN, r2 = R_IN + 3);
    for (a = [0:3]) rotate([0, 0, 90 * a]) slot(BOSS_FACE, BOSS_H);
    for (a = [0:3]) rotate([0, 0, 45 + 90 * a]) {
      translate([R_IN - 3, 0, SCREW_Z]) rotate([0, 90, 0]) thread(COLLAR_END - R_IN + 6, T_GAP);
      translate([COLLAR_END - 2 + EPS, 0, SCREW_Z]) rotate([0, 90, 0]) cylinder(h = 2, r1 = TD / 2 - 0.5, r2 = TD / 2 + 1.5);
    }
  }
}

// ------------------------------------------------------------ legs
module leg_loft(xa, xb) trap_loft([for (x = steps_x(xa, xb, LOFT_STEP)) tsec(x, leg_h(x))]);
module leg_cavity(xa, xb) trap_loft([for (x = steps_x(xa, xb, LOFT_STEP)) trap_sec(x, leg_h(x), LEG_T)]);

module leg_inner() {
  x0 = BOSS_FACE + 0.3; x1 = BOSS_FACE + L1;
  difference() {
    union() { leg_loft(x0, x1); tongue(BOSS_FACE, BOSS_H); }
    slot(x1, JOINT_H);
    if (HOLLOW) leg_cavity(x0 + 8, x1 - SLOT_DEPTH - 6);
  }
}
module leg_outer() {
  // tip: half of a cone with the same section as the leg, so every layer is a straight flank plus a half circle
  x0 = BOSS_FACE + L1; xe = x0 + L2; xf = xe - 18; hT = leg_h(xf); ci = trap_sec(xf, hT, LEG_T);
  difference() {
    union() {
      leg_loft(x0 + 0.3, xf);
      translate([xf, 0, 0]) rotate([0, 0, -90]) rotate_extrude(angle = 180) polygon([[0, 0], [BOSS_W / 2, 0], [TOP_W / 2, hT], [0, hT]]);
      tongue(x0, JOINT_H);
    }
    if (HOLLOW) {
      leg_cavity(x0 + 8, xf);
      translate([xf, 0, 0]) rotate([0, 0, -90]) rotate_extrude(angle = 180) polygon([[0, -1], [ci[0][1], -1], [ci[2][1], ci[2][2]], [0, ci[2][2]]]);
    }
  }
}

// ------------------------------------------------------------ screw and pad
module screw(threadLen = THREAD_LEN, withTip = true) {
  intersection() {
    difference() {
      cylinder(h = KNOB_H, r = KNOB_D / 2);
      for (k = [0:5]) rotate([0, 0, 60 * k]) translate([KNOB_D / 2 + 2.5, 0, -1]) cylinder(h = KNOB_H + 2, r = 7.5);
    }
    union() {
      cylinder(h = 2, r1 = KNOB_D / 2 - 2, r2 = KNOB_D / 2 + 1);
      translate([0, 0, 2]) cylinder(h = KNOB_H - 4, r = KNOB_D / 2 + 1);
      translate([0, 0, KNOB_H - 2]) cylinder(h = 2, r1 = KNOB_D / 2 + 1, r2 = KNOB_D / 2 - 2);
    }
  }
  translate([0, 0, KNOB_H - EPS]) cylinder(h = 4, r1 = TD / 2 + 2, r2 = TD / 2 - 1);
  intersection() {
    translate([0, 0, KNOB_H]) thread(threadLen, -T_GAP);
    union() {
      translate([0, 0, KNOB_H]) cylinder(h = threadLen - 2, r = TD);
      translate([0, 0, KNOB_H + threadLen - 2]) cylinder(h = 2 + EPS, r1 = TD / 2, r2 = TD / 2 - 2);
    }
  }
  if (withTip) {
    z = KNOB_H + threadLen;
    translate([0, 0, z - EPS]) cylinder(h = NECK_L + EPS, r = NECK_D / 2);
    translate([0, 0, z + NECK_L]) cylinder(h = HEAD_L, r1 = HEAD_D / 2, r2 = HEAD_D / 2 - 1);
  }
}
module pad() {
  D = 32; Tt = 10; cn = NECK_D / 2 + 0.3; ch = HEAD_D / 2 + 0.3;
  difference() {
    intersection() {
      union() { translate([0, 0, 1]) cylinder(h = Tt - 1, r = D / 2); cylinder(h = 1 + EPS, r1 = D / 2 - 1, r2 = D / 2); }
      union() { cylinder(h = Tt - 1.5, r = D / 2 + 1); translate([0, 0, Tt - 1.5]) cylinder(h = 1.5, r1 = D / 2, r2 = D / 2 - 1.5); }
    }
    translate([-ch, -ch, Tt - 1.6 - HEAD_L - 0.5]) cube([D + ch, 2 * ch, HEAD_L + 0.5]);
    translate([0, 0, Tt - 1.6 - HEAD_L - 0.5]) cylinder(h = HEAD_L + 0.5, r = ch);
    translate([-cn, -cn, Tt - 1.61]) cube([D + cn, 2 * cn, 2.61]);
    translate([0, 0, Tt - 1.61]) cylinder(h = 3, r = cn);
    for (k = [-8, 0, 8]) translate([-20, k - 0.8, -1]) cube([40, 1.6, 1.8]);
  }
}
module test_nut() {
  difference() {
    translate([-COLLAR_R, 0, 0]) cube([2 * COLLAR_R, 20, 2 * COLLAR_R]);
    translate([0, -2, COLLAR_R]) rotate([-90, 0, 0]) thread(24, T_GAP);
    translate([0, 20 + EPS, COLLAR_R]) rotate([90, 0, 0]) cylinder(h = 2, r1 = TD / 2 + 1.5, r2 = TD / 2 - 0.5);
  }
}

// ------------------------------------------------------------ output (parts laid flat, centered on the bed)
TEST_H = dove_top(BOSS_H) + 5;
module on_bed(cx) translate([-cx, 0, 0]) children();

if (part == "center") center_part();
else if (part == "leg_inner") on_bed(BOSS_FACE + L1 / 2) leg_inner();
else if (part == "leg_outer") on_bed(BOSS_FACE + L1 + L2 / 2) leg_outer();
else if (part == "screw") screw();
else if (part == "pad") pad();
else if (part == "screws_and_pads") {
  g = KNOB_D / 2 + 4;
  for (i = [0:1], j = [0:1]) translate([(i - 0.5) * 2 * g - 22, (j - 0.5) * 2 * g, 0]) screw();
  for (j = [0:3]) translate([g + 22, (j - 1.5) * 38, 0]) pad();
}
else if (part == "test_joint") {
  translate([-BOSS_FACE + 10, 0, 0]) intersection() { center_part(); translate([R_OUT - 6, -BOSS_W / 2 - 1, 0]) cube([BOSS_FACE + 1 - (R_OUT - 6), BOSS_W + 2, TEST_H]); }
  translate([-BOSS_FACE + 10, 60, 0]) intersection() { leg_inner(); translate([BOSS_FACE - 22, -30, 0]) cube([42, 60, TEST_H]); }
}
else if (part == "test_thread") {
  translate([-30, -10, 0]) test_nut();
  translate([30, 0, 0]) screw(24, false);
}
