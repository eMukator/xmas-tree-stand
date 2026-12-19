# Xmas Tree Stand Studio

**Live: https://xtss.mago.cz**

A parametric, 3D printable Christmas tree stand – with a web configurator (3D preview, printer-aware limits, print plates as 3MF, STL download) and an OpenSCAD version for the **Customize** button on MakerWorld.

![Web configurator](docs/screenshot.png)

*Česká verze níže.*

## What it is

- **Center cylinder** for the trunk with a water reservoir, centering ribs at the bottom (filleted into the floor and wall) and four threaded collars for clamping screws.
- **Four legs**, each made of two parts with a triangular, optionally hollow cross-section. Parts slide together from below via a double dovetail with rounded ends, crush ribs and an entry chamfer against elephant's foot.
- **Clamping screws** with a self-locking thread (45° flanks, prints without supports) and swivelling pressure pads.
- All dimensions are parametric and limited so that every part fits on the selected printer's bed.

## Repository layout

| Folder | Contents |
|---|---|
| `web/` | ASP.NET Core (.NET 10) app that serves the configurator. All geometry runs in the browser (WebAssembly), the server only delivers static files. |
| `web/wwwroot/js/stojan.js` | The parametric model (JavaScript, [manifold-3d](https://github.com/elalish/manifold)). |
| `web/wwwroot/js/plates.js` | Arranges the parts on the print plates of the selected printer and writes 3MF files. |
| `makerworld/xmas_tree_stand.scad` | The same model in OpenSCAD for MakerWorld's Parametric Model Maker. |

The JavaScript and OpenSCAD versions produce the same geometry (part volumes match within 0.5 %, the threads are compatible). If you change the design, change both.

## Downloads in the web app

- **Print plates (3MF)** – a ZIP with one 3MF file per plate. Parts are arranged automatically for the selected printer (2 mm margin, 5 mm gaps); the test pieces get their own plate. A text file lists what is on each plate. The 3MF files open in Bambu Studio, OrcaSlicer, PrusaSlicer and Cura.
- **All parts (STL)** – a ZIP with one STL per part type and the parameters.
- Single parts as STL.

## Web app – run locally

Requires the [.NET 10 SDK](https://dotnet.microsoft.com/download).

```bash
cd web
dotnet run
```

Then open the URL printed in the console (e.g. `http://localhost:5085`).

## Web app – deploy to IIS (Windows)

1. On the server, install the **ASP.NET Core 10 Hosting Bundle** (it contains the ASP.NET Core Module for IIS) and restart IIS (`iisreset`).
2. Publish the app:
   ```bash
   cd web
   dotnet publish -c Release -o ../publish
   ```
   No NuGet packages are needed; the app has no third-party server dependencies.
3. In IIS create a site (or application) pointing to the `publish` folder. Set its application pool to **No Managed Code**.
4. Bind HTTPS. The app sends HSTS and redirects to HTTPS outside the Development environment.
5. Check `https://your-domain/healthz` – it should return `ok`.

If the hosting does not have the .NET 10 runtime installed, publish a self-contained build instead:

```bash
dotnet publish -c Release -r win-x64 --self-contained -o ../publish
```

The generated `web.config` then starts `XmasTreeStand.Web.exe` directly.

### Links in the page footer

Edit `web/wwwroot/js/config.js` and fill in the MakerWorld model URL (after publishing it) and optionally the source code URL. Empty values hide the links.

### Security headers

`Program.cs` sends a strict Content Security Policy (`script-src 'self' 'wasm-unsafe-eval'`, no inline scripts or styles, no external hosts). All libraries (three.js, manifold-3d) are served locally from `wwwroot/lib`. If you add analytics or external resources, extend the policy accordingly.

## MakerWorld (OpenSCAD Customize)

See [`makerworld/README.md`](makerworld/README.md) – upload steps, render times and a ready-made model description.

## Print settings (PETG, 0.4 mm nozzle)

| Part | Count | Orientation | Settings |
|---|---|---|---|
| Center cylinder | 1 | floor down | 5 walls, 6 bottom layers, 15 % infill – **test it for leaks before use** |
| Inner leg part | 4 | as exported | 3 walls, 15 % infill |
| Outer leg part | 4 | as exported | 3 walls, 15 % infill |
| Screw | 4 | head down | 100 % infill |
| Pressure pad | 4 | face down | 100 % infill |

Print the **test pieces** first (dovetail slot + tongue, nut + short screw) and adjust the tolerances if needed.

## Third-party libraries

- [three.js](https://threejs.org/) r160 – MIT license (`web/wwwroot/lib/three/LICENSE`)
- [manifold-3d](https://github.com/elalish/manifold) 3.5.5 – Apache 2.0 license (`web/wwwroot/lib/manifold/LICENSE`)

`OrbitControls.js` is copied from three.js with its `import 'three'` changed to a relative path, so the page needs no import map (and no inline script).

---

## Česky

Parametrický stojan na vánoční stromek pro 3D tisk. Repozitář obsahuje webový konfigurátor (ASP.NET Core, .NET 10) a verzi v OpenSCADu pro tlačítko **Customize** na MakerWorldu. Geometrie se počítá v prohlížeči, server jen doručuje soubory.

Web nabízí ke stažení **tiskové podložky (3MF)**, kde jsou díly automaticky rozmístěné pro vybranou tiskárnu a každá podložka je jeden soubor, dále **všechny díly jako STL** v ZIPu a jednotlivé díly.

### Nasazení na IIS

1. Na serveru nainstaluj **ASP.NET Core 10 Hosting Bundle** a restartuj IIS (`iisreset`).
2. Ve složce `web` spusť `dotnet publish -c Release -o ../publish`.
3. V IIS vytvoř web (nebo aplikaci) se složkou `publish`, aplikační fond nastav na **No Managed Code**.
4. Nastav HTTPS a ověř `https://tvoje-domena/healthz` (vrátí `ok`).

Pokud hosting nemá runtime .NET 10, použij samostatnou publikaci: `dotnet publish -c Release -r win-x64 --self-contained -o ../publish`.

Odkazy v patičce (MakerWorld, zdrojový kód) se nastavují v `web/wwwroot/js/config.js`.

### MakerWorld

Postup nahrání a připravený popis modelu jsou v [`makerworld/README.md`](makerworld/README.md).

### Tisk

PETG, tryska 0,4. Válec dnem dolů s 5 perimetry, 6 spodními vrstvami a 15% výplní (před použitím vyzkoušej, že netěsní). Nohy se 3 perimetry a 15% výplní. Šrouby hlavou dolů a patky lícem dolů se 100% výplní. Nejdřív vytiskni zkušební kusy a podle nich případně uprav tolerance.
