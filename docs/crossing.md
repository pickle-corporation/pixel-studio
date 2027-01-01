# Build a playable forest

Run from the plugin root, two levels above the skill. Choose an absolute path outside the plugin. Keep titles and controls in English.

```sh
node studio.mjs field NEW_DIR
```

This builds Night Crossing at `reviews/index.html`. In the [playable scenes gallery](studies.md), the same forest lives at `reviews/scenes/night.html`. For a different backdrop use `node studio.mjs field NEW_DIR LANDSCAPE.png --trees` instead. Omit `--trees` for bare terrain. For an existing field, edit the project in place and preserve its artwork.

## Fit the art

Use the bundled sprites for the same style. For new art, use Codex ImageGen with the approved palette and light direction. Request a clean 2:1 landscape with an open middle ground. Generate each tree separately on transparency. Keep figures, foreground trunks and cast shadows out of the painting.

Edit `scenes/crossing.json` on a 768 × 384 grid, measured from the top left.

- Save RGBA sprites under `sources/objects`. In `trees`, set `source`, `width`, `height` and ground position `x`, `y`. Place `pivot` between the roots as fractions of the PNG. Fit `radius` to the trunk footprint in world pixels.
- Start with `parallax` around 0.05. Set the nearest trunk beyond the walkable area and use 0.2. The viewer separates blue haze from nearer trunks and keeps the path fixed. For water in the distance, set `stream` to [top, bottom] around the reflections in the upper half.
- Trace `bounds` left to right with [x, top, bottom]. Place `spawn` and `route` on clear ground. Use `rocks` for solid obstacles only [x, y, radiusX, radiusY].
- Set `light` to [x, y, radius]. Mark each violet flower clump in `plants` with [left, top, width, height, groundY]. Leave a few pixels of grass around the blooms. Toggle `backpack`, `footsteps` and `fireflies` as needed.

## Check the result

```sh
node studio.mjs check PROJECT
node studio.mjs build PROJECT
node studio.mjs verify PROJECT
```

Read the Auto report. Route Rowan past both sides of each walkable tree, behind the nearest trunk and through flowers on the path. Remove any rock placed on the flowers.

Watch **Auto** with and without **Run** in the web viewer. Compare with Night Crossing.

- The riverbank scrolls faster than the distant forest.
- The flowers bend, release pollen and spring back.
- Roots stay fixed. Only the bark around Rowan fades.

Fix any issues before you show `reviews/index.html`.

Use arrows, WASD, ZQSD or drag. Hold Shift to run. Click a pose in **8 directions** for a close-up.

Find the sheet and tagged Aseprite file in `reviews/characters/rowan`. For both game projects, run `node studio.mjs native PROJECT crossing NEW_DIR`. Open `Godot/project.godot` or load `Unity` and play `Assets/PixelStudio/Crossing.unity`.
