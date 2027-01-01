# Playable worlds in Godot and Unity

Start with what the player should see and do. From one user prompt, choose the scene structure and build it in both native projects. The examples below are regression fixtures. Preserve requested settings, character identity, mechanics, exclusions and perspective. Never fall back to a gallery scene on a failed generation.

For new worlds follow [one-prompt generation](generation.md). The following recipe workflow is for explicit imports or custom navigation.

## Choose a camera and a map

- Run `node studio.mjs play-plan "PROMPT"` from the plugin root. Use the original prompt as data. The layout, cast and lighting guesses are suggestions. For an interior, plan rooms, aisles, exits and counters. For an arena, plan open space around cover. For a winding route, trace its banks. For a vertical climb, plan the vertical axis first. Multiple connected views can share one actor.
- When the plan selects `platformer`, use [side-view platformers](platform.md). Generate both projects with `play`. Test unmodified output and fix generator defects in the plugin source.
- For free movement on a projected ground plane use the workflow below. For other projections or gameplay, choose a matching generator. If one is missing, report the gap. When developing the plugin, implement the controller and camera in reusable exporter templates. A ship needs water movement and steering. For a dialogue close-up, create portraits and staging. A stationary tableau can omit the protagonist entirely. Implement interactions the prompt asks for and verify them in the target engines. Never turn these requests into a walk down a bridge.
- Reuse the motion and material pack where appropriate. For the existing race, effects studies or web compositions see [scene studies](studies.md) and [compositions](scenes.md). Only use [filmed crossings](passage.md) for a requested tracking shot.

## Build a new world

1. Follow [reference research](cast.md#automatic-visual-research). Use the approved character if supplied. For each new humanoid, generate the transparent costume sheet from the supplied reference with ImageGen. Then reference it to generate the matching views sheet. Inspect both at native scale. Keep all eight parts isolated on each sheet. The southeast view uses the original face, the other angles use the turnaround. Keep scarf ends off the torso. For animals or robots use actor cast and a resolved [design](cast.md). For other anatomies build their directional sheets and adapt the pivot and stride.
2. Generate original art with ImageGen from the location brief. Design each composition independently. Keep the player and moving elements off the painting. Create separate transparent art for props, hanging signs, pillars, foliage or other geometry that should move independently. Match every shadow and light to the location. Use original artwork for a new subject even when a keyword matches an example.
3. Create a fresh project outside the plugin. Save the source PNGs with a world.json that you write yourself. Use relative paths. Describe walkable space by measuring the actual floor on the 960 × 540 painting. Each bounds entry is [x, top, bottom]. Solid ellipses use [x, y, radiusX, radiusY]. Solid polygons use vertex pairs. Place the spawn in clear space. Supply a separate sprite and [left, top, width, height] for a prop, or a flat polygon in points to mask a painted object. Depth is the floor y at which the actor passes in front. Independent foreground planes move according to rate. Give them enough bleed for the camera travel of 320 × 180 pixels. Omit near for automatic layers. Set parallax to false to suppress them.

```json
{
  "id":"workshop",
  "layout":"room",
  "landscape":"workshop.png",
  "costume":"outfit.png",
  "views":"turnaround.png",
  "field":{
    "bounds":[[85,200,459],[480,146,497],[874,195,453]],
    "spawn":[256,315],
    "facing":"ne",
    "rocks":[[435,322,47,24]],
    "walls":[[[615,190],[720,190],[720,321],[615,321]]]
  },
  "props":[{"image":"table.png","rect":[371,228,128,112],"depth":323}],
  "near":[{"image":"chains.png","rect":[0,0,1240,450],"rate":1.65}],
  "mist":0.38
}
```

4. For connected locations use a top-level scenes array of objects like this, each with a unique id and optional prompt. On each exit add a door such as `"doors":[{"at":[256,420],"radius":28,"to":"garden"}]`. Give the player a visible doorway or landmark and mention E. Reuse the same costume and views paths throughout. Check exits in both directions. Use [lighting settings](passage.md#direction) to tune lamps, depth and weather. The path parameter only fits a diagonal passage. For other layouts the field defines navigation independently of light.
5. Run `node studio.mjs play NEW_DIR "PROMPT" WORLD.json`. Open the Godot project and Unity's Assets/PixelStudio/Crossing.unity. Check idle, walk and run, including north and south, turns, contacts, near occlusion, lighting, blocked surfaces and any requested actions. Correct defects and re-export into a fresh destination. Show actual captures when possible. Keep editable artwork and the recipe with the projects.

## Example prompts and saved projects

```sh
node studio.mjs play Greenhouse "L’éclaireuse explore la serre aux papillons"
node studio.mjs play Snow "La gardienne du givre sur un aqueduc enneigé"
node studio.mjs play Railway "L’éclaireuse revient à la halte engloutie"
node studio.mjs play Collection "Exploration" docs/world.json
node studio.mjs native EXISTING_PASSAGE passage NEW_DIR
```

For a saved passage with a custom costume, add matching views.png alongside actor.png before exporting. Node alone works with bundled or supplied artwork. Codex handles reference research and original art generation. Both engines use identical sprite and shadow atlases. Two sampled volumetric lighting states blend over time. Lamps, local character tint, drifting mist, foreground and occlusion respond during play. The game renders at 640 × 360. Use arrows to move, Shift to run, E near an exit, Tab for the next location and R to reset.
