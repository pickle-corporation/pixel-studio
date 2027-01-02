---
name: pixel-character
description: Research visual references and generate original animated pixel art characters from natural language prompts, directional sprite sheets, walk cycles, equipment layers and attachment points.
---

When the user supplies a video reference, use [Observe](../observe/SKILL.md) before planning or drawing. Check pose changes, foot contact and follow-through. For analysis alone, return the findings and stop. For creation or revision, carry timestamped criteria into the preview and reuse them across skills. Skip extraction for still images and routine verification captures.

For visual polish of an existing result, or if the first preview shows a problem with silhouette, joints or animation, use [Enhance](../enhance/SKILL.md) before delivery. Compare at game scale. Skip this pass for gameplay-only changes or when the approved visuals already meet the brief.

For any new protagonist start with [one-prompt generation](../../docs/generation.md). Follow the visual reference workflow below before drawing. Use cast for a standalone character or play for a scene. Handle the ImageGen request and response exchange yourself. Keep the same actor across poses. Inspect the six side-view clips or eight directional views before submitting. Use the explicit design and skeleton workflow below for existing rigs, approved designs and requests for skeleton validation. Never add a named anatomy or a role-specific asset to the plugin.

For a new Godot or Unity scene with eight-way animation, lighting and parallax follow [Playable worlds](../../docs/play.md). Choose the layout and interactions from the prompt. Use [Animated crossings](../../docs/passage.md) for a requested filmed traversal.

For a new playable scene, a mix of effects or a Godot or Unity scene export, follow [pixel-scene](../pixel-scene/SKILL.md).

For an explicitly rigged character, follow [automatic visual research](../../docs/cast.md#automatic-visual-research) before drawing. Run `node studio.mjs study-cast "PROMPT"`. Use web image search and visually inspect two complementary sources, unless offline or forbidden. Open the selected local lessons too. Turn the observations into specific design changes in the studies file. Do all this yourself. Reuse an approved cast unchanged. Build the directional animations automatically. Read the brief as art direction. Preserve the user's character, palette, important negative constraints and posture. Leave out unrequested props. Use the approved aviator as the benchmark for articulated bipeds and the Coursier for wheel-driven characters and the copper-haired witch for humans. Preserve the subject's own silhouette and outfit.

For a rig, start with the skeleton. Run `cast` with the original prompt and design JSON, then inspect the joint chains, contacts and timing in the review. Inspect the exported poses.png at 1× and play the dressed actor in motion. Correct weak views and regenerate before delivery. Keep the two pupils aimed together, show the ear interiors only from appropriate angles, keep paws planted through contact and bend the toes in flight. Compare the front, both diagonals, profiles and back. When the user requests checkpoints, show the skeleton first, then the dressed actor, then the in-scene view. Wait for approval at each requested checkpoint. Otherwise complete these checks automatically. Reuse the exact same cast for the game and exports. Show a short local animated preview from the generated sheet.

Author a design with joint drawings and motion tracks for any feature the built-in profiles miss. Draw new silhouettes and specific gestures when the prompt calls for them. Do this yourself from the prompt. For anatomy beyond the available joints, author directional frames and a [custom rig](../../docs/characters.md) instead of forcing a familiar body. Inspect the result in motion at game size from all directions and correct weak poses before delivery. Reuse an approved design unchanged across locations.

For Rowan leaving snow tracks, standing beside a giant robot or in focus against a distant castle, build the matching [scene study](../../docs/studies.md).

For Rowan in a playable scene, eight-way running or walking behind trees, run the [field workflow](../../docs/crossing.md) directly. Keep the same head and outfit across every pose. Inspect all eight directions and check the feet and head while crossing a trunk.

Follow the [project workflow](../../docs/workflow.md). For a [rigged character](../../docs/characters.md), use the Marlow example as a format reference. Keep foot contacts, pivots and hand anchors consistent across directions. Check occlusion when equipment crosses the body and review the loop at game speed. Lesson M74 covers foot contact.
