// Rozmisteni dilu na podlozky tiskarny a zapis do 3MF (jeden soubor = jedna podlozka).
// Dily uz lezi v tiskove orientaci (z >= 0); tady se jen posouvaji a otaceji o 90 st. v rovine.

const GAP = 5;      // mezera mezi dily (mm)
const MARGIN = 2;   // okraj podlozky (mm)

// mesh: { pos: Float32Array, idx: Uint32Array, bb: {min:[x,y,z], max:[x,y,z]} }
function footprint(mesh, rot) {
  const w = mesh.bb.max[0] - mesh.bb.min[0], d = mesh.bb.max[1] - mesh.bb.min[1];
  return rot ? [d, w] : [w, d];
}

/**
 * Policove rozmisteni (shelf packing) kusu na podlozky.
 * items: [{ key, mesh, count }], bed: { W, D }
 * Vraci [[{ key, rot, x, y }]] – x, y je levy dolni roh obdelniku dilu na podlozce.
 * Kus, ktery se nevejde ani otoceny, vyhodi vyjimku s jeho klicem.
 */
export function packPlates(items, bed) {
  const W = bed.W - 2 * MARGIN, D = bed.D - 2 * MARGIN;
  const pieces = [];
  for (const it of items) for (let i = 0; i < it.count; i++) pieces.push(it);
  // nejdriv velke kusy, delsi strana podel osy X
  pieces.sort((a, b) => {
    const fa = footprint(a.mesh, false), fb = footprint(b.mesh, false);
    return Math.max(...fb) * Math.min(...fb) - Math.max(...fa) * Math.min(...fa);
  });
  const plates = [];
  let cur = null;
  const newPlate = () => { cur = { shelves: [], used: 0, parts: [] }; plates.push(cur); };
  newPlate();
  for (const p of pieces) {
    const opts = [false, true].map((rot) => ({ rot, f: footprint(p.mesh, rot) })).filter((o) => o.f[0] <= W && o.f[1] <= D);
    if (!opts.length) throw Object.assign(new Error("part does not fit the bed"), { key: p.key });
    opts.sort((a, b) => (b.f[0] - a.f[0]));            // preferuj delsi stranu podel X
    const tryPlace = () => {
      // 1) do existujici police: nejmensi zbytecna vyska
      let best = null;
      for (const s of cur.shelves) for (const o of opts) {
        if (o.f[1] <= s.h && s.x + o.f[0] <= W) {
          const waste = s.h - o.f[1];
          if (!best || waste < best.waste) best = { s, o, waste };
        }
      }
      if (best) { cur.parts.push({ key: p.key, rot: best.o.rot, x: best.s.x, y: best.s.y, w: best.o.f[0], d: best.o.f[1] }); best.s.x += best.o.f[0] + GAP; return true; }
      // 2) nova police
      for (const o of opts) {
        if (cur.used + o.f[1] <= D) {
          const s = { y: cur.used, h: o.f[1], x: o.f[0] + GAP };
          cur.shelves.push(s); cur.used += o.f[1] + GAP;
          cur.parts.push({ key: p.key, rot: o.rot, x: 0, y: s.y, w: o.f[0], d: o.f[1] });
          return true;
        }
      }
      return false;
    };
    if (!tryPlace()) { newPlate(); if (!tryPlace()) throw Object.assign(new Error("part does not fit the bed"), { key: p.key }); }
  }
  // vycentrovat obsah kazde podlozky
  return plates.filter((pl) => pl.parts.length).map((pl) => {
    const ex = Math.max(...pl.parts.map((q) => q.x + q.w)), ey = Math.max(...pl.parts.map((q) => q.y + q.d));
    const ox = MARGIN + (W - ex) / 2, oy = MARGIN + (D - ey) / 2;
    return pl.parts.map((q) => ({ key: q.key, rot: q.rot, x: q.x + ox, y: q.y + oy, w: q.w, d: q.d }));
  });
}

const f3 = (v) => (Math.round(v * 100000) / 100000).toString();   // 0,01 µm: blizke vrcholy se nesmi slit

/** Zapise jednu podlozku jako 3MF model XML. meshes: { key: mesh }, names: { key: "nazev" } */
export function plateModelXml(parts, meshes, names) {
  const keys = [...new Set(parts.map((p) => p.key))];
  const ids = Object.fromEntries(keys.map((k, i) => [k, i + 1]));
  const out = ['<?xml version="1.0" encoding="UTF-8"?>\n<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">\n<metadata name="Application">Xmas Tree Stand Studio</metadata>\n<resources>\n'];
  for (const k of keys) {
    const m = meshes[k], v = m.pos, t = m.idx;
    out.push(`<object id="${ids[k]}" type="model" name="${names[k] || k}"><mesh><vertices>\n`);
    const vs = new Array(v.length / 3);
    for (let i = 0; i < vs.length; i++) vs[i] = `<vertex x="${f3(v[3 * i])}" y="${f3(v[3 * i + 1])}" z="${f3(v[3 * i + 2])}"/>`;
    out.push(vs.join("\n"), "\n</vertices><triangles>\n");
    const ts = new Array(t.length / 3);
    for (let i = 0; i < ts.length; i++) ts[i] = `<triangle v1="${t[3 * i]}" v2="${t[3 * i + 1]}" v3="${t[3 * i + 2]}"/>`;
    out.push(ts.join("\n"), "\n</triangles></mesh></object>\n");
  }
  out.push("</resources>\n<build>\n");
  for (const p of parts) {
    const m = meshes[p.key], bb = m.bb;
    // otoceni o 90 st. kolem Z (radkovy vektor: p' = p * M), pak posun tak, aby obdelnik zacinal v (x, y)
    let tx, ty, M;
    if (p.rot) { M = "0 1 0 -1 0 0 0 0 1"; tx = p.x + bb.max[1]; ty = p.y - bb.min[0]; }
    else { M = "1 0 0 0 1 0 0 0 1"; tx = p.x - bb.min[0]; ty = p.y - bb.min[1]; }
    out.push(`<item objectid="${ids[p.key]}" transform="${M} ${f3(tx)} ${f3(ty)} ${f3(-bb.min[2])}"/>\n`);
  }
  out.push("</build>\n</model>\n");
  return out.join("");
}

const CONTENT_TYPES = '<?xml version="1.0" encoding="UTF-8"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>\n';
const RELS = '<?xml version="1.0" encoding="UTF-8"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>\n';

/** Soubory jednoho 3MF balicku (pro zip). */
export function threeMfEntries(modelXml) {
  const enc = new TextEncoder();
  return [
    { name: "[Content_Types].xml", data: enc.encode(CONTENT_TYPES) },
    { name: "_rels/.rels", data: enc.encode(RELS) },
    { name: "3D/3dmodel.model", data: enc.encode(modelXml) },
  ];
}
