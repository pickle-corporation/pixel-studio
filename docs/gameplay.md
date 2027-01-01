# From the prompt to two playable controllers

Read the entire brief, including exclusions. Keep the requested perspective and the player's goal. Use the proposed gameplay from play-plan as a starting point. For example, “A second wingbeat in midair, followed by a short forward dive. Bring three lights to the gate” could use these rules if the dive is horizontal.

```json
{
  "controller": "platformer",
  "rules": [
    {"trigger":"jump","when":"air","charges":1,"effects":{"lift":310}},
    {"trigger":"press","when":"air","cooldown":0.8,"duration":0.12,"effects":{"boost":440}}
  ],
  "collect": 3
}
```

Include the complete object under gameplay next to the returned PNG paths. One prompt supplies art and behavior. Use the same key at the top level of an offline world recipe. One controller serves the whole project. A host that only returns images gets French and English defaults inferred from the text. Reuse an approved plan when the user asks for visual changes alone.

## Rules

Choose platformer for side-view jumping and eight-way for projected movement. Keep existing directions, collisions, camera and reset controls. Use zero to eight rules. Each rule has a trigger, a condition and numerical effects.

| Trigger | Input |
| --- | --- |
| press | X pressed once |
| action | X held |
| move | Direction held |
| jump | Fresh Space press in midair after edge grace |
| held | Space held |

Use any, air or ground for when. Eight-way movement stays on the ground and uses press, action or move. Hold Shift to run. A burst needs a direction in this mode. Platformers use facing when stationary.

- boost sets speed in pixels per second from 200 to 640. scale multiplies normal movement by 1 to 2.
- Platformers can also use lift for an upward impulse of 80 to 460 pixels per second on an air press or jump. limit caps falling speed at 32 to 440 pixels per second.
- For press or jump, add duration in seconds from 0.02 to 3 for sustained effects. Lift fires once. Optional cooldown runs from activation for 0.05 to 10 seconds. Optional charges allow one to five activations in the air and refill on ground contact. The first charge pool drives the gauge.
- Conditions apply at activation. Timers continue after release. For overlapping effects the last active rule wins. Use at most three decimal places. Never include code, filenames or user strings in rules.
- Optional collect requires one light per selected platform before the gate opens. Use 1 to 13 lights. The planner expands a short course to the next length when it needs extra decks. Lights travel with their decks. Falls keep progress and R clears it. Omit collect for a normal finish.

The standalone parser recognizes common requests such as double or triple jump, dash, sprint, glide and numbered collection. The host can combine effects and specify timing from other wording. For opponents, follow [combat and enemy behavior](combat.md). Describe unsupported parts explicitly, including scripted attack patterns outside the supported phase settings or custom item art. Never substitute a different ability without saying so.

## Check the result

Compare gameplay.json with the brief. Run the generated projects on copies. For the standard double jump and dash probe run `PIXEL_ABILITIES=1 node tests/playable.mjs PROJECT NEW_RESULTS` from the source checkout. Both engines exercise repeated jumps and held X before traversing the route. Compare ability.csv, platform contacts and goal completion. Eight-way captures hold X during the first ten movement ticks. For a route check without extra inputs, omit the variable.
