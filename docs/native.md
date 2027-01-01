# Aseprite, Godot and Unity

## Play a scene

Run `node studio.mjs native PROJECT crossing DEST` from the plugin root. Choose a new destination. Replace `crossing` with a [scene ID](studies.md) or your [composition ID](scenes.md) for a single scene.

Open `Godot/project.godot` or open `Unity` and play `Assets/PixelStudio/Crossing.unity`. Use the arrows and Shift. Press Tab for the next scene or R to restart. The two projects run independently.

## Compare the forest panorama

Work from a gallery copy. Build and verify the forest before exporting.

```sh
node studio.mjs build examples/forest
node studio.mjs verify examples/forest
node studio.mjs native examples/forest forest ../Forest
```

Choose a new destination. Open `Godot/project.godot` in Godot 4.8 or the Unity folder in Unity 6 and load Forest.unity. Both projects use the same textures and frame timing.

Compare engines opens five recorded shots. Drag the divider or inspect amplified RGB differences. A difference of one level out of 255 per channel is within rounding tolerance. The viewer hides stale comparisons after rendering inputs change.

## Edit the walk

Run `node studio.mjs edit examples/forest forest ../Walk` with a new destination. Edit `Rowan.aseprite` there without changing frame sizes, order or durations. Keep the base PNG and source record intact.

Run `node studio.mjs retouch examples/forest forest ../Walk`. Set `panorama.retouch` to `"preview"` in `scenes/forest.json` and rebuild to inspect the patch. Use `"apply"` to include it in exports after approval. Keep both versions if a conflict is reported.
