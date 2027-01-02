---
name: pixel-scene
description: Design original scenes and worlds from a prompt. Generate controllers, combat, enemy AI and game mechanics for Godot and Unity, or web scenes with eight-direction animation, lighting, mist and parallax.
---

When the user supplies a video reference, use [Observe](../observe/SKILL.md) before planning or drawing. Check camera movement, action timing and visual cues. For analysis alone, return the findings and stop. For creation or revision, carry timestamped criteria into the preview and reuse them across skills. Skip extraction for still images and routine verification captures.

For visual polish of an existing result, or if the first preview shows a problem with lighting, depth, combat readability or motion, use [Enhance](../enhance/SKILL.md) before delivery. Compare at game scale. Skip this pass for gameplay-only changes or when the approved visuals already meet the brief.

For each new playable world follow [one-prompt generation](../../docs/generation.md) first. Use the original prompt with play, handle all requested ImageGen jobs and return their paths to the waiting process. For Godot and Unity, turn the user's verbs and constraints into [controller rules](../../docs/gameplay.md) in the same response. Review the proposed gameplay against the meaning of the whole prompt. Compose rules even when the automatic vocabulary misses the intent. Check charges, timing and the win condition in both engines. Tell the user which mechanics the rules cannot express. Never ask the user to prepare assets or JSON. Let the brief define the actor, anatomy, setting and perspective. Never match a prompt to a packaged illustration or write a renderer for a particular character. Do not patch generated projects. If generation fails, report the actual problem and retry the affected job.

For every new playable scene, follow [automatic scene effects](../../docs/effects.md#playable-scenes). Choose from the full set of 244 presets when interpreting the prompt, including peaceful worlds. Review the proposed effects against the artwork, refine them in the same host response, then run [Enhance](../enhance/SKILL.md) at game scale in both engines whenever effects are added or changed.

For hostile encounters, follow [combat and enemy behavior](../../docs/combat.md). Infer the hero's weapon, every enemy type and count, and boss tactics and health thresholds from the prompt. Resolve the groups and phases before requesting one sheet per type. Use the [effects catalogue](../pixel-effects/SKILL.md) automatically. Check attackFX against the hero’s weapon, each enemy and each boss phase. Verify charge, strike, impact, damage, phase changes, recovery and exit conditions in both engines. Omit combat and the enemy asset for peaceful scenes.

Check [side-view platformers](../../docs/platform.md) or [playable worlds](../../docs/play.md) in both engines. Use the explicit recipe path for existing worlds, custom navigation or previously approved assets. Reuse an approved passage with native when requested. For a requested filmed traversal follow [animated crossings](../../docs/passage.md).

Build the requested scene directly. Run commands from the plugin root, two levels above this skill. Keep project files outside the plugin.

- For a web composition, follow [Compose a playable scene](../../docs/scenes.md). Translate the request into artwork, walkable ground, a route and effect zones. Use the user's art or Codex ImageGen for new scenery. Fit the layout to the actual painting.
- For one of the [14 gallery scenes](../../docs/studies.md), use its existing ID. With no brief, build the playable examples and open the grid.
- For a scrolling forest with separate trees, use the [field workflow](../../docs/crossing.md).

For each new protagonist in a web composition, apply [automatic visual research](../../docs/cast.md#automatic-visual-research) from the same prompt before drawing. Run study-cast, visually inspect web and local references as described there and generate the reviewed character with cast. Copy the resolved cast from the character project. Keep reference notes outside scene recipes. Draw distinctive features at the joints and give the character a fitting gait. Use the complete cast object as subject in every scene. Reuse an existing approved cast when supplied. For a new character, check its skeleton, silhouette, gaze, paws and secondary motion at native resolution before placing it. Pass the same prompt and resolved design as the subject across locations. Check its motion and silhouette against the scenery.

New compositions choose lighting and drifting mist from the painting and weather. Keep this automatic unless the brief asks for a particular look. Inspect the Atmosphere control at rest and in motion. If the light misses a source, adjust the recipe and rebuild. For a multi-location world, keep the same character across locations and vary silhouettes, terrain and time of day. Follow vertical paths and turns in both directions. Check front, back and three-quarter views when an actor crosses a bridge. Keep unrequested items and pickups out of the shot.

Build and verify the project. Export native projects when requested. Play the route and check the requested interactions in each available target. Fix misplaced effects and blocked paths. Share direct links to the scene and requested projects. Distinguish exported files from engine runs.
