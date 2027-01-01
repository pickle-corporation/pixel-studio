class Combat:
    class Foe:
        var pos: Vector2
        var home: Vector2
        var aim := Vector2.LEFT
        var hp: int
        var flash := 0
        var state := "patrol"
        var timer := 0
        var patrol := -1

    class Shot:
        var pos: Vector2
        var velocity: Vector2
        var remaining: float
        var owner: Foe
        var hostile: bool

    var cfg: Dictionary
    var hp: int
    var hurt := 0
    var swing := 0
    var kills := 0
    var aim := Vector2.RIGHT
    var foes: Array[Foe] = []
    var shots: Array[Shot] = []
    var cooldown := 0

    func _init(config: Dictionary):
        cfg = config
        hp = int(cfg.hp)

    func add(home: Vector2):
        var foe := Foe.new()
        foe.pos = home
        foe.home = home
        foe.hp = int(cfg.enemyHp)
        foes.append(foe)

    func visible(a: Vector2, b: Vector2, clear: Callable) -> bool:
        var n := maxi(1, ceili(a.distance_to(b) / 3.0))
        for i in range(1, n + 1):
            if not clear.call(a.lerp(b, float(i) / n)): return false
        return true

    func shoot(start: Vector2, direction: Vector2, owner: Foe):
        var shot := Shot.new()
        shot.pos = start
        shot.owner = owner
        shot.hostile = owner != null
        shot.velocity = direction * (3.0 if shot.hostile else 6.0)
        shot.remaining = cfg.reach if shot.hostile else cfg.range
        shots.append(shot)

    func strike(foe: Foe):
        foe.hp = maxi(0, foe.hp - int(cfg.power))
        foe.flash = 8
        if foe.hp == 0:
            kills += 1
            foe.state = "dead"
            foe.timer = 0

    func hit(dodge: bool):
        if dodge or hurt > 0: return
        hp = maxi(0, hp - int(cfg.damage))
        hurt = 45

    func attack(player: Vector2, facing: Vector2, clear: Callable):
        var closest: Foe
        var distance := float(cfg.range)
        for foe in foes:
            if foe.hp == 0: continue
            var d := player.distance_to(foe.pos)
            if d <= distance and visible(player, foe.pos, clear):
                closest = foe
                distance = d
        aim = facing.normalized() if facing != Vector2.ZERO else Vector2.RIGHT
        if closest and distance > 0.001: aim = player.direction_to(closest.pos)
        swing = 10
        cooldown = int(cfg.cooldown)
        if cfg.weapon == "ranged": shoot(player, aim, null)
        elif closest: strike(closest)

    func advance_foe(foe: Foe, player: Vector2, dodge: bool, clear: Callable):
        var delta := player - foe.pos
        var distance := delta.length()
        if foe.state == "windup":
            foe.timer -= 1
            if foe.timer > 0: return
            if cfg.attack == "ranged":
                shoot(foe.pos, foe.aim, foe)
            elif distance <= cfg.reach and (distance < 4 or foe.aim.dot(delta) >= distance * 0.5) and visible(foe.pos, player, clear):
                hit(dodge)
            foe.state = "recover"
            foe.timer = int(cfg.recovery)
            return
        if foe.state == "recover":
            foe.timer -= 1
            if foe.timer > 0: return
        var seen: bool = distance <= cfg.sight and visible(foe.pos, player, clear)
        if seen and distance <= cfg.reach:
            if distance > 0.001: foe.aim = delta.normalized()
            foe.state = "windup"
            foe.timer = int(cfg.windup)
            return
        foe.state = "patrol"
        if cfg.behavior == "sentry":
            if seen: foe.aim = delta.normalized()
            return
        var target := foe.home
        var speed := float(cfg.speed) / 60.0
        var leash := float(cfg.sight) * (1.5 if cfg.behavior == "hunter" else 1.0)
        if seen and foe.home.distance_to(player) <= leash:
            foe.state = "chase"
            target = player
        elif cfg.behavior == "patrol":
            target.x += 28 * foe.patrol
            speed *= 0.5
            if foe.pos.distance_to(target) < 1: foe.patrol *= -1
        var next := foe.pos.move_toward(target, speed)
        if next == foe.pos: return
        if visible(foe.pos, next, clear):
            foe.aim = foe.pos.direction_to(next)
            foe.pos = next
        else:
            foe.patrol *= -1

    func advance_shot(shot: Shot, player: Vector2, dodge: bool, clear: Callable) -> bool:
        if shot.hostile and shot.owner.hp == 0: return false
        var travel := shot.velocity.limit_length(shot.remaining)
        var next := shot.pos + travel
        if not visible(shot.pos, next, clear): return false
        shot.pos = next
        shot.remaining -= travel.length()
        if shot.hostile:
            if shot.pos.distance_to(player) <= 11 and visible(shot.pos, player, clear):
                hit(dodge)
                return false
        else:
            for foe in foes:
                if foe.hp > 0 and shot.pos.distance_to(foe.pos) <= 11 and visible(shot.pos, foe.pos, clear):
                    strike(foe)
                    return false
        return shot.remaining > 0.001

    func step(player: Vector2, facing: Vector2, fire: bool, dodge: bool, clear: Callable):
        if hp == 0: return
        hurt = maxi(0, hurt - 1)
        swing = maxi(0, swing - 1)
        cooldown = maxi(0, cooldown - 1)
        for foe in foes: foe.flash = maxi(0, foe.flash - 1)
        if fire and cooldown == 0: attack(player, facing, clear)
        for foe in foes:
            if foe.hp > 0: advance_foe(foe, player, dodge, clear)
        for i in range(shots.size() - 1, -1, -1):
            if hp == 0: break
            if not advance_shot(shots[i], player, dodge, clear): shots.remove_at(i)
        if hp == 0: shots.clear()
