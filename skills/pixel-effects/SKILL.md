---
name: pixel-effects
description: Browse the effects catalog or create and export pixel art effects. Compare persistent tracks, fire bloom, vignettes, light shafts and motion blur in interactive scenes.
---

When the user supplies a video reference, use [Observe](../observe/SKILL.md) before planning or drawing. Check the onset, peak and fade of each effect. For analysis alone, return the findings and stop. For creation or revision, carry timestamped criteria into the preview and reuse them across skills. Skip extraction for still images and routine verification captures.

For visual polish of an existing result, or if the first preview shows a problem with effects or their readability, use [Enhance](../enhance/SKILL.md) before delivery. Compare at game scale. Skip this pass for gameplay-only changes or when the approved visuals already meet the brief.

For every new playable scene, follow [automatic scene effects](../../docs/effects.md#playable-scenes). Choose from the full set of 244 presets when interpreting the prompt, including peaceful worlds. Review the proposed effects against the artwork, refine them in the same host response, then run [Enhance](../enhance/SKILL.md) at game scale in both engines whenever effects are added or changed.

For playable combat, [attack effects](../../docs/combat.md#automatic-attack-effects) are selected from the local catalogue by default. Check their timing, palette contrast and alignment in motion. Keep the approved combat rules and reuse the generated atlas in both engines.

For [platformers](../../docs/platform.md), play generates the effect planes for both engines. Check the depth sheet for distinct silhouettes. Verify that distant layers move at different speeds, the glow follows the bright area of the painting, and the foreground leaves the player visible during jumps.

For a new Godot or Unity scene with eight-way animation, lighting and parallax follow [Playable worlds](../../docs/play.md). Choose the layout and interactions from the prompt. Use [Animated crossings](../../docs/passage.md) for a requested filmed traversal.

For a new playable scene, a mix of effects or a Godot or Unity scene export, follow [pixel-scene](../pixel-scene/SKILL.md).

New playable compositions include automatic atmosphere. Use the [scene recipe](../../docs/scenes.md) for drifting mist, rays, painted light sources and character lighting. Check the Atmosphere slider before adding extra lights.

For playable lighting, reflections or movement, follow the [scene guide](../../docs/studies.md). Use `mirror` to move the knight in reflective armor or `velocity` to steer a motorcycle with motion blur. Use `grove` for puddle splashes on foot contact. Use `forge` for bloom, `lantern` for a vignette or `snow` for a campfire. Check each effect while moving and paused.

For tree transparency, depth, contact shadows, footstep dust or fireflies in a playable scene, run the [field workflow](../../docs/crossing.md) directly. Keep the reveal local to the character. Check dust at landings and shadows during flight.

Follow the [project workflow](../../docs/workflow.md) for new effects. Start with the built-in renderer unless the user selects a catalog preset. Preserve the renderer key, preset ID and seed when editing a recipe. Check the first and last frames, transparency and loop timing.

For a bare invocation or a browsing request, open the [effects catalog](../../docs/effects.md) at `examples/effects/reviews/index.html#catalog` in a generated gallery. If needed, run `node studio.mjs demo NEW_DIR` from the plugin root two levels above this file with a fresh absolute destination outside the cache.
