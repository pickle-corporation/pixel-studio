public sealed class Combat {
    [Serializable] public class Config {
        public int count, hp, power, range, cooldown, enemyHp, damage, speed, sight, reach, windup, recovery;
        public string weapon, behavior, attack;
        public bool required;
        public Group[] groups;
    }
    [Serializable] public class Group {
        public string name;
        public int count, enemyHp;
        public bool boss;
        public Phase[] phases;
    }
    [Serializable] public class Phase {
        public int at, damage, speed, sight, reach, windup, recovery, burst;
        public string behavior, attack;
    }
    public sealed class Foe {
        public Vector2 pos, home, aim = Vector2.left;
        public int hp, flash, timer, patrol = -1;
        public int kind, phase, shift;
        public Group profile;
        public Phase tuning => profile.phases[phase];
        public string state = "patrol";
    }
    public sealed class Shot {
        public Vector2 pos, velocity;
        public float remaining;
        public Foe owner;
        public bool hostile;
        public int damage;
    }

    readonly Group[] groups;
    public readonly Config cfg;
    public int hp, hurt, swing, kills;
    public Vector2 aim = Vector2.right;
    public readonly List<Foe> foes = new List<Foe>();
    public readonly List<Shot> shots = new List<Shot>();
    int cooldown;

    public Combat(Config config) {
        cfg = config;
        hp = cfg.hp;
        groups = config.groups;
        if (groups == null || groups.Length == 0) {
            var legacy = new Phase {
                at = 100, burst = 1, attack = cfg.attack, behavior = cfg.behavior, damage = cfg.damage,
                speed = cfg.speed, sight = cfg.sight, reach = cfg.reach, windup = cfg.windup, recovery = cfg.recovery
            };
            groups = new[] { new Group { count = cfg.count, enemyHp = cfg.enemyHp, phases = new[] { legacy } } };
        }
    }

    public void add(Vector2 home) {
        int index = foes.Count, kind = 0;
        while (index >= groups[kind].count) {
            index -= groups[kind].count;
            kind++;
        }
        var profile = groups[kind];
        foes.Add(new Foe { pos = home, home = home, hp = profile.enemyHp, kind = kind, profile = profile });
    }

    static bool Visible(Vector2 a, Vector2 b, Func<Vector2,bool> clear) {
        int n = Max(1, CeilToInt(Vector2.Distance(a, b) / 3f));
        for (int i = 1; i <= n; i++)
            if (!clear(Vector2.Lerp(a, b, (float)i / n))) return false;
        return true;
    }

    void Shoot(Vector2 start, Vector2 direction, Foe owner) {
        shots.Add(new Shot {
            pos = start, owner = owner, hostile = owner != null,
            velocity = direction * (owner != null ? 3f : 6f),
            remaining = owner != null ? owner.tuning.reach : cfg.range,
            damage = owner != null ? owner.tuning.damage : cfg.power
        });
    }

    void Strike(Foe foe, int damage) {
        if (foe.shift > 0 || foe.hp == 0) return;
        foe.hp = Max(0, foe.hp - damage);
        foe.flash = 8;
        var phases = foe.profile.phases;
        if (foe.phase + 1 < phases.Length) {
            int threshold = foe.profile.enemyHp * phases[foe.phase + 1].at / 100;
            if (foe.hp <= threshold) {
                foe.hp = threshold;
                foe.phase++;
                foe.state = "shift";
                foe.timer = 0;
                foe.shift = 24;
                return;
            }
        }
        if (foe.hp == 0) {
            kills++;
            foe.state = "dead";
            foe.timer = 0;
        }
    }

    void Hit(bool dodge, int damage) {
        if (dodge || hurt > 0) return;
        hp = Max(0, hp - damage);
        hurt = 45;
    }

    void Attack(Vector2 player, Vector2 facing, Func<Vector2,bool> clear) {
        Foe closest = null;
        float distance = cfg.range;
        foreach (var foe in foes) {
            if (foe.hp == 0 || foe.shift > 0) continue;
            float d = Vector2.Distance(player, foe.pos);
            if (d <= distance && Visible(player, foe.pos, clear)) {
                closest = foe;
                distance = d;
            }
        }
        aim = facing != Vector2.zero ? facing.normalized : Vector2.right;
        if (closest != null && distance > .001f) aim = (closest.pos - player).normalized;
        swing = 10;
        cooldown = cfg.cooldown;
        if (cfg.weapon == "ranged") Shoot(player, aim, null);
        else if (closest != null) Strike(closest, cfg.power);
    }

    void AdvanceFoe(Foe foe, Vector2 player, bool dodge, Func<Vector2,bool> clear) {
        if (foe.shift > 0) return;
        var stats = foe.tuning;
        var delta = player - foe.pos;
        float distance = delta.magnitude;
        if (foe.state == "windup") {
            if (--foe.timer > 0) return;
            if (stats.attack == "ranged") {
                for (int i = 0; i < stats.burst; i++) {
                    float angle = (i - (stats.burst - 1) * .5f) * 14 * Deg2Rad;
                    Vector2 dir = foe.aim * Cos(angle) + new Vector2(-foe.aim.y, foe.aim.x) * Sin(angle);
                    Shoot(foe.pos, dir, foe);
                }
            } else if (distance <= stats.reach && (distance < 4 || Vector2.Dot(foe.aim, delta) >= distance * .5f) && Visible(foe.pos, player, clear))
                Hit(dodge, stats.damage);
            foe.state = "recover";
            foe.timer = stats.recovery;
            return;
        }
        if (foe.state == "recover" && --foe.timer > 0) return;
        bool seen = distance <= stats.sight && Visible(foe.pos, player, clear);
        if (seen && distance <= stats.reach) {
            if (distance > .001f) foe.aim = delta.normalized;
            foe.state = "windup";
            foe.timer = stats.windup;
            return;
        }
        foe.state = "patrol";
        if (stats.behavior == "sentry") {
            if (seen) foe.aim = delta.normalized;
            return;
        }
        var target = foe.home;
        float speed = stats.speed / 60f;
        float leash = stats.sight * (stats.behavior == "hunter" ? 1.5f : 1f);
        if (seen && Vector2.Distance(foe.home, player) <= leash) {
            foe.state = "chase";
            target = player;
        } else if (stats.behavior == "patrol") {
            target.x += 28 * foe.patrol;
            speed *= .5f;
            if (Vector2.Distance(foe.pos, target) < 1) foe.patrol *= -1;
        }
        var next = Vector2.MoveTowards(foe.pos, target, speed);
        if (next == foe.pos) return;
        if (Visible(foe.pos, next, clear)) {
            foe.aim = (next - foe.pos).normalized;
            foe.pos = next;
        } else foe.patrol *= -1;
    }

    bool AdvanceShot(Shot shot, Vector2 player, bool dodge, Func<Vector2,bool> clear) {
        if (shot.hostile && (shot.owner.hp == 0 || shot.owner.shift > 0)) return false;
        var travel = Vector2.ClampMagnitude(shot.velocity, shot.remaining);
        var next = shot.pos + travel;
        if (!Visible(shot.pos, next, clear)) return false;
        shot.pos = next;
        shot.remaining -= travel.magnitude;
        if (shot.hostile) {
            if (Vector2.Distance(shot.pos, player) <= 11 && Visible(shot.pos, player, clear)) {
                Hit(dodge, shot.damage);
                return false;
            }
        } else {
            foreach (var foe in foes) {
                if (foe.hp > 0 && Vector2.Distance(shot.pos, foe.pos) <= 11 && Visible(shot.pos, foe.pos, clear)) {
                    Strike(foe, shot.damage);
                    return false;
                }
            }
        }
        return shot.remaining > .001f;
    }

    public void step(Vector2 player, Vector2 facing, bool fire, bool dodge, Func<Vector2,bool> clear) {
        if (hp == 0) return;
        hurt = Max(0, hurt - 1);
        swing = Max(0, swing - 1);
        cooldown = Max(0, cooldown - 1);
        foreach (var foe in foes) {
            foe.flash = Max(0, foe.flash - 1);
            foe.shift = Max(0, foe.shift - 1);
        }
        if (fire && cooldown == 0) Attack(player, facing, clear);
        foreach (var foe in foes)
            if (foe.hp > 0) AdvanceFoe(foe, player, dodge, clear);
        for (int i = shots.Count - 1; i >= 0 && hp > 0; i--)
            if (!AdvanceShot(shots[i], player, dodge, clear)) shots.RemoveAt(i);
        if (hp == 0) shots.Clear();
        shots.RemoveAll(s => s.hostile && (s.owner.shift > 0 || s.owner.hp == 0));
    }
}
