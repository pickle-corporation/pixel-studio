# Effects catalog

## Playable scenes

Describe what happens, for example “Des lucioles sous une aurore boréale. Une gerbe de plumes à chaque saut. Une nova de givre à chaque élimination.” With a platformer and combat, `play-plan` assigns the sky, weather, jump and kill cues. `play` exports the same selected atlases and event bindings to Godot and Unity. Existing attack sprites still handle aimed projectiles and weapon strikes.

1. Run `node studio.mjs effect-catalog` to inspect the 244 live preset IDs, names, tags and loop flags. Read the original brief with the suggested `effects` and `attackFX`. Choose relevant effects for implied actions and atmosphere, honor exclusions and avoid duplicating attacks or painted scenery. Leave quiet scenes quiet.
2. In the [host response](generation.md), include an `effects` array next to `gameplay`. For example, `[{"preset":"weather/fireflies"},{"preset":"holy/feather-burst","event":"jump"},{"preset":"ice/frost-nova","event":"phase","phase":2}]` uses the last cue when a boss enters its second phase. Offline recipes accept the same field per scene. No extra image jobs. Omit the array to use local French and English phrase matching. Use `[]` to disable these additional effects.
3. Choose up to eight bindings per scene. Direct IDs take priority if automatic matches exceed eight, then prompt order applies. A missing event uses a category default and falls back to start or aura when the action is unavailable. Use sky or weather for weather presets and transition for scene-entry transitions. For local effects choose scenery, aura, move, start, jump, land, dash, collect, attack, enemy, hit, hurt, kill, phase or finish. Match available actions to the controller. An optional phase number filters enemy attacks, hits, kills and phase changes. Phase changes start at 2.
4. Run [Enhance](../skills/enhance/SKILL.md) on the first playable preview with new effects. Inspect entry, motion and peak action at native scale against the same source art with `effects: []`. Check palette, visual hierarchy, contact point, attack warning, landing zones, HUD and lingering trails in both engines. Remove or replace distracting cues and regenerate from the same assets. Preserve approved art, timing and rules. Report any unverified playback.

The renderer samples the painting for tint and overlay opacity. It packs at most 96 frames per screen effect and 48 per local effect. Actor masks use the resting silhouette of the hero or the targeted enemy group. Cues add visuals only. They do not create attacks, physics or damage rules.

## Browser

Open Catalog to browse 244 effects in 21 categories. Search by name, filter by playback mode and pin an effect as A to compare it with B. Project returns to the five editable examples.

Adjust color, seed, intensity, size and duration. Pause to inspect individual frames. In comparison mode, settings and exports apply to B. Choose Aseprite, PNG atlas or JSON. Preview backgrounds stay out of transparent exports.

To reuse a JSON recipe, place it under `assets/effects/` in a project and add its path to `studio.json`. Keep its preset ID and renderer key intact. Rebuild and verify.
