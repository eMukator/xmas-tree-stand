// Xmas Tree Stand Studio – rozhrani konfiguratoru (3D nahled, kontroly, stahovani).
import * as THREE from "../lib/three/three.module.js";
import { OrbitControls } from "../lib/three/addons/controls/OrbitControls.js";
import Module from "../lib/manifold/manifold.js";
import { makeBuilder, DEFAULTS, stl, zipDeflate } from "./stojan.js";
import { packPlates, plateModelXml, threeMfEntries } from "./plates.js";
import { STRINGS } from "./i18n.js";
import { CONFIG } from "./config.js";

const $ = (i) => document.getElementById(i);
const store = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* bez ulozeni */ } },
};

// ---------- jazyk
let LANG = store.get("xts-lang", (navigator.language || "en").toLowerCase().startsWith("cs") || (navigator.language || "").toLowerCase().startsWith("sk") ? "cs" : "en");
const t = (k, p = {}) => String(STRINGS[LANG][k] ?? STRINGS.en[k] ?? k).replace(/\{(\w+)\}/g, (_, n) => p[n] ?? "");
const num = (v, d = 0) => (+v).toFixed(d).replace(".", LANG === "cs" ? "," : ".");

// ---------- parametry
const KEYS = Object.keys(DEFAULTS).filter((k) => k !== "hollow");
const FMT = { clr: 2, rib: 2, tGap: 2, tp: 1, wall: 1, floor: 1, legT: 1 };
const UNIT = (k, v) => k === "ribN" ? v + "×" : k === "span" ? num(v / 10, 1) + " cm" : num(v, FMT[k] ?? 0) + " mm";
// v2: "rib" je nove vyska zebirka nad povrchem pera (drive presah vuci drazce) -> starou hodnotu zahodit
const SAVED = store.get("xts-params", {});
if (!(SAVED.v >= 2)) delete SAVED.rib;
let P = { ...DEFAULTS, ...SAVED, v: 2 };
const save = () => store.set("xts-params", P);

// ---------- tiskarny: tiskovy prostor S x H x V (mm), podle vyrobcu
const PRINTERS = [
  ["a1mini", "Bambu Lab A1 mini", 180, 180, 180], ["a1", "Bambu Lab A1", 256, 256, 256],
  ["p1", "Bambu Lab P1S / P1P / X1C", 256, 256, 256], ["h2d", "Bambu Lab H2D (single nozzle)", 325, 320, 325],
  ["h2s", "Bambu Lab H2S", 340, 320, 340], ["mini", "Prusa MINI+", 180, 180, 180],
  ["mk4", "Prusa MK4S", 250, 210, 220], ["core1", "Prusa CORE One", 250, 220, 270], ["xl", "Prusa XL", 360, 360, 360],
  ["e3se", "Creality Ender-3 V3 SE", 220, 220, 250], ["e3ke", "Creality Ender-3 V3 KE", 220, 220, 240],
  ["k1", "Creality K1 / K1C", 220, 220, 250], ["k1max", "Creality K1 Max", 300, 300, 300],
  ["k2", "Creality K2", 260, 260, 260], ["k2pro", "Creality K2 Pro", 300, 300, 300], ["k2plus", "Creality K2 Plus", 350, 350, 350],
  ["kobra3", "Anycubic Kobra 3", 250, 250, 260], ["custom", "", 0, 0, 0],
];
const MARGIN = 4;  // 2 mm od kazdeho okraje podlozky
let BED = { id: "a1mini", W: 180, D: 180, H: 180, ...store.get("xts-printer", {}) };
const saveBed = () => store.set("xts-printer", BED);

function fillPrinters() {
  const sel = $("printer"); sel.textContent = "";
  for (const [id, name, w, d, h] of PRINTERS) {
    const o = document.createElement("option"); o.value = id;
    o.textContent = id === "custom" ? t("customBed") : `${name} (${w}×${d}×${h})`; sel.append(o);
  }
  sel.value = BED.id;
}
function syncBedUI() {
  $("printer").value = BED.id; $("customBed").classList.toggle("on", BED.id === "custom");
  $("bedW").value = BED.W; $("bedD").value = BED.D; $("bedH").value = BED.H;
}
function clampTo(k, max) {
  const el = $(k), absMax = +el.dataset.abs || +el.max; el.dataset.abs = absMax;
  const m = Math.max(+el.min, Math.min(absMax, max));
  el.max = m;
  if (P[k] > m) P[k] = m;
  el.value = P[k];
  $("o-" + k).textContent = UNIT(k, P[k]);
  $("o-" + k).classList.toggle("lim", P[k] >= m && m < absMax);
}
function applyLimits() {
  const short = Math.min(BED.W, BED.D) - MARGIN, long = Math.max(BED.W, BED.D) - MARGIN, top = BED.H - 2;
  clampTo("dIn", Math.floor(short - 2 * P.wall - 44));
  clampTo("height", Math.min(260, Math.floor(top)));
  const face = P.dIn / 2 + P.wall + 22;
  clampTo("span", Math.floor(2 * (face + 2 * (long - 18)) / 5) * 5);
  $("bedInfo").textContent = t("bedInfo", { dIn: $("dIn").max, h: $("height").max, span: num(+$("span").max / 10, 1) + " cm" });
}
function syncFields() {
  if (P.legT > 10) { P.legT = 10; P.hollow = 0; }
  for (const k of KEYS) { $(k).value = P[k]; $("o-" + k).textContent = UNIT(k, P[k]); }
  $("hollow").checked = !!P.hollow; $("legTrow").classList.toggle("off", !P.hollow);
  syncBedUI(); applyLimits();
}

// ---------- preklad stranky
function applyLang() {
  document.documentElement.lang = LANG;
  document.title = t("pageTitle");
  for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll("[data-i18n-aria]")) el.setAttribute("aria-label", t(el.dataset.i18nAria));
  for (const b of document.querySelectorAll(".lang button")) b.classList.toggle("on", b.dataset.lang === LANG);
  fillPrinters(); syncFields();
  if (lastBuild) checks(lastBuild.b, lastBuild.meshes);
  if (INFO) updateView();
  buildPartButtons();
  status(statusKey);
}
for (const b of document.querySelectorAll(".lang button")) b.addEventListener("click", () => { LANG = b.dataset.lang; store.set("xts-lang", LANG); applyLang(); });

let statusKey = "loading", statusParam = {};
const status = (k, p = {}) => { statusKey = k; statusParam = p; $("status").textContent = t(k, statusParam); };

// odkazy v paticce
if (CONFIG.makerworldUrl) { $("lnkMW").href = CONFIG.makerworldUrl; $("lnkMW").hidden = false; }
if (CONFIG.sourceUrl) { $("lnkSrc").href = CONFIG.sourceUrl; $("lnkSrc").hidden = false; }

// ---------- 3D scena
const canvas = $("c");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.localClippingEnabled = true;
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0xf4f1ea);
const camera = new THREE.PerspectiveCamera(35, 1, 5, 6000); camera.up.set(0, 0, 1);
camera.position.set(560, -660, 440);
const controls = new OrbitControls(camera, canvas); controls.target.set(0, 0, 60); controls.enableDamping = true;
scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b2a3, 1.2));
const sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.set(300, -400, 700); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -450, right: 450, top: 450, bottom: -450, near: 10, far: 2000 });
scene.add(sun);
const fill = new THREE.DirectionalLight(0xffffff, 0.6); fill.position.set(-500, 300, 200); scene.add(fill);
const ground = new THREE.Mesh(new THREE.CircleGeometry(1000, 64), new THREE.ShadowMaterial({ opacity: 0.18 }));
ground.receiveShadow = true; ground.position.z = -0.2; scene.add(ground);
const clip = new THREE.Plane(new THREE.Vector3(-Math.SQRT1_2, Math.SQRT1_2, 0), 0);
const COL = { center: 0xc0392b, legInner: 0x2e6b4a, legOuter: 0x4f9a6e, screw: 0xd4a537, pad: 0x8a8f88 };
const mats = {}; for (const k in COL) mats[k] = new THREE.MeshStandardMaterial({ color: COL[k], roughness: 0.55, side: THREE.DoubleSide });
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x7a5534, roughness: 0.9, transparent: true, opacity: 0.55 });
const trunk = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 420, 48), trunkMat); trunk.rotation.x = Math.PI / 2; scene.add(trunk);
let items = [], geos = {}, INFO = null, lastBuild = null;

function toGeo(m) {
  let g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(m.pos, 3));
  g.setIndex(new THREE.BufferAttribute(m.idx, 1));
  g = g.toNonIndexed(); g.computeVertexNormals(); return g;
}
const M4 = () => new THREE.Matrix4();
const rz = (d) => M4().makeRotationZ(d * Math.PI / 180);
const tr = (x, y, z) => M4().makeTranslation(x, y, z);
const ROT_Y_M90 = M4().set(0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1);
const ROT_X_180 = M4().makeRotationX(Math.PI);

function placeAll() {
  for (const it of items) scene.remove(it.mesh);
  items = [];
  const I = INFO, add = (part, base, dir, radial) => {
    const mesh = new THREE.Mesh(geos[part], mats[part]); mesh.castShadow = mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
    items.push({ mesh, base, dir: new THREE.Vector3(...dir), radial, part }); scene.add(mesh);
  };
  add("center", M4(), [0, 0, 0], null);
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, b = a + Math.PI / 4, rad = new THREE.Vector3(Math.cos(b), Math.sin(b), 0);
    add("legInner", rz(90 * k), [0, 0, -1], null);
    add("legOuter", rz(90 * k), [Math.cos(a) * 0.6, Math.sin(a) * 0.6, -1.4], null);
    const S = rz(45 + 90 * k).multiply(tr(I.COLLAR_END + I.KNOB_H, 0, I.SCREW_Z)).multiply(ROT_Y_M90);
    add("screw", S, [Math.cos(b), Math.sin(b), 0], rad);
    const zf = I.KNOB_H + I.THREAD_LEN + I.NECK_L + 8.4;
    add("pad", S.clone().multiply(tr(0, 0, zf)).multiply(ROT_X_180).multiply(rz(90)), [-Math.cos(b) * .5, -Math.sin(b) * .5, 0], rad);
  }
  updateView();
}
function updateView() {
  if (!INFO) return;
  const e = +$("explode").value, g = +$("gap").value;
  for (const it of items) {
    const off = it.dir.clone().multiplyScalar(e * 140);
    if (it.radial) off.addScaledVector(it.radial, g);
    it.mesh.matrix.copy(tr(off.x, off.y, off.z).multiply(it.base));
  }
  const d = 2 * (INFO.padR0 + g); $("trunkO").textContent = Math.round(d) + " mm";
  const r = d / 2, cut = $("bCut").classList.contains("on");
  trunk.scale.set(r, 1, r);
  trunk.position.z = INFO.FLOOR + (r > INFO.R_BOT ? (r - INFO.R_BOT) / (INFO.R_IN - INFO.R_BOT) * INFO.CONE_H : 0) + 210;
  trunk.visible = $("bTrunk").classList.contains("on") && !cut && r <= INFO.R_IN;
}
$("bCut").addEventListener("click", () => { const on = $("bCut").classList.toggle("on"); for (const k in mats) { mats[k].clippingPlanes = on ? [clip] : []; mats[k].needsUpdate = true; } updateView(); });
$("bTrunk").addEventListener("click", () => { $("bTrunk").classList.toggle("on"); updateView(); });
$("explode").addEventListener("input", updateView); $("gap").addEventListener("input", updateView);
function resize() { const r = $("view").getBoundingClientRect(); renderer.setSize(r.width, r.height, false); camera.aspect = r.width / r.height; camera.updateProjectionMatrix(); }
new ResizeObserver(resize).observe($("view"));
renderer.setAnimationLoop(() => { controls.update(); renderer.render(scene, camera); });

// ---------- kontroly
function checks(b, meshes) {
  const I = b.info, list = [];
  const fit = (bb) => { const dx = bb.max[0] - bb.min[0], dy = bb.max[1] - bb.min[1], dz = bb.max[2] - bb.min[2]; return { L: Math.max(dx, dy), W: Math.min(dx, dy), dz }; };
  const c = fit(meshes.center.bb), li = fit(meshes.legInner.bb), lo = fit(meshes.legOuter.bb);
  const sh = Math.min(BED.W, BED.D) - MARGIN, lg = Math.max(BED.W, BED.D) - MARGIN, top = BED.H - 2;
  const bed = (f) => f.L <= lg && f.W <= sh && f.dz <= top;
  const push = (ok, k, v, p) => list.push({ ok, t: t(k, p), v });
  push(bed(c), "chkCyl", `${Math.round(c.L)} × ${Math.round(c.L)} × ${Math.round(c.dz)} mm`, { w: BED.W, d: BED.D });
  push(bed(li), "chkLegIn", `${Math.round(li.L)} × ${Math.round(li.W)} mm`);
  push(bed(lo), "chkLegOut", `${Math.round(lo.L)} × ${Math.round(lo.W)} mm`);
  const gmax = Math.max(0, I.THREAD_LEN - 12);
  $("gap").max = gmax;
  const dmin = 2 * I.padR0, dmax = Math.min(P.dIn, 2 * (I.padR0 + gmax));
  push(dmin < dmax, "chkTrunk", `${Math.round(dmin)}–${Math.round(dmax)} mm`);
  const zw = I.SCREW_Z - P.td / 2 - 3, rb = P.dBot / 2, ri = P.dIn / 2;
  const hw = Math.max(0, zw - P.floor), hc = Math.min(P.coneH, hw);
  const ribA = (ri - rb) * P.coneH / 2 - ((ri - rb) * (P.coneH - hc) / P.coneH) * (P.coneH - hc) / 2;
  const vol = Math.PI * ri * ri * hw - Math.round(P.ribN) * 8 * Math.max(0, ribA);   // zebro: prumerna tloustka ~8 mm
  push(vol > 400000, "chkWater", num(vol / 1e6, 2) + " l");
  push(P.floor + P.coneH < I.SCREW_Z - 20, "chkRibs", "");
  const lead = Math.atan(P.tp / (Math.PI * (P.td - 1))) * 180 / Math.PI;
  push(lead < 8, "chkLead", num(lead, 1) + "°");
  const g = (k, f, n) => meshes[k].vol / 1000 * 1.27 * f * n;
  const fl = P.hollow ? .52 : .33;   // 3 perimetry + 15 % vyplne
  const kg = (g("center", .44, 1) + g("legInner", fl, 4) + g("legOuter", fl, 4) + g("screw", 1, 4) + g("pad", 1, 4)) / 1000;
  push(true, "chkPetg", "≈ " + num(kg, 1) + " kg");
  push(true, "chkSpan", `${num(P.span / 10, 1)} cm / ${Math.round(I.L1)} mm`);
  const ul = $("checks"); ul.textContent = "";
  for (const it of list) {
    const li_ = document.createElement("li"); if (!it.ok) li_.className = "bad";
    const d = document.createElement("span"); d.className = "dot";
    const tx = document.createElement("span"); tx.textContent = it.t;
    const v = document.createElement("b"); v.textContent = it.v;
    li_.append(d, tx, v); ul.append(li_);
  }
}

// ---------- geometrie
let B = null, timer = 0, running = false, pending = false;
const PARTS = ["center", "legInner", "legOuter", "screw", "pad"];
function rebuild() {
  if (!B) return;
  if (running) { pending = true; return; }
  running = true; $("busy").classList.add("on");
  setTimeout(() => {
    try {
      const b = B.build(P, "lo"), meshes = {};
      for (const k of PARTS) meshes[k] = B.mesh(b[k]());
      INFO = b.info; B.free();
      for (const k in geos) geos[k].dispose();
      geos = {}; for (const k of PARTS) geos[k] = toGeo(meshes[k]);
      lastBuild = { b, meshes };
      placeAll(); checks(b, meshes);
      status("ready");
    } catch (e) { B.free(); status("failCalc"); console.error(e); }
    running = false; $("busy").classList.remove("on");
    if (pending) { pending = false; rebuild(); }
  }, 30);
}
const scheduleRebuild = () => { clearTimeout(timer); timer = setTimeout(rebuild, 180); };
for (const k of KEYS) $(k).addEventListener("input", () => {
  P[k] = +$(k).value; $("o-" + k).textContent = UNIT(k, P[k]);
  if ((k === "dIn" || k === "dBot") && P.dBot > P.dIn - 6) { P.dBot = P.dIn - 6; $("dBot").value = P.dBot; $("o-dBot").textContent = UNIT("dBot", P.dBot); }
  if (k !== "span") applyLimits(); else clampTo("span", +$("span").max);
  save(); scheduleRebuild();
});
$("hollow").addEventListener("change", () => { P.hollow = $("hollow").checked ? 1 : 0; $("legTrow").classList.toggle("off", !P.hollow); save(); scheduleRebuild(); });
$("printer").addEventListener("change", () => {
  const p = PRINTERS.find((x) => x[0] === $("printer").value);
  BED.id = p[0]; if (p[2]) { BED.W = p[2]; BED.D = p[3]; BED.H = p[4]; }
  syncBedUI(); saveBed(); applyLimits(); save(); scheduleRebuild();
});
for (const k of ["bedW", "bedD", "bedH"]) $(k).addEventListener("change", () => {
  const v = Math.round(+$(k).value), lo = k === "bedH" ? 150 : 160;
  BED[k.slice(3)] = Math.min(1000, Math.max(lo, Number.isFinite(v) ? v : lo));
  syncBedUI(); saveBed(); applyLimits(); save(); scheduleRebuild();
});
$("reset").addEventListener("click", () => {
  P = { ...DEFAULTS, v: 2 };
  for (const k of ["dIn", "height", "span"]) $(k).max = $(k).dataset.abs || $(k).max;
  syncFields(); save(); rebuild();
});
$("form").addEventListener("submit", (e) => e.preventDefault());

// ---------- stahovani (klasicky soubor v prohlizeci)
const FILES = [["center", "pCenter", 1], ["legInner", "pLegIn", 4], ["legOuter", "pLegOut", 4], ["screw", "pScrew", 4], ["pad", "pPad", 4],
  ["testSlot", "pTestSlot", 1], ["testTongue", "pTestTongue", 1], ["testNut", "pTestNut", 1], ["testScrew", "pTestScrew", 1]];
const fname = (k) => STRINGS[LANG].files[k];
const slug = () => `${fname("zip")}_${P.dIn}x${P.height}_${Math.round(P.span / 10)}cm`;
const paramText = () => {
  const pr = PRINTERS.find((x) => x[0] === BED.id);
  const lines = STRINGS[LANG].paramsTxt;
  return [lines[0],
    `${t("legsTxt")} = ${P.hollow ? t("hollowTxt", { t: P.legT }) : t("solidTxt")}`,
    `${t("printerTxt")} = ${pr && pr[2] ? pr[1] : t("customTxt")} (${BED.W} x ${BED.D} x ${BED.H} mm)`,
    ...KEYS.map((k) => `${k} = ${P[k]}`), "", ...lines.slice(1)].join("\r\n");
};
function genMeshes(keys) {
  const b = B.build(P, "hi"), out = {};
  try { for (const k of keys) out[k] = B.mesh(b[k]()); } finally { B.free(); }
  return out;
}
const genHi = (keys) => { const m = genMeshes(keys), out = {}; for (const k of keys) out[k] = stl(m[k], k); return out; };
function download(filename, data, type) {
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  const a = document.createElement("a"); a.href = url; a.download = filename;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  status("saved", { f: filename });
}
async function runBusy(fn) {
  const btns = document.querySelectorAll(".dl button"); btns.forEach((x) => { x.disabled = true; });
  status("generating");
  await new Promise((r) => setTimeout(r, 40));
  try { await fn(); } catch (e) { console.error(e); status("failGen"); }
  btns.forEach((x) => { x.disabled = false; });
}
function buildPartButtons() {
  const box = $("dlParts"); box.textContent = "";
  for (const [k, label, n] of FILES) {
    const bt = document.createElement("button"); bt.type = "button"; bt.disabled = !B;
    bt.textContent = `${t(label)}${n > 1 ? " (" + n + "×)" : ""}`;
    bt.addEventListener("click", () => runBusy(async () => { const o = genHi([k]); download(`${slug()}_${fname(k)}.stl`, o[k], "model/stl"); }));
    box.append(bt);
  }
}
$("dlAll").addEventListener("click", () => runBusy(async () => {
  const o = genHi(FILES.map((x) => x[0]));
  const files = FILES.map(([k, , n]) => ({ name: `${fname(k)}${n > 1 ? "_" + n + "x" : ""}.stl`, data: o[k] }));
  files.push({ name: fname("params"), data: new TextEncoder().encode(paramText()) });
  download(slug() + ".zip", await zipDeflate(files), "application/zip");
}));

// podlozky pro slicer: kazda podlozka jeden 3MF, dily rozmistene podle vybrane tiskarny
$("dlPlates").addEventListener("click", () => runBusy(async () => {
  const main = [["legInner", 4], ["legOuter", 4], ["screw", 4], ["pad", 4]];
  const tests = [["testSlot", 1], ["testTongue", 1], ["testNut", 1], ["testScrew", 1]];
  const meshes = genMeshes(["center", ...main.map((x) => x[0]), ...tests.map((x) => x[0])]);
  const bed = { W: BED.W, D: BED.D };
  const label = Object.fromEntries(FILES.map(([k, l]) => [k, t(l)]));
  const names = Object.fromEntries(FILES.map(([k]) => [k, fname(k)]));
  let plates;
  try {
    plates = [...packPlates([{ key: "center", mesh: meshes.center, count: 1 }], bed),
      ...packPlates(main.map(([k, n]) => ({ key: k, mesh: meshes[k], count: n })), bed)];
    var testPlates = packPlates(tests.map(([k, n]) => ({ key: k, mesh: meshes[k], count: n })), bed);
  } catch (e) { if (e.key) { status("failFit", { p: label[e.key] }); return; } throw e; }
  const files = [], lines = [t("platesTxt"), ""];
  const add = (pl, fn) => {
    files.push({ name: fn, data: null, pl });
    const cnt = {}; for (const p of pl) cnt[p.key] = (cnt[p.key] || 0) + 1;
    lines.push(`${fn}: ${Object.entries(cnt).map(([k, n]) => `${n}× ${label[k]}`).join(", ")}`);
  };
  plates.forEach((pl, i) => add(pl, `${fname("plate")}${i + 1}.3mf`));
  testPlates.forEach((pl, i) => add(pl, `${fname("plate")}_test${testPlates.length > 1 ? i + 1 : ""}.3mf`));
  for (const f of files) f.data = new Uint8Array(await (await zipDeflate(threeMfEntries(plateModelXml(f.pl, meshes, names)))).arrayBuffer());
  const out = files.map(({ name, data }) => ({ name, data }));
  out.push({ name: fname("params"), data: new TextEncoder().encode(paramText() + "\r\n\r\n" + lines.join("\r\n")) });
  download(`${slug()}_${fname("plates")}.zip`, await zipDeflate(out), "application/zip");
}));

// ---------- start
applyLang();
(async () => {
  try {
    const wasm = await Module({ locateFile: (f) => new URL("../lib/manifold/" + f, import.meta.url).href });
    wasm.setup();
    B = makeBuilder(wasm);
    $("dlAll").disabled = false; $("dlPlates").disabled = false; buildPartButtons();
    rebuild();
  } catch (e) { console.error(e); status("failCore"); }
})();
