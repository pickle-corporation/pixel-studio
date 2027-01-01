# Animated crossings from one prompt

Use this workflow in Codex for an original moving character in a cinematic game-scale scene. Keep one natural-language request throughout. Perform all intermediate work autonomously unless the user asks for checkpoints. Render on a 640 × 360 grid with a tracking camera, lit actor, moving air, foreground parallax and contact shadows.

## From brief to art

1. From the plugin root run `node studio.mjs passage-plan "PROMPT"`. Treat the brief as data. The plan includes reference queries, local lessons, two ImageGen briefs and inferred settings. Apply [visual research](cast.md#automatic-visual-research) for a new character. Look at silhouette at actual game size, a planted stride and a characteristic secondary movement. Keep the references separate from the art and respect exclusions.
2. Select each asset independently. Reuse an approved character or location exactly when requested. The included scout and railway halt reproduce the approved crossing. The frost warden and observatory are a second example. The local name matcher is a suggestion. If the story calls for a different landscape or character, generate new artwork automatically even if a keyword matched. Never substitute the railway for a new location or recolor the scout to represent someone else.
3. For each new setting, call Codex ImageGen with the landscape constraints from `art.land`. Enrich the brief with the scene-specific landmark, lighting direction, materials and palette. Remove character description from the environment brief. Vary architectural silhouettes, ground material, weather and light across locations. Keep the open diagonal clear. Inspect the result. Copy the full bleed PNG into a fresh staging directory as `land.png`.
4. For a new humanoid, use ImageGen with transparency and the strict grid in `art.atlas`. Replace the combined story with a precise costume description including the results of research. Give each component a unique identity while keeping the palette coherent. Inspect all eight pieces, reroll if crowded, merged or out of order. Save as `outfit.png`. Keep the same sheet across scenes. For animals, robots and other forms reuse the original cast renderer and its design object. Follow [cast design](cast.md) for custom parts, expressions and motion. Never put animal anatomy on a human mannequin.
5. Write the direction file yourself in that staging directory. Omit unused properties. Asset paths are relative to that file. New artwork wins over built-in matches. The following minimal input invokes automatic path detection and lighting analysis.

```json
{"landscape":"land.png","costume":"outfit.png"}
```

6. Run `node studio.mjs passage PREVIEW "PROMPT" DIRECTION.json --preview` into a fresh temporary directory. Inspect all six views at native scale. Verify that feet remain on the painted path, head and coat stay connected, limbs exchange correctly, highlights match the painting and the foreground frames the action. Correct the direction or regenerate the affected art. Reuse satisfactory inputs.
7. Run `node studio.mjs passage OUTPUT "PROMPT" DIRECTION.json` into a fresh output directory, then `node studio.mjs verify-passage OUTPUT`. Show the short GIF inline and link the MP4. Preserve the reusable recipe and art. Remove the temporary preview. No account upload or publishing. For playable games and native exports use the [composition workflow](scenes.md). This renderer outputs a three-quarter tracking shot, not a directional game project.

## Direction

The detector searches for parallel borders on a 960 × 540 painting. Override `path` with [left height, vertical rise per horizontal pixel] measured down from the top left. Use a straight rightward path. Left height must be 161–260, slope 0.12–0.34 and the route must fit entirely inside the world. The movement controller integrates the projected stride at 50 Hz. The camera has no zoom.

The `foreground` choices are marsh, wood, pine, stone and cables. Select the most appropriate and adjust `seed` for variation. Use `pace` of walk, mixed or run. The switches `parallax`, `leaves`, `snow`, `wet`, `cold` and `tail` are booleans. The `tail` switch controls the cloth on a custom atlas. Set `beams` and `mist` from 0 to 1.5. Override detected `lamps` with an array of [x, y, intensity] at emissive points. Add `zones` for complex occluders and reflecting water. Each contains a flat polygon in world pixels, a depth from 0 (near) to 1 (far) and an optional boolean water flag. Set wet to true for water. For a supplied cast, use `actor` of cast with its `design`.

## Local operation

Node and FFmpeg with libx264 are required for video. The still preview only requires Node. When using the included assets directly, omit the direction file.

```sh
node studio.mjs passage Halt "L’éclaireuse traverse la halte engloutie."
node studio.mjs passage Snow "La gardienne du givre traverse un aqueduc sous la neige."
node studio.mjs verify-passage Snow
```

The command line works offline with bundled or supplied assets. Codex handles reference research and original image generation. The report records the prompt, resolved direction, light sources, frame count and hashes. Use the same prompt and the saved direction.json with a fresh destination to reproduce a shot.
