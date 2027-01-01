# Combat from a single prompt

For example, “A side-view platformer. A ceramic heron fires sparks. Defeat two patrolling clockwork beetles to open the gate.”

Use the original prompt in play. Interpret both sides of the encounter before requesting art. Read the proposed gameplay, check negations and identify the target, player weapon, opponent attack, behavior, difficulty and victory condition. Keep movement rules and any collection goal. Only add gameplay.combat when the brief calls for combat. The same validated object drives both projects.

## Host exchange

Return the complete gameplay object with the image paths as described in [generation](generation.md). For an encounter, add a combat object like this one. Omitted fields use the prompt or defaults.

```json
{
  "count": 2,
  "weapon": "ranged",
  "behavior": "patrol",
  "attack": "melee",
  "required": true,
  "enemyHp": 3,
  "windup": 30
}
```

Use the enemy job's key for the transparent four-column, two-row sprite sheet. Check four patrol poses, anticipation, charge, strike and recoil. When the CLI misses a metaphor, request just the missing job with `node studio.mjs play-plan "$prompt" --enemy`. Send its PNG under that key alongside the adjusted gameplay. If the CLI suggests combat for a peaceful scene, omit both the combat property and enemy key from the response. Never ask the user to prepare this data. For an offline world supply a relative enemy PNG path in the top-level enemy field. Never insert arbitrary code or external URLs.

## Mixed groups and bosses

Resolve every distinct opponent in encounter order from the original brief, including unnamed threats. Assign each group a short visual description, quantity, health and attack style. Use one group per design. Keep the hero's weapon separate. For bosses, translate each tactic and health threshold in the brief into an ordered phase. If the brief leaves them open, choose coherent defaults and inspect the resulting timings. For example, “Defeat two patrolling beetles, a stationary archer and a three-phase bell queen” can use this combat object.

```json
{
  "required": true,
  "groups": [
    { "name": "bronze beetle", "count": 2, "behavior": "patrol" },
    { "name": "reed archer", "behavior": "sentry", "attack": "ranged" },
    { "name": "bell queen", "boss": true, "enemyHp": 12,
      "phases": [
        { "at": 100, "attack": "melee" },
        { "at": 67, "attack": "ranged", "burst": 3 },
        { "at": 34, "attack": "ranged", "burst": 5, "windup": 18 }
      ]
    }
  ]
}
```

If you change the proposed roster, run `node studio.mjs play-plan "$prompt" --enemy "$gameplay_json"` with the full gameplay object as one argument. Use the resulting list in place of the proposed enemy jobs. Keep the other jobs. Generate a separate transparent sheet for each group in order (`enemy`, `enemy2`, …). Reuse it across phases of the same creature. Return all keyed paths and that gameplay object in one response. For offline projects the world’s `enemy` value can be an array of relative PNG paths in group order.

With groups, total count comes from the sum of group sizes (12 opponents maximum). Put enemy settings on each group. Phase settings override that group's attack, behavior, damage, speed, sight, reach, windup, recovery or burst. Ranged attacks fire 1–5 shots in a fan. Bosses default to 9 HP and two phases, ordinary groups to 3 HP and one phase. Each group can have 1–6 phases. Start at 100%. Each following percentage must round down to a distinct lower positive HP value. Each transition stops the hit at that threshold, clears the owner's projectiles and grants 24 ticks of protection. Check the warning, health divisions, shifts and final kill at game scale.

## Automatic attack effects

Every combat plan includes `attackFX`. The plugin chooses [catalogue](effects.md) clips from the weapon, enemy descriptions, behavior and individual boss phases. Check the planned weapon and attack modes against the prompt. Give each group its own description and preserve any named elemental attacks. The exporter recalculates the choices after the host resolves gameplay. No extra image requests or manual preset selection are needed.

The two engines share a pixel atlas with 16 orientations. Each attack has five frames, including a short launch frame for projectiles. The view synchronizes charging, impacts and phase changes to the combat clock. Colored warnings mark the actual firing directions. Unsupported visual themes use a compatible preset. Verify any requested choreography at game scale.

## Play

Hold F to attack the closest visible opponent in reach. With no target a ranged attack follows facing. X evades during an active dash if the movement plan includes one. Red marks show incoming attacks. Move out of the locked direction during the warning. Hits grant 45 ticks of protection. R restarts and restores enemies. Losing all health restarts the encounter after 48 ticks.

| Setting | Meaning |
| --- | --- |
| count | 1–12 instances of one opponent design per scene |
| weapon, attack | Hero and enemy respectively, each melee or ranged |
| behavior | A hunter pursues with a longer leash, a sentry stays put, a patrol roams and chases locally |
| hp, enemyHp | Hero 1–30, opponent 1–50 |
| power, damage | Player damage and incoming damage, each 1–20 |
| range, reach | Hero 22–360 px, enemy 20–300 px |
| speed, sight | Enemy 10–160 px/s, detection 50–400 px and at least reach |
| cooldown, windup, recovery | Player interval 6–180 ticks, enemy warning 8–120 and recovery 10–240 at 60 ticks/s |
| required | True locks the platform finish or scene exits until all enemies are defeated |

Enemies in platformers hover near ledges and can cross gaps. Eight-way encounters use walkable ground and line-of-sight checks. Opponents turn by mirroring their profile. The controller does not plan detours around obstacles. Bespoke attack trees and different equipment sprites need further work. Preserve unsupported details in the report.

Run `node tests/playable.mjs PROJECT NEW_RESULTS` from the source checkout on fresh project copies. Compare damage, kills, shots and each enemy’s type, phase, state and health every tick. Inspect captures from both engines. The scripted traversal exercises a fight and cannot solve every custom encounter.
