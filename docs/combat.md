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

Enemies in platformers hover near ledges and can cross gaps. Eight-way encounters use walkable ground and line-of-sight checks. Opponents turn by mirroring their profile. The controller does not plan detours around obstacles. Multiple species, bespoke attack trees and different equipment sprites need further work. Preserve unsupported details in the report.

Run `node tests/playable.mjs PROJECT NEW_RESULTS` from the source checkout on fresh project copies. Compare damage, kills, shots and each enemy's state and health every tick. Inspect captures from both engines. The scripted traversal exercises a fight and cannot solve every custom encounter.
