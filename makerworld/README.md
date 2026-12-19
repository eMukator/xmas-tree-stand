# Publishing on MakerWorld

`xmas_tree_stand.scad` is the OpenSCAD version of the stand for MakerWorld's Parametric Model Maker. When you upload a `.scad` file with a model, MakerWorld validates it and adds a **Customize** button; users then change the parameters in a form and download a 3MF.

## Steps

1. Deploy the web configurator first and note its URL.
2. Put the URL into the description below (and into `web/wwwroot/js/config.js` once you have the MakerWorld link).
3. On MakerWorld create a new model and upload, as model files:
   - `xmas_tree_stand.scad`
   - optionally ready-made 3MF print plates for the default size (web app → *Download print plates*),
   - screenshots from the web configurator.
4. After the validation, open the Customize preview and check that the parts render.

## Parameters

The parameter groups match the web configurator: printer (bed size limits), cylinder, legs, screws, print tolerances and quality. The **Part to export** dropdown selects what is generated – every part is exported separately (print counts are in the dropdown labels).

When a value does not fit the selected printer, it is reduced automatically and a `NOTE:` line appears in the console output.

## Render times (OpenSCAD 2021.01, measured locally)

| Part | Quality Normal | Quality Draft |
|---|---|---|
| Center cylinder | ~2 min 20 s | ~1 min |
| 4 screws + 4 pads | ~1 min 40 s | – |
| Single screw | ~15 s | – |
| Legs, pad | 1–2 s | – |
| Test – dovetail | ~2 min 30 s | ~1 min |
| Test – thread | ~20 s | – |

MakerWorld's servers may be faster or slower. If the cylinder times out there, change the default `quality` to `"draft"` at the top of the file.

## Model description (template)

> **Xmas Tree Stand Studio – parametric Christmas tree stand**
>
> A sturdy, fully parametric Christmas tree stand for real trees: a water reservoir with centering ribs, four two-part legs joined by a double dovetail, and four self-locking clamping screws with swivelling pads.
>
> 👉 **Interactive configurator with 3D preview:** YOUR-URL-HERE
> Set the dimensions for your printer, see the stand in 3D (exploded view, section, trunk size) and download all parts as STL in one ZIP.
>
> **Customize here:** click *Customize*, choose your printer and the part to export. Every value is limited so the parts fit your bed.
>
> **Print (PETG, 0.4 nozzle):** cylinder 1× (5 walls, 6 bottom layers, 15 % infill – test for leaks), inner and outer leg parts 4× each (3 walls, 15 % infill), screws and pads 4× (100 % infill). Print the test pieces first and tune the tolerances.
>
> **Assembly:** slide the inner leg parts into the cylinder pockets from below, then the outer parts into the inner ones. Slide a pad onto each screw tip from the side and screw them in.
