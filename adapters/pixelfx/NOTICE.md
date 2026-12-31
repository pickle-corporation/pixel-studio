# PixelFX · V5.6

## Catalogue

`catalog.cjs` packages all 244 entries of the [PixelFX registry](https://github.com/patch-gg/pixelfx/blob/5294518ce7c72e48b6100a744596e0acf57f2826/src/fx/index.js) plus the runtime used to render sheets. The source revision is pinned in REVISION. `thumbnails.png` contains previews rendered from those modules. `reference.json` holds frame counts, thumbnail positions, selected frames and SHA-256 fingerprints of the original straight-alpha frames. The renderer in `core/catalog-runtime.mjs` adapts the edge treatment and frame sampling from `tools/lib/fxlib.mjs`. The MIT license and relevant copyright notices are included in the offline bundle. No gallery assets or gallery fonts are included.

Maintainers can regenerate the catalogue from a clean, trusted checkout of REVISION. Only this regeneration needs the upstream checkout and the developer build tool esbuild 0.28.2.

```sh
node adapters/pixelfx/bundle.mjs "$PIXELFX_CHECKOUT" "$ESBUILD"
node adapters/pixelfx/reference.mjs "$PIXELFX_CHECKOUT"
node tests/catalog-proof.mjs
```

## Harbour adaptations

The bundled subset in `pixelfx.cjs` comes from the approved P5 prototype and [PixelFX at 5294518](https://github.com/patch-gg/pixelfx/tree/5294518ce7c72e48b6100a744596e0acf57f2826). It contains Smoke Bomb, Rain, Hit Spark, Blunt Hit and Mana Burst with their shared drawing code. P5 isolated the smoke cloud, removed the rain floor and haze, and used an actor-free runtime. The adapter receives the V5 palette function as its third argument. The local bundle was produced with esbuild 0.28.2, IIFE global PixelFX and a CommonJS export. The [MIT notice](LICENSE) is also embedded in the bundle and the offline HTML. Gallery fonts and the actor runtime are excluded.

## Upstream notices

**Hugo Duprez.** `src/core/sim.js` and the effects that say so at the top of their file adapt Sprite Fusion's
open-source pixel art VFX (https://www.spritefusion.com/pixel-art-vfx), Copyright (c) 2026 Hugo Duprez, MIT License.

**Hollow Crown.** `src/core/act.js` adapts how Hollow Crown plays its skills (poses on 12 fps steps, hit-stops, the springy
straw target), from
https://github.com/rehan-remade/hollow-crown, Copyright (c) 2026 rehan-remade, MIT License.

**Patch Pixel.** The font in `gallery/fonts` is Patch's own and is not covered by this repository's MIT license. See
`gallery/fonts/NOTICE.md`.
