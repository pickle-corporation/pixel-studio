public sealed class Combat {
    [Serializable] public class Config {
        public int count, hp, power, range, cooldown, enemyHp, damage, speed, sight, reach, windup, recovery;
        public string weapon, behavior, attack;
        public bool required;
    }
    public sealed class Foe {
        public Vector2 pos, home, aim = Vector2.left;
        public int hp, flash, timer, patrol = -1;
        public string state = "patrol";
    }
    public sealed class Shot {
        public Vector2 pos, velocity;
        public float remaining;
        public Foe owner;
        public bool hostile;
    }

    public readonly Config cfg;
    public int hp, hurt, swing, kills;
    public Vector2 aim = Vector2.right;
    public readonly List<Foe> foes = new List<Foe>();
    public readonly List<Shot> shots = new List<Shot>();
    int cooldown;

    public Combat(Config config) {
        cfg = config;
        hp = cfg.hp;
    }

    public void add(Vector2 home) {
        foes.Add(new Foe { pos = home, home = home, hp = cfg.enemyHp });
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
            remaining = owner != null ? cfg.reach : cfg.range
        });
    }

    void Strike(Foe foe) {
        foe.hp = Max(0, foe.hp - cfg.power);
        foe.flash = 8;
        if (foe.hp == 0) {
            kills++;
            foe.state = "dead";
            foe.timer = 0;
        }
    }

    void Hit(bool dodge) {
        if (dodge || hurt > 0) return;
        hp = Max(0, hp - cfg.damage);
        hurt = 45;
    }

    void Attack(Vector2 player, Vector2 facing, Func<Vector2,bool> clear) {
        Foe closest = null;
        float distance = cfg.range;
        foreach (var foe in foes) {
            if (foe.hp == 0) continue;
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
        else if (closest != null) Strike(closest);
    }

    void AdvanceFoe(Foe foe, Vector2 player, bool dodge, Func<Vector2,bool> clear) {
        var delta = player - foe.pos;
        float distance = delta.magnitude;
        if (foe.state == "windup") {
            if (--foe.timer > 0) return;
            if (cfg.attack == "ranged") Shoot(foe.pos, foe.aim, foe);
            else if (distance <= cfg.reach && (distance < 4 || Vector2.Dot(foe.aim, delta) >= distance * .5f) && Visible(foe.pos, player, clear))
                Hit(dodge);
            foe.state = "recover";
            foe.timer = cfg.recovery;
            return;
        }
        if (foe.state == "recover" && --foe.timer > 0) return;
        bool seen = distance <= cfg.sight && Visible(foe.pos, player, clear);
        if (seen && distance <= cfg.reach) {
            if (distance > .001f) foe.aim = delta.normalized;
            foe.state = "windup";
            foe.timer = cfg.windup;
            return;
        }
        foe.state = "patrol";
        if (cfg.behavior == "sentry") {
            if (seen) foe.aim = delta.normalized;
            return;
        }
        var target = foe.home;
        float speed = cfg.speed / 60f;
        float leash = cfg.sight * (cfg.behavior == "hunter" ? 1.5f : 1f);
        if (seen && Vector2.Distance(foe.home, player) <= leash) {
            foe.state = "chase";
            target = player;
        } else if (cfg.behavior == "patrol") {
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
        if (shot.hostile && shot.owner.hp == 0) return false;
        var travel = Vector2.ClampMagnitude(shot.velocity, shot.remaining);
        var next = shot.pos + travel;
        if (!Visible(shot.pos, next, clear)) return false;
        shot.pos = next;
        shot.remaining -= travel.magnitude;
        if (shot.hostile) {
            if (Vector2.Distance(shot.pos, player) <= 11 && Visible(shot.pos, player, clear)) {
                Hit(dodge);
                return false;
            }
        } else {
            foreach (var foe in foes) {
                if (foe.hp > 0 && Vector2.Distance(shot.pos, foe.pos) <= 11 && Visible(shot.pos, foe.pos, clear)) {
                    Strike(foe);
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
        foreach (var foe in foes) foe.flash = Max(0, foe.flash - 1);
        if (fire && cooldown == 0) Attack(player, facing, clear);
        foreach (var foe in foes)
            if (foe.hp > 0) AdvanceFoe(foe, player, dodge, clear);
        for (int i = shots.Count - 1; i >= 0 && hp > 0; i--)
            if (!AdvanceShot(shots[i], player, dodge, clear)) shots.RemoveAt(i);
        if (hp == 0) shots.Clear();
    }
}
