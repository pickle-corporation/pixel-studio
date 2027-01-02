---
name: pixel-gallery
description: Open the Pixel Studio gallery, playable scenes or a specific example to compare characters, environments, objects and effects.
---

For a requested comparison with a video reference, use [Observe](../observe/SKILL.md) and compare the same moments at game scale. Keep gallery browsing and analysis read-only. Use [Enhance](../enhance/SKILL.md) only if the user asks to improve an existing result.

For a new playable scene, a mix of effects or a Godot or Unity scene export, follow [pixel-scene](../pixel-scene/SKILL.md).

For playable examples, open `examples/crossing/reviews/index.html` in the generated gallery. Use the [scene guide](../../docs/studies.md) to link directly to the requested principle.

For Night Crossing, open `examples/crossing/reviews/scenes/night.html`. For a user project, open its verified `reviews/index.html`. Use **Auto** and **Run** to show tree depth. See the [field controls](../../docs/crossing.md).

Open the gallery when invoked without arguments. Reuse an existing generated gallery in the workspace when available. Otherwise, from the plugin root two levels above this file, run `node studio.mjs doctor` and `node studio.mjs demo NEW_DIR` with a fresh absolute destination outside the plugin cache.

Open the reported `index.html` and share its path. For a named example, follow the corresponding link from the gallery, including any fragment. See [installation](../../docs/installation.md) for requirements.
