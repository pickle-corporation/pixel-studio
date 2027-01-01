var fx_clips: Array = []
var fx_pulses: Array[Dictionary] = []
var fx_clock := 0
var fx_fraction := 0.0
var fx_spawn: Vector2

func begin_fx(data: Dictionary, feet: Vector2):
    fx_clips = data.get("effects", [])
    fx_pulses.clear()
    fx_clock = 0
    fx_fraction = 0.0
    fx_spawn = feet
    for clip in fx_clips: read_texture(clip.file)
    emit_fx("start", feet)
    emit_fx("transition", feet)

func emit_fx(event_name: String, point: Vector2, left := false, stage := 0, group := 0):
    for clip in fx_clips:
        if clip.event == event_name and int(clip.get("group",0)) in [0,group] and (stage == 0 or int(clip.get("phase",0)) in [0,stage]):
            fx_pulses.append({"clip":clip, "point":point, "start":fx_clock, "left":left})

func tick_fx(dt := 1.0/60):
    if fx_clips.is_empty(): return
    fx_fraction += dt*60
    var ticks:=floori(fx_fraction+.000001)
    fx_clock += ticks
    fx_fraction -= ticks
    for i in range(fx_pulses.size()-1,-1,-1):
        var pulse := fx_pulses[i]
        if (fx_clock-pulse.start)*1000 >= pulse.clip.ms*60:
            fx_pulses.remove_at(i)

func combat_fx(feet: Vector2, finish_on_clear := false):
    if fx_clips.is_empty(): return
    if battle.swing == 10: emit_fx("attack", feet, battle.aim.x < 0)
    if battle.hurt == 45: emit_fx("hurt", feet)
    var killed := false
    for foe in battle.foes:
        var stage := foe.phase+1
        if foe.flash == 8:
            emit_fx("hit", foe.pos, false, stage, foe.kind+1)
            if foe.hp == 0:
                killed = true
                emit_fx("kill", foe.pos, false, stage, foe.kind+1)
        if foe.shift == 24: emit_fx("phase", foe.pos, false, stage, foe.kind+1)
        if foe.state == "recover" and foe.timer == foe.tuning.recovery:
            emit_fx("enemy", foe.pos, foe.aim.x < 0, stage, foe.kind+1)
    if finish_on_clear and killed and battle.kills == battle.foes.size(): emit_fx("finish",feet)

func paint_fx(clip: Dictionary, age: int, point: Vector2, viewport: Vector2, factor: float, left := false):
    var frame := floori(float(age*1000)*clip.frames/(60*clip.ms)) % int(clip.frames)
    var dimensions := Vector2(clip.w,clip.h)
    var src := Rect2(Vector2(frame % int(clip.cols), floori(frame/float(clip.cols)))*dimensions,dimensions)
    var dest := Rect2(Vector2.ZERO,viewport)
    if clip.event != "sky" and clip.event != "weather" and clip.event != "transition":
        var size: Vector2 = (dimensions*float(clip.scale)*factor).round()
        dest = Rect2((point-Vector2(clip.x,clip.y)*size/dimensions).round(),size)
    if left: draw_set_transform(Vector2(point.x*2,0).round(),0,Vector2(-1,1))
    draw_texture_rect_region(textures[clip.file],dest,src,Color(1,1,1,clip.alpha))
    if left: draw_set_transform(Vector2.ZERO)

func backdrop_fx(cam: Vector2, feet: Vector2, viewport: Vector2, factor: float, moving: bool):
    var slot := 0
    for clip in fx_clips:
        match clip.event:
            "sky": paint_fx(clip,fx_clock,feet,viewport,factor)
            "scenery":
                var offset := (52+42*floori(slot/2.0))*(1 if slot%2==0 else -1)
                paint_fx(clip,fx_clock,fx_spawn-cam+Vector2(offset*factor,0),viewport,factor)
                slot += 1
            "aura","move":
                if moving or clip.event=="aura":
                    paint_fx(clip,fx_clock,feet,viewport,factor)

func foreground_fx(cam: Vector2, feet: Vector2, viewport: Vector2, factor: float):
    for pulse in fx_pulses:
        if pulse.clip.event != "transition":
            var point: Vector2 = feet if pulse.clip.event in ["attack","dash"] else pulse.point-cam
            paint_fx(pulse.clip,fx_clock-pulse.start,point,viewport,factor,pulse.left)
    for clip in fx_clips:
        if clip.event == "weather": paint_fx(clip,fx_clock,Vector2.ZERO,viewport,factor)
    for pulse in fx_pulses:
        if pulse.clip.event == "transition":
            paint_fx(pulse.clip,fx_clock-pulse.start,Vector2.ZERO,viewport,factor)
