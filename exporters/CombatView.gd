var battle: Combat
var defeat_ticks := 0

func begin_battle(data: Dictionary):
    battle = null
    defeat_ticks = 0
    if not data.has("combat"): return
    battle = Combat.new(data.combat)
    for p in data.enemies: battle.add(Vector2(p.x,p.y))
    read_texture("enemy")

func unlocked() -> bool:
    return not battle or (battle.hp > 0 and (not battle.cfg.required or battle.kills == battle.foes.size()))

func flash_color() -> Color:
    return Color(1,.4,.35) if battle and battle.hurt > 0 and battle.hurt % 8 < 4 else Color.WHITE

func spark(p: Vector2, width: float, color: Color):
    draw_rect(Rect2((p-Vector2.ONE*width*.5).round(),Vector2.ONE*width),color)

func flare(p: Vector2, size: float, color: Color):
    draw_texture_rect(textures.glow,Rect2(p-Vector2.ONE*size*.5,Vector2.ONE*size),false,color)

func draw_battle(cam: Vector2, player: Vector2, seconds: float, factor: float):
    if not battle: return
    var cfg := battle.cfg
    var cyan := Color("71eaff")
    var red := Color("ff5348")
    var ivory := Color("fff3c4")
    for foe in battle.foes:
        var p := (foe.pos-cam).round()
        var center := p-Vector2(0,20*factor)
        if foe.hp<=0:
            if foe.flash>0:
                for i in 12:
                    spark(center+Vector2.from_angle(i*2.4)*(10-foe.flash)*(2+i%3),2,ivory if i%2 else red)
            continue
        var pose := int(seconds*10)%4
        if foe.state=="windup":
            pose=4 if foe.timer>cfg.windup*.5 else 5
            flare(center,68*factor,Color(1,.25,.08,.92))
            for i in 6:
                spark(center+foe.aim*(i+1)*minf(cfg.reach,100)/6,3,ivory if i%2 else red)
        elif foe.state=="recover" and foe.timer>cfg.recovery-9:
            pose=6
            p+=foe.aim*6
        if foe.flash>0: pose=7
        draw_set_transform(p.round(),0,Vector2(-factor if foe.aim.x<0 else factor,factor))
        draw_texture_rect_region(textures.enemy,Rect2(-32,-50,64,56),Rect2(pose%4*64,floori(pose/4.0)*56,64,56),Color(1,.45,.4) if foe.flash>3 else Color.WHITE)
        draw_set_transform(Vector2.ZERO)
        var bar := (p-Vector2(12,48*factor)).round()
        draw_rect(Rect2(bar,Vector2(24,4)),Color("211430"))
        draw_rect(Rect2(bar+Vector2.ONE,Vector2(roundf(22.0*foe.hp/cfg.enemyHp),2)),red if pose==5 else Color("ffb55e"))
    for shot in battle.shots:
        var p := shot.pos-cam-Vector2(0,19*factor)
        var tint := red if shot.hostile else cyan
        flare(p,36,tint)
        for i in 4: spark(p-shot.velocity*i*.7,6-i,tint)
        spark(p,4,Color.WHITE)
    if battle.swing>0:
        var hand := player-cam-Vector2(0,19*factor)
        if cfg.weapon=="melee":
            for i in 19:
                var a := i*.075-1.6+(10-battle.swing)*.17
                spark(hand+battle.aim.rotated(a)*cfg.range*.85,2+floorf(i/6.0),cyan if i<9 else ivory)
        else:
            flare(hand+battle.aim*20,24,Color(.4,.96,1,battle.swing*.1))

func battle_hud(width: int):
    if not battle: return
    var dark := Color("211430")
    draw_rect(Rect2(11,23,56,7),dark)
    draw_rect(Rect2(13,25,roundf(52.0*battle.hp/battle.cfg.hp),3),Color("ff6870") if battle.hurt<35 else Color.WHITE)
    for i in battle.foes.size():
        spark(Vector2(width-16-i*8,26),7,dark)
        spark(Vector2(width-16-i*8,26),3,Color("80ffdc") if i<battle.kills else Color("ff9460"))

func combat_row() -> String:
    var columns := PackedStringArray([str(battle.hp),str(battle.kills),str(battle.shots.size())])
    for foe in battle.foes:
        columns.append(foe.state)
        columns.append(str(foe.hp))
    return ",".join(columns)
