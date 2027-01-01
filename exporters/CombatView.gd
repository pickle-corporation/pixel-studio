var battle: Combat
var attack_fx: Dictionary
var defeat_ticks := 0

func begin_battle(data: Dictionary):
    battle = null
    defeat_ticks = 0
    if not data.has("combat"): return
    attack_fx = data.attackFX
    read_texture("attacks")
    battle = Combat.new(data.combat)
    for p in data.enemies: battle.add(Vector2(p.x,p.y))
    for i in battle.groups.size():
        read_texture(enemy_key(i))

func enemy_key(index: int) -> String:
    return "enemy" if index==0 else "enemy"+str(index+1)

func unlocked() -> bool:
    return not battle or (battle.hp > 0 and (not battle.cfg.required or battle.kills == battle.foes.size()))

func flash_color() -> Color:
    return Color(1,.4,.35) if battle and battle.hurt > 0 and battle.hurt % 8 < 4 else Color.WHITE

func spark(p: Vector2, width: float, color: Color):
    draw_rect(Rect2((p-Vector2.ONE*width*.5).round(),Vector2.ONE*width),color)

func flare(p: Vector2, size: float, color: Color):
    draw_texture_rect(textures.glow,Rect2(p-Vector2.ONE*size*.5,Vector2.ONE*size),false,color)

func attack_column(direction: Vector2) -> int:
    return floori(direction.angle()*16/TAU+.5) & 15

func attack_frame(p: Vector2, column: int, row: int, factor: float, opacity: float = 1.0):
    var side := roundf(32*factor)*2
    var dest := Rect2(p.round()-Vector2.ONE*side*.5,Vector2.ONE*side)
    draw_texture_rect_region(textures.attacks,dest,Rect2(column*64,row*64,64,64),Color(1,1,1,opacity))

func foe_attack_row(foe: Combat.Foe) -> int:
    return int(attack_fx.foes[foe.kind].phases[foe.phase])

func draw_slash(origin: Vector2, aim: Vector2, row: int, reach: float):
    var radius:=reach*.85
    var offset:=maxf(0,radius-65)
    attack_frame(origin+aim*offset,attack_column(aim),row,(radius-offset)/26)

func draw_battle(cam: Vector2, player: Vector2, seconds: float, factor: float):
    if not battle: return
    var cfg := battle.cfg
    var height_offset := Vector2(0,19*factor)
    var hand := player-cam-height_offset
    var cyan := Color("71eaff")
    var red := Color("ff5348")
    var ivory := Color("fff3c4")
    for foe in battle.foes:
        var p := (foe.pos-cam).round()
        var size:=2 if foe.profile.boss else 1
        var center := p-Vector2(0,20*size*factor)
        var accent:=Color("ffbf54") if foe.phase==0 else (Color("e587ff") if foe.phase%2 else Color("ff583e"))
        var origin := p-height_offset
        var impact := origin+Vector2((-17 if player.x<foe.pos.x else 17)*factor,0) if foe.profile.boss else center
        if foe.hp<=0:
            if foe.flash>0:
                attack_frame(impact,8-foe.flash,11,factor)
                for i in 12:
                    spark(center+Vector2.from_angle(i*2.4)*(10-foe.flash)*(2+i%3),2,ivory if i%2 else red)
            continue
        var pose := int(seconds*10)%4
        if foe.state=="windup":
            pose=4 if foe.timer>foe.tuning.windup*.5 else 5
            flare(center,68*factor,Color(1,.25,.08,.92))

        elif foe.state=="recover" and foe.timer>foe.tuning.recovery-9:
            pose=6
            p+=foe.aim*6
        if foe.flash>0: pose=7
        if foe.shift>0:
            pose=5
            flare(center,128,accent)
            var burst_frame:=floori((24-foe.shift)*16/24.0)
            attack_frame(center,burst_frame,12,(2.8 if foe.profile.boss else 1.7)*factor)
        draw_set_transform(p.round(),0,Vector2(-factor if foe.aim.x<0 else factor,factor))
        draw_texture_rect_region(textures[enemy_key(foe.kind)],Rect2(-32*size,-50*size,64*size,56*size),Rect2(pose%4*64*size,floori(pose/4.0)*56*size,64*size,56*size),Color(1,.45,.4) if foe.flash>3 else Color.WHITE)
        draw_set_transform(Vector2.ZERO)
        if foe.state=="windup":
            var windup:=float(foe.tuning.windup)
            var charge:=(windup-foe.timer)/windup
            var burst:=int(foe.tuning.burst)
            var reach:=minf(foe.tuning.reach,100)
            for lane in burst:
                var ray:=foe.aim.rotated(deg_to_rad((lane-(burst-1)*.5)*14))
                var column:=attack_column(ray)
                for i in 5:
                    var spot:=origin+ray*reach*(i+1)/5.0
                    var pulse:=maxf(0,1-absf(i-charge*4)*.6)
                    attack_frame(spot,column,0,factor,.58+.22*charge+.2*pulse)
            attack_frame(origin+foe.aim*14*factor*size,attack_column(foe.aim),1+floori(5*(windup-foe.timer)/windup),factor)
        elif foe.state=="recover" and foe.tuning.attack=="melee":
            var age:=int(foe.tuning.recovery)-foe.timer
            if age<10:
                draw_slash(origin,foe.aim,foe_attack_row(foe)+(age>>1),foe.tuning.reach)
        if foe.flash>0:
            attack_frame(impact,8-foe.flash,11,factor)
        var w:=78 if foe.profile.boss else 22
        var bar:=(p-Vector2(w*.5,48*size*factor)).round()
        bar.y=maxf(8,bar.y)
        var h:=4 if foe.profile.boss else 2
        var dark:=Color("211430")
        draw_rect(Rect2(bar-Vector2.ONE,Vector2(w+2,h+2)),dark)
        draw_rect(Rect2(bar,Vector2(roundf(float(w)*foe.hp/foe.profile.enemyHp),h)),ivory if foe.shift>0 else accent)
        for k in range(1,foe.profile.phases.size()):
            var mark:=floorf(foe.profile.phases[k].at*foe.profile.enemyHp/100.0)
            draw_rect(Rect2(bar+Vector2(roundf(w*mark/foe.profile.enemyHp)-1,-1),Vector2(2,h+2)),dark)
    var flight:=floori(roundi(seconds*60)/3.0)%4
    for shot in battle.shots:
        var p := shot.pos-cam-height_offset
        flare(p,36*factor,red if shot.hostile else cyan)
        var travel:=float(shot.owner.tuning.reach if shot.hostile else cfg.range)-shot.remaining
        var row:=foe_attack_row(shot.owner) if shot.hostile else int(attack_fx.hero)
        attack_frame(p,attack_column(shot.velocity),row+(4 if travel<31*factor else flight),factor)
    if battle.swing>defeat_ticks:
        var frame:=(10-battle.swing+defeat_ticks)>>1
        if cfg.weapon=="melee":
            draw_slash(hand,battle.aim,int(attack_fx.hero)+frame,cfg.range)
        else:
            var muzzle:=hand+battle.aim*16*factor
            flare(muzzle,24*factor,Color(.4,.96,1,battle.swing*.1))
            attack_frame(muzzle,attack_column(battle.aim),6+frame,factor)
    var hurt_age:=45-battle.hurt+defeat_ticks
    if hurt_age<8:
        attack_frame(hand,8+hurt_age,11,factor)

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
    if battle.cfg.has("groups"):
        for foe in battle.foes:
            columns.append(str(foe.kind))
            columns.append(str(foe.phase))
    return ",".join(columns)
