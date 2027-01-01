# Compose a playable scene

For new Godot and Unity scenes with full eight-way costume animation, lighting and parallax, start with [playable worlds](play.md). This page covers the web composition and its companion exports.

For a request like "Let a knight cross a frozen pass and leave footprints near a fire", write a recipe and run it. Pick a new lowercase slug outside the [gallery IDs](studies.md).

Place a 16:9 landscape next to the recipe under `sources/images/pass.png`. Use a clean 8-bit RGB or RGBA PNG. Leave moving characters, fire and interactive effects out of the painting. To try the example with bundled art, copy `viewer/studies/pass-land.png` there.

```json
{
  "frostwatch": {
    "title": "Frostwatch",
    "subject": "knight",
    "art": { "land": "sources/images/pass.png" },
    "field": {
      "bounds": [[85, 235, 310], [300, 225, 333], [555, 240, 304]],
      "spawn": [175, 291],
      "facing": "e",
      "rocks": [[404, 263, 43, 13]],
      "route": [[175, 291], [480, 298], [490, 242], [295, 243]],
      "perspective": { "horizon": 174, "unit": 148 }
    },
    "components": [
      { "kind": "tracks", "strength": 1 },
      { "kind": "fire", "strength": 1, "x": 404, "y": 263 },
      { "kind": "bloom", "strength": 0.6 },
      { "kind": "snow", "strength": 0.5 }
    ]
  }
}
```

## Automatic atmosphere

New projects created with `compose` default to `"atmosphere": "auto"` on each scene. The builder samples the landscape colors and reads weather and lighting components. It selects a profile and locates bright clusters for lamps and crystal light. Mist passes behind the character. Nearby lights tint the moving sprite. Web, Godot and Unity use the same positions and wind speeds. Their blending and beam shapes differ.

| Value | Look |
| --- | --- |
| `"sunlit"` | Golden shafts, pale mist and highlights |
| `"frost"` | Two depths of cold mist and warm points of light |
| `"crystal"` | Low violet fog, pulsing crystals and lilac fireflies |
| `"ambient"` | Soft drifting haze, with local lights in dark paintings |
| `false` | Use only the listed components |

Set the value next to `subject` to override the palette analysis. The web review includes an **Atmosphere** control for comparison. An explicit zero for `haze`, `rays` or `bloom` suppresses the matching automatic pass. The mist follows the height of your haze zone. Existing projects keep their original appearance until you add `"atmosphere": "auto"` to a composition in `scenes/crossing.json` and rebuild. Gallery studies keep their original lighting.

## Fit the scene

- For an original protagonist set `subject` to a [character brief](cast.md) such as `{"prompt":"A copper robot on one wheel with a red scarf"}`. You can also use `rowan` or `knight`. For motorcycle controls use the `velocity` example.
- Add an optional transparent RGBA `art.front` layer. Use simple PNG filenames and reserve `clearing.png` for the forest.
- Measure from the top left on a 640 × 360 grid. Trace `bounds` left to right as `[x, top, bottom]`. Use `rocks` for solid obstacles as `[x, y, radiusX, radiusY]`. Keep the spawn and every segment of the looping route clear.
- Optional perspective scales the character and stride by `(footY - horizon) / unit`. Keep the horizon above the path.
- Use each effect once at strength 0 to 1. Set `x` and `y` to anchor a fire or light. Use center and full dimensions `x, y, w, h` for a water or wear zone. Route the player through it.

Choose from `tracks`, `water`, `reflection`, `plants`, `fire`, `fireflies`, `snow`, `wear`, `scale`, `haze`, `focus`, `rays`, `leaves`, `sunset`, `contrast`, `bloom` and `vignette`.

## Build and play

Run from the plugin root. Replace the paths and slug. Use fresh destinations for the project and export.

```sh
node studio.mjs compose PROJECT RECIPE.json
node studio.mjs verify PROJECT
node studio.mjs native PROJECT frostwatch GAMES
```

Open `PROJECT/reviews/scenes/frostwatch.html`, `GAMES/Godot/project.godot` or the `GAMES/Unity` project with `Assets/PixelStudio/Crossing.unity`. Use arrows to walk and Shift to run.

For revisions, edit `compositions` in `PROJECT/scenes/crossing.json` and the copied images. Run `node studio.mjs build PROJECT`, verify and export again.
