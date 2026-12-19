"""Xmas Tree Stand Studio - referencni model v Pythonu (manifold3d). Vychozi velikost pro A1 mini.
Vsechny rozmery v mm. Spusteni: python3 model.py [lo]
"""
import sys, math, numpy as np
from manifold3d import Manifold, CrossSection

LO = len(sys.argv) > 1 and sys.argv[1] == "lo"   # nizsi rozliseni pro prohlizec
SEG = 48 if LO else 128          # segmenty kruznic
THR_N = 48 if LO else 96        # vzorku zavitu na otacku

# ---------------- hlavni parametry ----------------
R_IN, WALL, H = 50.0, 10.0, 150.0          # vnitrni polomer, stena, vyska valce
R_OUT = R_IN + WALL
FLOOR = 10.0                               # tloustka dna
R_BOT, CONE_H = 25.0, 50.0                 # zebra: u dna volny prumer 50, k stene dosednou 50 mm nade dnem
RIB_N, RIB_T = 8, 4.0                      # pocet a tloustka vystredovacich zeber
RIB_CORNER = 16.0                          # sirka zebra v koute dno/stena (rozsireni pro pevnost)
FIL_FLOOR, FIL_RIB = 10.0, 6.0             # zaobleni dno/stena a paty zeber (v koute)

# pero a drazka (svisla rybina se zuzenim nahoru)
BOSS_W, BOSS_FACE = 44.0, 82.0             # sirka kapsy, polomer celni steny kapsy
BOSS_H = 74.0
SLOT_DEPTH = 12.0                          # hloubka rybiny
HW_MOUTH, HW_BASE = 8.0, 13.0              # polovicni sirka rybiny u usti / u dna
TAPER = 1.0                                # zuzeni boku po vysce (mm na stranu)
CLR = 0.3                                  # vule pero/drazka na stranu (vodorovne)
RIB_INTERF = 0.12                          # presah drticich zebirek (mm, kolmo na bok)
CHAMF = 0.8                                # zkoseni vstupu proti sloni noze

# nohy
LEG_W = 30.0
TOP_W = 8.0                                # plosinka na vrcholu trojuhelnikoveho profilu
LEG_T = 5.0                                # stena dute nohy
LEG_HOLLOW = True                          # duta noha otevrena zespodu (False = plna)
WALL_J = 4.0                               # stena kolem rybiny v trojuhelnikovem profilu
L1, L2 = 90.0, 90.0                        # delka vnitrniho / vnejsiho dilu
H_ROOT, H_MID, H_TIP = 70.0, 52.0, 22.0    # vysky nohy
JOINT_H = 52.0                             # vyska spoje mezi dily

# zavit Tr-like 16 x 3.5, boky 45 deg (dobre tisknutelne), samosvorny
TD, TP, TH, TCREST = 16.0, 3.5, 1.25, 0.5
T_GAP = 0.25                               # radialni vule matice/sroub kazdy
SCREW_Z = 120.0
COLLAR_R = 17.0                            # polomer limce na konci
COLLAR_END = 75.0                          # polomer (od osy valce) celni plochy limce

def cyl(h, r, r2=None, center=False, seg=SEG):
    return Manifold.cylinder(h, r, r if r2 is None else r2, seg, center)

def box(x0, x1, y0, y1, z0, z1):
    return Manifold.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0])

def hull_pts(pts):
    return Manifold.hull_points(np.array(pts, dtype=float))

# ---------------- rybina ----------------
SLOPE = (HW_BASE - HW_MOUTH) / SLOT_DEPTH

def _prof(x_face, z, height, off, depth_off=0.0, ext=1.0):
    """body rybinoveho profilu ve vysce z (off = posun boku ven(+)/dovnitr(-))"""
    t = TAPER * max(0.0, z) / height
    x_out, x_base = x_face + ext, x_face - SLOT_DEPTH + depth_off
    pts = []
    for s in (1, -1):
        pts += [(x_out, s * (HW_MOUTH - ext * SLOPE - t + off), z),
                (x_base, s * (HW_MOUTH + (x_face - x_base) * SLOPE - t + off), z)]
    return pts

def trap_sec(x, h, inset, wb=None, wt=None):
    """body lichobezniku nohy zmenseneho o 'inset' kolmo na steny, ve svisle rovine x; z od -1"""
    wb = BOSS_W if wb is None else wb
    wt = TOP_W if wt is None else wt
    run = (wb - wt) / 2
    hw0 = wb / 2 - inset / math.sin(math.atan2(h, run))
    slope = run / h
    zt = h - inset
    hwt = hw0 - slope * zt
    if hwt < 0.4:
        zt = (hw0 - 0.4) / slope; hwt = 0.4
    return [(x, s_ * (hw0 + slope), -1.0) for s_ in (1, -1)] + [(x, s_ * hwt, zt) for s_ in (1, -1)]

def trap_in(xa, xb, h, inset, wb=None, wt=None, hb=None):
    return hull_pts(trap_sec(xa, h, inset, wb, wt) + trap_sec(xb, h if hb is None else hb, inset, wb, wt))

TAPER_S = TAPER / 70.0                     # zuzeni boku rybiny na mm vysky

HW_MOUTH2, HW_BASE2 = 5.0, 8.0              # mensi horni rybina (polovicni sirky)

def _dsec_yz(hw, zc, off, zb=-1.0, nz=4, na=37):
    pts = []
    for z in np.linspace(zb, zc, nz):
        w = hw - TAPER_S * max(z, 0.0) + off
        pts += [(float(z), w), (float(z), -w)]
    r = hw - TAPER_S * zc + off
    for th in np.linspace(0, math.pi, na):
        pts.append((zc + r * math.sin(th), r * math.cos(th)))
    return pts

def _fit_zc(h_prof, hw_base, zb, z0):
    """nejvyssi stred zaobleni laloku, aby zustal v profilu nohy se stenou WALL_J"""
    run = (BOSS_W - TOP_W) / 2
    slope_tr = run / h_prof
    hw_in0 = BOSS_W / 2 - WALL_J / math.sin(math.atan2(h_prof, run))
    def fits(zc):
        return all(abs(y) <= hw_in0 - slope_tr * max(z, 0.0) + 1e-6 and z <= h_prof - WALL_J
                   for z, y in _dsec_yz(hw_base, zc, 0.0, zb))
    zc = z0
    while fits(zc + 0.25): zc += 0.25
    return zc

def dove(h_prof):
    """(zc1, zc2): stredy zaobleni velke a male rybiny; zc2 = None kdyz se mala nevejde"""
    zc1 = _fit_zc(h_prof, HW_BASE, -1.0, 6.0)
    zc2 = _fit_zc(h_prof, HW_BASE2, zc1, zc1)
    return zc1, (zc2 if zc2 >= zc1 + 4 else None)

def dove_zc(h_prof):
    return dove(h_prof)[0]

def dove_top(h_prof):
    zc1, zc2 = dove(h_prof)
    return zc2 + HW_BASE2 if zc2 else zc1 + HW_BASE

def _dsec(x, hw, zc, off, zb=-1.0):
    return [(x, y, z) for z, y in _dsec_yz(hw, zc, off, zb)]

def _lobe(x_face, hw_m, hw_b, zc, off, zb, depth_off=0.0):
    sl = (hw_b - hw_m) / SLOT_DEPTH
    xb = x_face - SLOT_DEPTH + depth_off
    return hull_pts(_dsec(x_face + 1.0, hw_m - sl, zc, off, zb) + _dsec(xb, hw_m + (x_face - xb) * sl, zc, off, zb))

def _slot(x_face, h_prof):
    """drazka: velka rybina se zaoblenym koncem, z jejiho oblouku vybiha mensi rybina"""
    zc1, zc2 = dove(h_prof)
    m = _lobe(x_face, HW_MOUTH, HW_BASE, zc1, 0.0, -1.0)
    if zc2: m = m + _lobe(x_face, HW_MOUTH2, HW_BASE2, zc2, 0.0, zc1)
    ch = hull_pts(_prof(x_face, -1.0, 70.0, CHAMF + 1.0, -(CHAMF + 1.0)) + _prof(x_face, CHAMF, 70.0, 0))
    return m + ch

def tongue(x_face, h_prof):
    """pero: o CLR mensi nez drazka (boky i zaobleni), drtici zebirka, zkosena spodni hrana"""
    zc1, zc2 = dove(h_prof)
    d = 0.3 + CLR
    m = _lobe(x_face, HW_MOUTH, HW_BASE, zc1, -CLR, CHAMF, d)
    if zc2: m = m + _lobe(x_face, HW_MOUTH2, HW_BASE2, zc2, -CLR, zc1, d)
    m = m + hull_pts(_prof(x_face, 0.0, 70.0, -CLR - CHAMF, d + CHAMF) + _prof(x_face, CHAMF + 0.01, 70.0, -CLR, d))
    L = math.hypot(SLOT_DEPTH - d, (SLOT_DEPTH - d) * SLOPE)
    u = np.array([-(SLOT_DEPTH - d), (SLOT_DEPTH - d) * SLOPE]) / L
    n = np.array([(SLOT_DEPTH - d) * SLOPE, (SLOT_DEPTH - d)]) / L
    rib_h = CLR * (SLOT_DEPTH - d) / L + RIB_INTERF
    for s in (1, -1):
        for f in (0.3, 0.72):
            pts = []
            for z in (6.0, max(7.0, zc1 - 1.0)):
                M_ = np.array([x_face, HW_MOUTH - TAPER_S * z - CLR])
                P = M_ + f * L * u
                for q in (P + 0.45 * u - 0.1 * n, P - 0.45 * u - 0.1 * n, P + rib_h * n):
                    pts.append((q[0], s * q[1], z))
            m = m + hull_pts(pts)
    return m

# ---------------- zavit ----------------
def thread_profile(u):
    """radius pro fazi u v [0, TP)  (koren, bok, hrbet, bok)"""
    r_maj, r_min = TD / 2, TD / 2 - TH
    root = TCREST
    flank = (TP - 2 * TCREST) / 2
    u = u % TP
    if u < root: return r_min
    if u < root + flank: return r_min + (u - root) / flank * TH
    if u < root + flank + TCREST: return r_maj
    return r_maj - (u - root - flank - TCREST) / flank * TH

def thread_solid(length, grow):
    n = THR_N
    pts = []
    for k in range(n):
        th = 2 * math.pi * k / n
        r = thread_profile(TP * k / n) + grow
        pts.append((r * math.cos(th), r * math.sin(th)))
    cs = CrossSection([pts])
    turns = length / TP
    return Manifold.extrude(cs, length, int(turns * n / 2) + 1, 360.0 * turns)

# ---------------- stredovy valec ----------------
def center_part():
    body = cyl(H, R_OUT)
    # sraz horni vnejsi hrany
    body = body ^ (cyl(H - 2, R_OUT + 1) + cyl(2.01, R_OUT, R_OUT - 2).translate([0, 0, H - 2.01]))
    parts = [body]
    for a in range(4):
        parts.append(boss_cyl().rotate([0, 0, 90 * a]))
    for a in range(4):
        parts.append(collar().rotate([0, 0, 45 + 90 * a]))
    m = union_all(parts)
    # orez nad hornim okrajem
    m = m ^ box(-200, 200, -200, 200, -1, H)
    # dutina: kuzel od dna + valec
    m = m - cyl(H, R_IN).translate([0, 0, FLOOR])
    m = m + centering_ribs()
    # sraz horniho vnitrniho okraje
    m = m - cyl(4.01, R_IN, R_IN + 3).translate([0, 0, H - 4])
    # drazky v kapsach
    for a in range(4):
        m = m - _slot(BOSS_FACE, BOSS_H).rotate([0, 0, 90 * a])
    # zavitove otvory
    for a in range(4):
        hole = thread_solid(COLLAR_END - R_IN + 6, T_GAP)          # podel z
        hole = hole.rotate([0, 90, 0]).translate([R_IN - 3, 0, SCREW_Z])
        # zahloubeni na vstupu
        cs = cyl(2.0, TD / 2 - 0.5, TD / 2 + 1.5).rotate([0, 90, 0]).translate([COLLAR_END - 2.0 + 0.01, 0, SCREW_Z])
        m = m - (hole + cs).rotate([0, 0, 45 + 90 * a])
    return m

def _rib_rot():
    return [360.0 / RIB_N * k for k in range(RIB_N)]

def _rib_one():
    pts = []
    for y in (-RIB_T / 2, RIB_T / 2):              # tenka hrana: spicka na dne a horni konec na stene
        pts += [(R_BOT, y, FLOOR - 0.5), (R_IN + 1, y, FLOOR + CONE_H)]
    for y in (-RIB_CORNER / 2, RIB_CORNER / 2):    # siroky koren v koute dno/stena
        pts += [(R_IN + 1, y, FLOOR - 0.5)]
    return hull_pts(pts)

def fillet_profile(r, n=16, e=0.6):
    """2D konkavni zaobleni v rohu os: nohy podel +x a +y, oblouk se stredem (r, r)"""
    pts = [(-e, -e), (r, -e)]
    for i in range(n + 1):
        th = math.radians(270 - 90 * i / n)
        pts.append((r + r * math.cos(th), r + r * math.sin(th)))
    pts += [(-e, r)]
    return CrossSection([pts])

def fillet_strip(p_full, p_end, leg_a, leg_b, r, end_scale=0.06):
    """zaobleni podel primky z p_full (polomer r) do p_end (polomer ~0);
    leg_a, leg_b = smery obou ploch kolmo na hranu (od hrany ven)"""
    p_full, p_end = np.asarray(p_full, float), np.asarray(p_end, float)
    ed = p_end - p_full; L = float(np.linalg.norm(ed)); ed /= L
    def perp(v):
        v = np.asarray(v, float); v = v - ed * (v @ ed); return v / np.linalg.norm(v)
    A, Bv = perp(leg_a), perp(leg_b)
    m = Manifold.extrude(fillet_profile(r), L, 1, 0.0, (end_scale, end_scale))
    if np.linalg.det(np.c_[A, Bv, ed]) < 0:          # zachovat orientaci (bez zrcadleni)
        A, Bv = Bv, A
        m = m.mirror([1, -1, 0])
    M3 = np.c_[A, Bv, ed, p_full]
    return m.transform(M3.tolist())

def _plane_cyl_point(P, nrm, z, R, near):
    """bod roviny (P, nrm) ve vysce z na valci polomeru R; hleda se jen do 40 stupnu od bodu near"""
    ph0 = math.atan2(near[1], near[0])
    f = lambda ph: (np.array([R * math.cos(ph), R * math.sin(ph), z]) - P) @ nrm
    lo, hi = ph0 - math.radians(40), ph0 + math.radians(40)
    if f(lo) * f(hi) > 0:
        raise ValueError("rovina zebra neprotina stenu u zebra")
    for _ in range(60):
        mid = (lo + hi) / 2
        if f(lo) * f(mid) <= 0: hi = mid
        else: lo = mid
    ph = (lo + hi) / 2
    return np.array([R * math.cos(ph), R * math.sin(ph), z])

def rib_fillets():
    """zaobleni paty jednoho zebra (obe strany, dno i stena), pred natocenim"""
    out = []
    for s_ in (1, -1):
        A = np.array([R_BOT, s_ * RIB_T / 2, FLOOR])               # spicka na dne
        B = np.array([R_IN + 1, s_ * RIB_CORNER / 2, FLOOR])       # koren (uvnitr steny)
        C = np.array([R_IN + 1, s_ * RIB_T / 2, FLOOR + CONE_H])   # horni konec (uvnitr steny)
        nrm = np.cross(B - A, C - A); nrm /= np.linalg.norm(nrm)
        if nrm[1] * s_ < 0: nrm = -nrm                             # normala ven ze zebra
        # hrana zebro/dno: od steny ke spicce
        W0 = _plane_cyl_point(A, nrm, FLOOR, R_IN, B)
        up_face = np.array([0.0, 0.0, 1.0]) - nrm * nrm[2]                  # "nahoru" po ploche zebra
        out.append(fillet_strip(W0, A, [nrm[0], nrm[1], 0.0], up_face, FIL_RIB))
        # hrana zebro/stena: od dna nahoru
        W1 = _plane_cyl_point(A, nrm, FLOOR + CONE_H - 1.0, R_IN, C)
        mid = (W0 + W1) / 2
        tang = np.array([-mid[1], mid[0], 0.0]); tang /= np.linalg.norm(tang)
        if tang @ nrm < 0: tang = -tang
        inward = np.array([-mid[0], -mid[1], 0.0])
        inward = inward - nrm * (inward @ nrm)                              # "dovnitr" po ploche zebra
        out.append(fillet_strip(W0, W1, tang, inward, FIL_RIB))
    return union_all(out)

def floor_fillet():
    rf = FIL_FLOOR
    pts = [(R_IN - rf, FLOOR - 0.5), (R_IN + 1, FLOOR - 0.5), (R_IN + 1, FLOOR + rf), (R_IN, FLOOR + rf)]
    for i in range(1, 24):
        th = math.radians(-90 * i / 24)
        pts.append((R_IN - rf + rf * math.cos(th), FLOOR + rf + rf * math.sin(th)))
    pts.append((R_IN - rf, FLOOR))
    return Manifold.revolve(CrossSection([pts]), SEG)

def centering_ribs():
    """svisla zebra tvorici trychtyr (vnitrni hrana kopiruje kuzel), se zaoblenou patou;
    k tomu zaobleni koutu dno/stena po obvodu"""
    one = _rib_one() + rib_fillets()
    return union_all([one.rotate([0, 0, r]) for r in _rib_rot()]) + floor_fillet()

def collar():
    # elipticka zakladna ve stene -> kruhovy limec: plynuly prechod
    base = []
    for k in range(64):
        t = 2 * math.pi * k / 64
        base.append((R_OUT - 4, 27 * math.cos(t), SCREW_Z + 36 * math.sin(t)))
    tip = []
    for k in range(64):
        t = 2 * math.pi * k / 64
        tip.append((COLLAR_END, COLLAR_R * math.cos(t), SCREW_Z + COLLAR_R * math.sin(t)))
    return hull_pts(base + tip)

def union_all(ms):
    out = ms[0]
    for x in ms[1:]:
        out = out + x
    return out

# ---------------- nohy ----------------
def sec(x, w, h, ch=2.0):
    pts = []
    for s in (1, -1):
        pts += [(x, s * w / 2, 0), (x, s * w / 2, h - ch), (x, s * (w / 2 - ch), h)]
    return pts

def leg_h(x):
    """horni linie obou dilu nohy: plynuly pokles od cela kapsy ke spicce"""
    xs = [BOSS_FACE, BOSS_FACE + L1, BOSS_FACE + L1 + L2 - 18]
    return float(np.interp(x, xs, [BOSS_H, JOINT_H, H_TIP]))

def smooth(t):
    t = min(1.0, max(0.0, t)); return t * t * (3 - 2 * t)

def loft(secs):
    return union_all([hull_pts(p + q) for p, q in zip(secs, secs[1:])])

FLARE = 30.0                                # delka plynuleho zuzeni z 44 na 30 mm

FIL_SIDE, FIL_TOP = 8.0, 10.0               # zaobleni kapsy do valce (svisle hrany / horni hrana)

def boss_cyl():
    """kapsa na valci: lichobeznikovy prurez shodny s nohou; boky i vrch
    prechazi do valce tecnym zaoblenim"""
    r1, r2 = FIL_SIDE, FIL_TOP
    k = (BOSS_H - JOINT_H) / L1
    run = (BOSS_W - TOP_W) / 2
    def side_y(x, hw):                          # polovicni sirka s tecnym zaoblenim do valce
        cy, Rc = hw + r1, R_OUT + r1
        xc = math.sqrt(Rc ** 2 - cy ** 2)
        dx = min(r1, max(0.0, xc - x))
        return cy - math.sqrt(max(0.0, r1 ** 2 - dx ** 2))
    def fil_top(x, y):
        sd = math.hypot(x, y) - R_OUT
        if sd >= r2: return 0.0
        sd = max(0.0, sd)
        return r2 - math.sqrt(max(0.0, r2 ** 2 - (r2 - sd) ** 2))
    def section(x):
        h = BOSS_H + (BOSS_FACE - x) * k
        pts = []
        for i in range(13):
            u = i / 12
            hw, z = BOSS_W / 2 - u * run, u * h
            y = side_y(x, hw)
            if i == 12: z += fil_top(x, y)
            for s_ in (1, -1): pts.append((x, s_ * y, z))
        for y in np.linspace(-TOP_W / 2 * 0.9, TOP_W / 2 * 0.9, 7):
            pts.append((x, float(y), h + fil_top(x, abs(float(y)))))
        return pts
    cy, Rc = BOSS_W / 2 + r1, R_OUT + r1
    xt = math.sqrt(Rc ** 2 - cy ** 2) * R_OUT / Rc
    xe = R_OUT + r2 + 0.5                      # husteji u valce, kde je zaobleni nejostrejsi
    xs = sorted(set([xt - 0.5] + [float(xt + (xe - xt) * (1 - math.cos(math.pi * i / 72))) for i in range(37)] + [BOSS_FACE]))
    return loft([section(float(x)) for x in xs])

def flare_in(x0):
    """sekce od cela (sirka kapsy) do plne sirky nohy"""
    return [sec(x0 + FLARE * i / 6, LEG_W + (BOSS_W - LEG_W) * (1 - smooth(i / 6)), leg_h(x0 + FLARE * i / 6))
            for i in range(7)]

def tsec(x, h, wb=BOSS_W, wt=TOP_W):
    return [(x, s_ * wb / 2, 0.0) for s_ in (1, -1)] + [(x, s_ * wt / 2, h) for s_ in (1, -1)]

def leg_cavity(xa, xb):
    """dutina otevrena zespodu, stena LEG_T, kopiruje klesajici vysku nohy"""
    n = max(2, int(math.ceil((xb - xa) / 3.5)))
    xs = [xa + (xb - xa) * i / n for i in range(n + 1)]
    return loft([trap_sec(x, leg_h(x), LEG_T) for x in xs])

def leg_loft(xa, xb):
    """telo nohy: husty loft presnych lichobezniku (boky bez zlomu)"""
    n = max(2, int(math.ceil((xb - xa) / 3.5)))
    return loft([tsec(xa + (xb - xa) * i / n, leg_h(xa + (xb - xa) * i / n)) for i in range(n + 1)])

def leg_inner():
    x0 = BOSS_FACE + 0.3
    x1 = BOSS_FACE + L1                     # celni plocha koncove drazky
    body = leg_loft(x0, x1)
    m = body + tongue(BOSS_FACE, BOSS_H)
    m = m - _slot(x1, JOINT_H)
    return m - leg_cavity(x0 + 8, x1 - SLOT_DEPTH - 6) if LEG_HOLLOW else m

def leg_outer():
    x0 = BOSS_FACE + L1
    x_end = x0 + L2
    xf = x_end - 18
    xs = xf - 22
    body = leg_loft(x0 + 0.3, xs)
    rc = TOP_W / 2 + 2
    foot = Manifold.hull(cyl(6, 24).translate([xf, 0, 0]) + cyl(H_TIP, rc).translate([xf, 0, 0])
                         + hull_pts(tsec(xs, leg_h(xs)) + tsec(xs + 0.1, leg_h(xs + 0.1))))
    m = body + foot + tongue(x0, JOINT_H)
    if not LEG_HOLLOW:
        return m
    # dutina pres celou nohu vcetne patky, otevrena zespodu
    cav = leg_cavity(x0 + 8, xs)
    foot_in = Manifold.hull(cyl(2.0, 24 - LEG_T).translate([xf, 0, -1]) + cyl(H_TIP - LEG_T + 1, max(1.0, rc - LEG_T + 2)).translate([xf - 2, 0, -1])
                            + trap_in(xs - 0.1, xs, leg_h(xs), LEG_T))
    return m - (cav + foot_in)

# ---------------- sroub a patka ----------------
THREAD_LEN = 48.0
NECK_D, NECK_L, HEAD_D, HEAD_L = 8.0, 3.6, 12.0, 3.0
KNOB_D, KNOB_H = 46.0, 14.0

def screw():
    # tiskne se hlavou dolu, osa z
    knob = cyl(KNOB_H, KNOB_D / 2)
    for k in range(6):
        t = 2 * math.pi * k / 6
        knob = knob - cyl(KNOB_H + 2, 7.5).translate([KNOB_D / 2 + 2.5, 0, -1]).rotate([0, 0, math.degrees(t)])
    # sraz hran hlavy
    knob = knob ^ (cyl(2, KNOB_D / 2 - 2, KNOB_D / 2 + 1) + cyl(KNOB_H - 4, KNOB_D / 2 + 1).translate([0, 0, 2])
                   + cyl(2, KNOB_D / 2 + 1, KNOB_D / 2 - 2).translate([0, 0, KNOB_H - 2]))
    neck = cyl(4, TD / 2 + 2, TD / 2 - 1).translate([0, 0, KNOB_H - 0.01])
    th = thread_solid(THREAD_LEN, -T_GAP).translate([0, 0, KNOB_H])
    # nabeh zavitu na spicce
    th = th ^ (cyl(THREAD_LEN - 2, TD).translate([0, 0, KNOB_H])
               + cyl(2.01, TD / 2, TD / 2 - 2.0).translate([0, 0, KNOB_H + THREAD_LEN - 2]))
    z = KNOB_H + THREAD_LEN
    tip = cyl(NECK_L + 0.01, NECK_D / 2).translate([0, 0, z - 0.01]) + \
          cyl(HEAD_L, HEAD_D / 2, HEAD_D / 2 - 1).translate([0, 0, z + NECK_L])
    return knob + neck + th + tip

PAD_D, PAD_T = 32.0, 10.0
def pad():
    # patka nasunuta z boku (T-drazka), tiskne se licem dolu
    p = cyl(PAD_T - 1, PAD_D / 2).translate([0, 0, 1]) + cyl(1.01, PAD_D / 2 - 1, PAD_D / 2)
    p = p ^ (cyl(PAD_T - 1.5, PAD_D / 2 + 1) + cyl(1.5, PAD_D / 2, PAD_D / 2 - 1.5).translate([0, 0, PAD_T - 1.5]))
    c_neck = NECK_D / 2 + 0.3
    c_head = HEAD_D / 2 + 0.3
    slot_head = box(-c_head, PAD_D, -c_head, c_head, PAD_T - 1.6 - HEAD_L - 0.5, PAD_T - 1.6) + \
        cyl(HEAD_L + 0.5, c_head).translate([0, 0, PAD_T - 1.6 - HEAD_L - 0.5])
    slot_neck = box(-c_neck, PAD_D, -c_neck, c_neck, PAD_T - 1.61, PAD_T + 1) + \
        cyl(3, c_neck).translate([0, 0, PAD_T - 1.61])
    p = p - slot_head - slot_neck
    # zebrovani licni plochy (jemne drazky)
    for k in (-8, 0, 8):
        p = p - box(-20, 20, k - 0.8, k + 0.8, -1, 0.8)
    return p

PARTS = {
    "stred_valec": center_part,
    "noha_vnitrni": leg_inner,
    "noha_vnejsi": leg_outer,
    "sroub": screw,
    "patka": pad,
}

if __name__ == "__main__":
    import trimesh, json, os
    out = sys.argv[2] if len(sys.argv) > 2 else "out"
    os.makedirs(out, exist_ok=True)
    info = {}
    for name, fn in PARTS.items():
        m = fn()
        mesh = m.to_mesh()
        v = np.asarray(mesh.vert_properties)[:, :3]
        f = np.asarray(mesh.tri_verts)
        tm = trimesh.Trimesh(v, f, process=False)
        bb = m.bounding_box()
        info[name] = dict(vol_cm3=round(m.volume() / 1000, 1), tris=len(f), status=str(m.status()),
                          bbox=[round(bb[3] - bb[0], 1), round(bb[4] - bb[1], 1), round(bb[5] - bb[2], 1)],
                          genus=m.genus())
        np.save(f"{out}/{name}_v.npy", v.astype(np.float32))
        np.save(f"{out}/{name}_f.npy", f.astype(np.uint32))
        if not LO:
            tm.export(f"{out}/{name}.stl")
    print(json.dumps(info, indent=1))

# ---------------- zkusebni kusy (rychly test vuli) ----------------
def test_h():
    return dove_top(BOSS_H) + 5

def test_kapsa():
    return center_part() ^ box(54, BOSS_FACE + 1, -BOSS_W / 2 - 1, BOSS_W / 2 + 1, 0, test_h())

def test_pero():
    return leg_inner() ^ box(60, BOSS_FACE + 20, -30, 30, 0, test_h())

def test_matice():
    b = box(-17, 17, 0, 20, 0, 34)
    hole = thread_solid(24, T_GAP).rotate([-90, 0, 0]).translate([0, -2, 17])
    cs = cyl(2.0, TD / 2 + 1.5, TD / 2 - 0.5).rotate([90, 0, 0]).translate([0, 1.99, 17])
    return b - hole - cs

def test_sroub():
    return screw() ^ cyl(KNOB_H + 24, 40).translate([0, 0, -1])

TESTS = {"test_kapsa": test_kapsa, "test_pero": test_pero, "test_matice": test_matice, "test_sroub": test_sroub}
