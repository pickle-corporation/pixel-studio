# Side-view platformers

Run from the plugin root. Keep output in a fresh directory outside the plugin.

```sh
prompt="Une petite salamandre de feu explore une immense forge suspendue au-dessus d’un volcan. Plateformer en vue de côté, engrenages géants, chaînes oscillantes, plateformes mobiles et cascades de lave."
node studio.mjs play-plan "$prompt"
node studio.mjs play /path/to/new-game "$prompt"
```

The plan selects a side camera, protagonist, art and motion from the original brief. A platformer uses gravity, variable jump height, buffered jumping, a short grace period at edges, rising platforms, a checkpoint and a goal. Gears and chains are scenery. Horizontal input uses the arrows or A/D or Q/D. Hold Space for a full jump. R resets the route.

The prompt seeds the gaps, heights, deck widths and lift speeds. Short, ordinary and long levels have 7, 11 and 15 platforms. Moving platforms, chains, rotating gears and lava falls are optional. The volcanic forge panorama was created with ImageGen. Snowy mountain passes reuse original day and night paintings. Keep the requested setting. Check that the painting also respects exclusions.

## Character and scenery

Check the plan's study references. For the salamander profile, inspect the [fire salamander gallery](https://en.wikipedia.org/wiki/Fire_salamander#Gallery) for head width, low spine, toe spread and tapered tail. The procedural quadruped uses diagonal pairs, a flexible tail and optional flames. Inspect the same frames independently with `node studio.mjs cast NEW_DIR flint "$prompt"`. It writes a side-only review and sheet under reviews. Other supported cast designs use the east-facing rig and a foot-aligned projection.

For an unfamiliar setting use the plan's art brief to generate an original wide panorama with ImageGen. For a new anatomy produce a transparent profile sheet. Codex prepares any additional inputs from the original user prompt. The offline CLI requires these inputs when the library lacks an appropriate asset. Never substitute a different character or scene. For plugin evaluation, run the prompt alone first and report missing art explicitly.

Use `node studio.mjs play NEW_DIR "$prompt" WORLD.json` with relative PNG references. The optional JSON keys are `landscape` (ideally 2.4:1), `sheet` (1280 × 336) and `design` (an existing cast design instead of a sheet). Each sheet row contains sixteen 80 × 56 frames facing right with foot pivot (50,46). Row order is idle, run, rising, apex, falling, landing.

## Verification

Open Godot/project.godot and Unity/Assets/PixelStudio/Crossing.unity. Check jumps and landings in both directions. Run on a disposable copy to isolate engine caches. In the source repository run `node tests/playable.mjs COPY NEW_CAPTURE_DIR` with GODOT and UNITY pointing to the executables. It drives the same input sequence in both engines, records PNGs and compares contacts and positions every physics tick. PIXEL_LOG=1 skips PNG capture. Set PIXEL_GODOT to include headless traversal in the Node test suite. Fix any generation defect in source, regenerate in a fresh directory and repeat.
