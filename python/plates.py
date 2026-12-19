import math, numpy as np, trimesh, json, model as M
from manifold3d import Manifold
P = {k: f() for k, f in {**M.PARTS, **M.TESTS}.items()}
def on_bed(m):  # posun na z=0
    bb = m.bounding_box(); return m.translate([0, 0, -bb[2]])
def place(m, rot, x, y):
    m = on_bed(m.rotate([0, 0, rot])); bb = m.bounding_box()
    return m.translate([x - (bb[0] + bb[3]) / 2, y - (bb[1] + bb[4]) / 2, 0])
plates = {
 "deska0_zkusebni_kusy": [("test_kapsa", 0, 50, 50), ("test_pero", 0, 130, 50), ("test_matice", 0, 50, 130), ("test_sroub", 0, 125, 130)],
 "deska1_stred": [("stred_valec", 0, 90, 90)],
 "deska2_nohy_vnitrni_3x": [("noha_vnitrni", 90, 90 + (i - 1) * 56, 90) for i in range(3)],
 "deska3_nohy_vnejsi_3x": [("noha_vnejsi", 90 if i % 2 == 0 else -90, 90 + (i - 1) * 58, 90) for i in range(3)],
 "deska4_nohy_1plus1_patky": [("noha_vnitrni", 90, 34, 90), ("noha_vnejsi", -90, 92, 90)] +
                             [("patka", 0, 152, 90 + (i - 1.5) * 40) for i in range(4)],
 "deska5_srouby": [("sroub", 0, 90 + dx, 90 + dy) for dx in (-30, 30) for dy in (-30, 30)],
}
rep = {}
for name, items in plates.items():
    ms = [(p, place(P[p], r, x, y)) for p, r, x, y in items]
    # kontrola: uvnitr 0..180 a bez kolizi
    allbb = np.array([m.bounding_box() for _, m in ms])
    lo, hi = allbb[:, :3].min(0), allbb[:, 3:].max(0)
    gaps = [ms[i][1].min_gap(ms[j][1], 5.0) for i in range(len(ms)) for j in range(i + 1, len(ms))]
    sc = trimesh.Scene()
    for i, (p, m) in enumerate(ms):
        me = m.to_mesh()
        sc.add_geometry(trimesh.Trimesh(np.asarray(me.vert_properties)[:, :3], np.asarray(me.tri_verts), process=False),
                        node_name=f"{p}_{i+1}", geom_name=f"{p}_{i+1}")
    sc.export(f"out/{name}.3mf")
    rep[name] = dict(min=lo.round(1).tolist(), max=hi.round(1).tolist(), min_gap=round(min(gaps), 1) if gaps else None)
print(json.dumps(rep, indent=1))
# stl jednotlivych dilu
for k, m in P.items():
    me = m.to_mesh()
    trimesh.Trimesh(np.asarray(me.vert_properties)[:, :3], np.asarray(me.tri_verts), process=False).export(f"out/{k}.stl")
# odhady
rho = 1.27
for k, m in P.items():
    A, V = m.surface_area(), m.volume()
    shell = min(V, A * 1.6)
    inf = {"sroub": 1.0, "patka": 1.0}.get(k, 0.15 if k == "stred_valec" else 0.6)
    print(k, "odhad g:", round(rho * (shell + (V - shell) * inf) / 1000))
cav = M.cyl(105 - M.FLOOR, M.R_IN).translate([0, 0, M.FLOOR]) - M.centering_ribs()
print("voda do vysky 105 mm:", round(cav.volume() / 1e6, 2), "l")
