# Playable examples

Choose a row for each requested principle. Run from the plugin root, two levels above the skill. Use a fresh absolute path outside the plugin. Omit IDs to include all 13 examples. Every project also includes Night Crossing. Use `node studio.mjs field NEW_DIR` for the forest alone.

| Scene | ID | Main control | Art slots |
| --- | --- | --- | --- |
| First Light | `pass` | Snow footprints `tracks` | land, pine |
| Last Shift | `titan` | Human beside giant robot `scale` | land, mech, bollard |
| Silvermere | `mirror` | Play the knight in reflective armor `reflection` | forest, ferns |
| Rustwater | `relic` | Rust, scratches and mud `wear` | yard, truck, fence |
| Cloudbreak | `summit` | Fading mountain ridges `haze` | land, crag |
| Ember Pass | `snow` | Campfire against moonlight `contrast` | land, hearth, pines, tent |
| Highwatch | `spire` | Sharp hero, soft castle `focus` | range, ledge |
| Sunken Shrine | `sanctum` | Forest beams and dust `rays` | ruins, ferns |
| The Ironworks | `forge` | Ironworks `bloom` | land, crane, cargo, hearth, chains |
| The Drowned Abbey | `lantern` | Drowned Abbey `vignette` | land, column, ruins, lamp, vines |
| Afterburn Bay | `velocity` | Ride the motorcycle `speed` | bay, bike |
| Glassleaf | `canopy` | Sunlit leaves `leaves` | falls, branch |
| Honeywood | `grove` | Low sun and long shadows `sunset` | woods |

“Show footprints around a campfire with half the usual glow, then a rusty robot.”

```sh
node studio.mjs studies NEW_DIR snow titan
```

For an original composition, use the [scene recipe](scenes.md). For existing projects, edit `studies` in `scenes/crossing.json`. Set strengths from 0 to 1 (default 1). The example needs `"snow": {"bloom": 0.5}`. Snow also supports tracks and vignette, titan supports reflection and wear, spire supports haze and grove supports rays and leaves.

Every scene is playable. Drag or use arrows, WASD or ZQSD. Hold Shift or toggle **Run**. **Auto** follows the local route until you steer.

- In `mirror`, walk the knight through water. Turn sharply to check the cape, blade and reflection.
- In `velocity`, steer up or down. Right accelerates and left brakes. Hold Shift or toggle **Boost**.
- In `grove`, walk left through the puddle. Run back to see a bigger splash.
- In `pass` and `relic`, walk toward the horizon. Check how Rowan and his stride shrink together.

## New artwork

Use Codex ImageGen with the corresponding `viewer/studies/SCENE-SLOT.png` as a framing reference. For the handheld lamp use `examples/outpost/sources/imagegen/lantern.png`. Keep transparency, proportions, horizon and contact points. Separate moving subjects from the background. Match lighting and palette across layers. Save PNGs in the project under `sources/images` and map them by slot, e.g. `"snow": {"art": {"land": "sources/images/frost.png"}}`. Keep the lower 40% of snow clear. Match wheel centers, waterlines and light sources to the animated masks. In `velocity`, keep the seat and handlebars in place. The viewer draws the upper body and helmet. The knight is procedural. Remove `mirror.art.knight` from older scene settings. In `relic`, check the garage doorway, truck roof and distant cars against the same horizon.

## Review

```sh
node studio.mjs build NEW_DIR
node studio.mjs verify NEW_DIR
```

Open `reviews/index.html`. Compare Before and After while paused, then play and drag or walk. Check foreground and background parallax, lighting, mist or smoke, reflections and particles against Night Crossing. Fix gaps and rerun. Reset restores the requested settings. Share the grid and direct links such as `reviews/scenes/pass.html#tracks`.

## Export

Run `node studio.mjs native NEW_DIR crossing DEST` for all selected scenes and Night Crossing. Use a fresh destination. Replace `crossing` with a scene ID for a single location, or `night` for the forest. See [native controls](native.md).

The engines use pose atlases for the knight and rider. The viewer animates them procedurally. Custom bike sprites apply to the web preview only. Check both engines before promising a visual match.
