# AcademIQ | A-Eye-Book identity
Proposed brand identity, 17 December 2026.

## Authoritative production master
Use academiq-icon.svg as the single source of truth. The production vector is a deliberately clean, reproducible reconstruction of the eye/book concept, not a pixel-for-pixel trace of the concept artwork. Do not redraw it with a generic grid, stock graduation cap, text or an additional outline.

## Construction specification
All coordinates are in a 1024 × 1024 SVG viewBox. The horizontal axis of symmetry is x=512. Exact Bézier control points and paths reside in the master SVG.
- Tile: x=26, y=26, width=972, height=972, corner radius=192. Transparent outer margin.
- A: apex at (512,230); left outer book junction (235,739), left inner book junction (362,676), inner apex (512,380). Right half is the mirror of the left around x=512.
- Open-book: mirrored white page silhouettes; central spine (512,825); outermost lower page tips (191,825) and (833,825). Preserve the navy gaps and page curves.
- Eye: symmetric royal-blue almond, tips at (417,594) and (607,594); upper/lower Bézier control heights 529 and 659 respectively. Its actual curve extents are approximately y=545.25 and 642.75.
- Iris: navy circle centred at (512,594), radius 35.
- Highlight: off-white circle centred at (523,583), radius 11. Its offset is intentional.
- No strokes, filters, fonts, animation, external dependencies or gradients in the master. Preserve transparent corners.

## Palette
| Role | Colour |
| --- | --- |
| Midnight navy tile and iris | #07123E |
| White A, pages and highlight | #F7FAFF |
| Royal-blue eye | #2468FF |

The A means AcademIQ; the open book represents learning; the eye represents academic awareness, insight and intelligence, not surveillance.

## Deliverables
- academiq-icon.svg: canonical vector
- academiq-icon-1024.png: high-resolution RGBA master raster
- academiq-icon-256.png: application/share preview
- academiq-icon-32.png: small preview
- academiq.ico: Windows ICO with 16, 24, 32, 48, 64, 128 and 256 pixel frames

## Reproduction
Install Inkscape and Python Pillow only if not already available. From this directory:
```sh
inkscape academiq-icon.svg --export-filename=academiq-icon-1024.png --export-width=1024 --export-height=1024
python - <<'PY'
from PIL import Image
im = Image.open('academiq-icon-1024.png').convert('RGBA')
for n in (256, 32):
    im.resize((n,n), Image.Resampling.LANCZOS).save(f'academiq-icon-{n}.png')
im.save('academiq.ico', sizes=[(n,n) for n in (16,24,32,48,64,128,256)])
PY
```
No online or runtime dependencies are required to use the resulting assets.

## Integration and acceptance
1. Identify the existing AcademIQ asset and packaging conventions.
2. Store the canonical SVG and generated files in the repository's local asset tree; reference them consistently in the sidebar wordmark, favicon, application shell, Windows executable, installer, Start menu and shortcut where technically relevant.
3. Use the same icon in light and dark themes. Use the full existing AcademIQ wordmark beside the emblem in the product shell; do not bake text into the icon. Keep its proportions and contrast.
4. Add the correct icon resources to the production build configuration; remove stale placeholder icons only where replaced. Do not modify business logic solely to rebrand.
5. Verify the same visual identity in the running app, browser tab, installed app, Start menu and taskbar at applicable standard scales and themes. Verify the eye remains legible at 16 and 32 pixels, and that all links point to locally bundled assets.
6. Validate the existing app flows and packaging tests before committing. Report any target-specific limitations honestly.

The generated asset set is ready for review and integration. The AcademIQ repository, packaging pipeline and installed Windows shell were not modified or tested by this asset creation task.
