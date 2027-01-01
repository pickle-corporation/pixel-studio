# Side-view platformers

Use [one-prompt generation](generation.md). Run play from the plugin root in a fresh directory. The platform controller uses generated scenery, an actor sheet and separate props. Explicit recipes can still supply local art.

The plan selects a side camera, protagonist, art and motion from the original brief. A platformer uses gravity, variable jump height, buffered jumping, a short grace period at edges, rising platforms, a checkpoint and a goal. Gears and chains are scenery. Horizontal input uses the arrows or A/D or Q/D. Hold Space for a full jump. R resets the route. See [controller rules](gameplay.md) for aerial jumps, gliding, X actions and collection goals.

The prompt seeds the gaps, heights, deck widths and lift speeds. Short, ordinary and long levels have 7, 11 and 15 platforms. Moving platforms, chains, rotating gears and lava falls are optional. The host generates all artwork for the brief.

## Character and scenery

The profile sheet has four rows of four poses. The compiler extracts the occupied area in each cell, aligns each contact and fits all poses with a shared scale. The prop sheet has two rows of two objects for ground, moving platform, goal and foreground. The longest contiguous surface sets the collision offset.

With parallax, the depth sheet has three columns and two rows. The top row supplies distant details that move at different speeds. The bottom row adds three foreground silhouettes to the original prop. Nearby objects fade as the player approaches. Both engines read the same layer order and motion from the exported world.

A broad highlight in the panorama anchors the glow and rays. The generator skips the effect on dark or evenly lit backgrounds. Use `sans rayons` to keep the glow alone. Use `sans premier plan` to retain only the distant layers. Use `sans parallaxe` to omit the extra sheet.

For explicit art imports use `node studio.mjs play NEW_DIR "$prompt" WORLD.json` with relative PNG references. The optional JSON keys are `gameplay`, `poses` (4 by 4), `props` (2 by 2), `depth` (3 by 2), `landscape` (ideally 2.4:1), `sheet` (1280 × 336) and `design` (an existing cast design instead of a sheet). Each sheet row contains sixteen 80 × 56 frames facing right with foot pivot (50,46). Row order is idle, run, rising, apex, falling, landing.

## Verification

Open Godot/project.godot and Unity/Assets/PixelStudio/Crossing.unity. Check jumps and landings in both directions. Run on a disposable copy to isolate engine caches. In the source repository run `node tests/playable.mjs COPY NEW_CAPTURE_DIR` with GODOT and UNITY pointing to the executables. It drives the same input sequence in both engines, records PNGs and compares contacts and positions every physics tick. PIXEL_LOG=1 skips PNG capture. Set PIXEL_GODOT to include headless traversal in the Node test suite. Fix any generation defect in source, regenerate in a fresh directory and repeat.
