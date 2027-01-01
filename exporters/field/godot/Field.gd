extends Node2D

# MOTION
var motion: Motion

const PROJECTION := Vector2(1.0, 0.405)
const CELLS := {"cast": Vector2(128, 128), "rowan": Vector2(80, 96), "knight": Vector2(208, 152), "bike": Vector2(336, 208)}
const PIVOTS := {"cast": Vector2(64, 112), "rowan": Vector2(40, 80), "knight": Vector2(104, 120), "bike": Vector2(168, 190)}
var scenes: Array = JSON.parse_string(FileAccess.get_file_as_string("res://scenes.json")).scenes
var index := 0
var scene: Dictionary
var textures := {}
var effects := {}
var view: Vector2
var camera: Vector2
var tracking: Vector2
var actor: Vector2
var velocity: Vector2
var direction: int
var gait: int
var phase: float
var t: float
var road: float
var speed: float
var pose: int
var tracks := []
var wakes := []
var plants := []
var capture := OS.get_environment("PIXEL_CAPTURE")
var steering := Vector2.ZERO
var touch_id := -1
var origin: Vector2
var reveal := ShaderMaterial.new()
var foreground := Node2D.new()

func _ready():
    texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    reveal.shader = Shader.new()
    reveal.shader.code = """
        shader_type canvas_item;
        uniform vec2 center;
        uniform vec2 radius;
        void fragment() {
            float d = length((FRAGCOORD.xy - center) / radius);
            COLOR.a *= mix(0.22, 1.0, smoothstep(0.62, 1.0, d));
        }
    """
    foreground.material = reveal
    foreground.draw.connect(draw_occluders)
    add_child(foreground)
    select_scene(0)
    if not capture.is_empty():
        set_physics_process(false)
        await record()

func select_scene(number: int):
    motion = Motion.new()
    index = posmod(number, scenes.size())
    scene = scenes[index]
    get_window().title = scene.title + "    ·    Tab   Next scene    ·    Shift   Run / Boost    ·    R   Reset"
    view = Vector2(scene.vw, scene.vh)
    scale = get_viewport_rect().size / view
    actor = xy(scene.spawn)
    velocity = Vector2.ZERO
    steering = Vector2.ZERO
    touch_id = -1
    direction = int(scene.facing)
    gait = 0
    phase = 0
    t = 0
    road = 0
    speed = 780
    pose = 0
    tracking = framing()
    camera = projected_camera()
    tracks.clear()
    wakes.clear()
    plants.clear()
    effects.clear()
    textures.clear()
    begin_battle(scene)
    begin_fx(scene,screen(actor)+camera.round())
    for fx in scene.fx:
        effects[fx.kind] = fx
        if fx.kind == "plants":
            plants.append({"zone": fx, "bend": 0.0, "rate": 0.0})
    if scene.subject == "rig":
        for i in 3:
            read_texture(scene.sprite+str(i))
        read_texture("mist")
    if scene.has("air"):
        read_texture("mist")
    for key in ["glow", "oval", "ring", "vignette", "rays", "flame", scene.sprite+"0" if scene.subject=="rig" else scene.get("sprite", scene.subject)]:
        read_texture(key)
    for layer in scene.layers:
        read_texture(layer.file)
    foreground.queue_redraw()
    queue_redraw()

func read_texture(key: String):
    if textures.has(key):
        return
    var path := "res://" + key + ".png"
    if ResourceLoader.exists(path):
        textures[key] = load(path)
    else:
        textures[key] = ImageTexture.create_from_image(Image.load_from_file(path))

func xy(p: Dictionary) -> Vector2:
    return Vector2(p.x, p.y)

func fx(kind: String) -> float:
    return effects[kind].strength if effects.has(kind) else 0.0

func framing() -> Vector2:
    var target := actor + Vector2(0, -38) + velocity * Vector2(0.32, 0.08)
    return (target - view * 0.5).clamp(Vector2.ZERO, Vector2(scene.width, scene.height) - view)

func projected_camera() -> Vector2:
    if not scene.courtyard:
        return tracking
    var travel: float = scene.height-view.y
    return Vector2(tracking.x, maxf(0, (tracking.y-33)*travel/(travel-33)))

func screen(p: Vector2) -> Vector2:
    return Vector2(scene.ax*p.x + scene.bx - maxf(0, p.x-scene.edge)*scene.scroll,
        scene.ay*p.y + scene.by) - camera.round()

func depth() -> float:
    return scene.base + (actor.y-scene.origin)*scene.slope

func inside(p: Vector2, zone: Dictionary) -> bool:
    return ((p - xy(zone)) / Vector2(zone.w, zone.h)).length_squared() <= 0.25

func available(p: Vector2) -> bool:
    if p.x < scene.bounds[0].x or p.x > scene.bounds.back().x:
        return false
    for i in range(1, scene.bounds.size()):
        var b: Dictionary = scene.bounds[i]
        if p.x > b.x:
            continue
        var a: Dictionary = scene.bounds[i-1]
        var f := inverse_lerp(a.x, b.x, p.x)
        if p.y < lerpf(a.top, b.top, f) or p.y > lerpf(a.bottom, b.bottom, f):
            return false
        break
    for wall in scene.get("walls", []):
        var hit := false
        var prev := xy(wall.points.back())
        for point in wall.points:
            var v := xy(point)
            if (p.y < v.y) != (p.y < prev.y) and p.x < (prev.x-v.x)*(p.y-v.y)/(prev.y-v.y)+v.x:
                hit = not hit
            prev = v
        if hit:
            return false
    for r in scene.rocks:
        if ((p - xy(r)) / Vector2(r.rx, r.ry)).length_squared() < 1:
            return false
    return true

func footfall(side: float):
    if scene.get("form") == "hover":
        return
    if scene.get("form") == "wheel":
        side = 0.0
    var foot := actor + Vector2.from_angle(direction * PI / 4).orthogonal() * side * Vector2(6, 3) * depth()
    if fx("tracks"):
        tracks.append(foot)
        if tracks.size() > 800:
            tracks.pop_front()
    if fx("water") and inside(foot, effects.water):
        wakes.append({"foot": foot, "start": t, "force": 1.0 if gait == 2 else 0.68})

func walk(axis: Vector2, running: bool, dt: float):
    var starting := gait == 0
    if axis != Vector2.ZERO:
        gait = 2 if running else 1
    var pace: float = depth() if scene.perspective else scene.pace
    var stride := (78.0 if gait == 2 else 52.0) * pace
    var rate := stride * motion.scale / (0.64 if gait == 2 else 1.12)
    var ramp := 0.08 if axis == Vector2.ZERO else 0.12
    var dv := velocity.move_toward(axis * rate, dt * rate / ramp) - velocity
    var step := (velocity + dv * 0.5) * dt
    if motion.boost > 0:
        step = axis * motion.boost * dt
    velocity += dv
    if not available(actor + step * PROJECTION):
        if step.x and available(actor + Vector2(step.x, 0)):
            velocity.y = 0
            step.y = 0
        elif step.y and available(actor + Vector2(0, step.y * PROJECTION.y)):
            velocity.x = 0
            step.x = 0
        else:
            velocity = Vector2.ZERO
            step = Vector2.ZERO
    if step.is_zero_approx():
        gait = 0
        phase += dt / 1.6
    else:
        actor += step * PROJECTION
        direction = posmod(roundi(step.angle()*4/PI), 8)
        var marks := 12 if scene.get("form") == "wheel" else 2
        var last := floori(phase * marks)
        phase += step.length() / stride
        if starting or floori(phase * marks) != last:
            footfall(1.0 if last else -1.0)
    phase = fposmod(phase, 1.0)

func ride(axis: Vector2, boost: bool, dt: float):
    var target := 0.0 if axis.x < 0 else (1230.0 if boost else (1060.0 if axis.x > 0 else 780.0))
    speed = lerpf(speed, target, 1.0-exp(-3.5*dt))
    velocity.y = lerpf(velocity.y, axis.y*151, 1.0-exp(-15*dt))
    actor.y = clampf(actor.y + velocity.y*dt, 232, 327)
    actor.x = 277 + (speed-780)*0.068
    road += speed*dt
    if absf(velocity.y) > 48 and actor.y > 232 and actor.y < 327:
        pose = 3 if velocity.y < 0 else 4
    else:
        pose = 1 if axis.x < 0 else (2 if boost or axis.x > 0 else 0)
    phase = fposmod(phase + dt * 2 * clampf(speed/780, 0.15, 1.5), 1.0)

func advance(axis: Vector2, running: bool, dt: float, action: bool, fire:=false):
    tick_fx(dt)
    if battle and battle.hp==0:
        queue_redraw()
        defeat_ticks+=1
        if defeat_ticks>=48: select_scene(index)
        return
    t += dt
    if scene.subject == "bike":
        ride(axis, running, dt)
    else:
        var boosting:=motion.boost>0
        motion.step(dt, true, false, action, false, axis != Vector2.ZERO)
        if not boosting and motion.boost>0: emit_fx("dash",screen(actor)+camera.round(),axis.x<0)
        var n := ceili(dt*maxf(125*maxf(1, depth()), motion.boost*0.5))
        for i in n:
            walk(axis.normalized(), running, dt/n)
        if battle:
            battle.step(actor,Vector2.from_angle(direction*PI/4),fire,motion.boost>0,available)
            combat_fx(screen(actor)+camera.round(),true)
            if battle.swing>0: direction=posmod(roundi(battle.aim.angle()*4/PI),8)
        while wakes and t - wakes.front().start > 1.14:
            wakes.pop_front()
        for plant in plants:
            var z: Dictionary = plant.zone
            var delta := actor - xy(z)
            var force := clampf(1 - (delta/Vector2(z.w*0.68, z.h*0.72)).length(), 0, 1)
            var push := clampf(velocity.x/55 - delta.x*0.08, -1, 1)
            plant.rate += (force*push - plant.bend)*155*dt
            plant.rate *= exp(-dt*7)
            plant.bend += plant.rate*dt
    tracking = tracking.lerp(framing(), 1-exp(-6*dt))
    camera = projected_camera()
    foreground.queue_redraw()
    queue_redraw()

func _input(event):
    if not capture.is_empty():
        return
    if event is InputEventKey and event.pressed and not event.echo:
        if event.keycode == KEY_TAB and unlocked():
            select_scene(index + (-1 if event.shift_pressed else 1))
        elif event.keycode == KEY_E and unlocked():
            for door in scene.get("doors", []):
                if actor.distance_to(xy(door)) <= door.radius:
                    select_scene(door.target)
                    break
        elif event.keycode == KEY_R:
            select_scene(index)
    if event is InputEventScreenTouch:
        if event.pressed and touch_id < 0:
            touch_id = event.index
            origin = event.position
        elif not event.pressed and touch_id == event.index:
            touch_id = -1
            steering = Vector2.ZERO
    elif event is InputEventScreenDrag and event.index == touch_id:
        steering = (event.position-origin)/35

func pressed(arrow: Key, physical: Key) -> int:
    return int(Input.is_key_pressed(arrow) or Input.is_physical_key_pressed(physical))

func _physics_process(dt: float):
    var axis := Vector2(pressed(KEY_RIGHT, KEY_D) - pressed(KEY_LEFT, KEY_A),
        pressed(KEY_DOWN, KEY_S) - pressed(KEY_UP, KEY_W))
    if axis == Vector2.ZERO and steering.length() > 0.12:
        axis = steering.limit_length()
    advance(axis, Input.is_key_pressed(KEY_SHIFT) or steering.length() > 1, dt, Input.is_key_pressed(KEY_X), Input.is_key_pressed(KEY_F))

func brush(key: String, p: Vector2, size: Vector2, color: Color, amount: float):
    if amount > 0:
        draw_texture_rect(textures[key], Rect2(p - size*0.5, size), false, Color(color, minf(amount, 1)))

func dot(p: Vector2, color: Color, radius: float):
    draw_rect(Rect2(p.round(), Vector2.ONE*radius), color)

func draw_occluders():
    var focus := screen(actor) - Vector2(0, 36)*depth()
    reveal.set_shader_parameter("center", focus*scale)
    reveal.set_shader_parameter("radius", Vector2(36, 54)*depth()*scale)
    for layer in scene.layers:
        if scene.subject == "rig" and layer.depth == 9999:
            var rate: float = layer.parallax
            var point := xy(layer)-camera*Vector2(rate,1.0+0.29*(rate-1.0))
            point.x += sin(t*1.6+rate*5)*2
            foreground.draw_texture_rect(textures[layer.file],Rect2(point.round(), Vector2(layer.w,layer.h)),false)
        elif layer.depth > actor.y and layer.depth < 9999:
            draw_prop(foreground, layer)

func draw_prop(target: Node2D, layer: Dictionary):
    var size := Vector2(layer.w, layer.h)
    var p := xy(layer)-camera.round()
    var displacement: float = (scene.spawn.x-actor.x)*layer.parallax
    if layer.key.begins_with("tree-"):
        var root: float = layer.depth-layer.y
        target.draw_set_transform_matrix(Transform2D(Vector2.RIGHT,
            Vector2(-displacement/root,1.0), p+Vector2(displacement,0)))
        target.draw_texture_rect(textures[layer.file],Rect2(Vector2.ZERO,size),false)
        target.draw_set_transform(Vector2.ZERO)
    else:
        p.x += displacement
        target.draw_texture_rect(textures[layer.file],Rect2(p.round(),size),false)

func draw_layer(layer: Dictionary, feet: Vector2):
    var size := Vector2(layer.w, layer.h)
    var p := xy(layer) - camera.round()
    if layer.depth == -2:
        p = feet + Vector2(11 if direction in [0,1,2,7] else -22, -42 + sin(phase*TAU)*2)*depth()
        brush("glow", p+size/2, Vector2(95,95), Color("ffa24a"), 0.36*fx("lamp"))
    else:
        p.x += (scene.spawn.x-actor.x)*layer.parallax
    if layer.depth > 0 and layer.depth < 9999:
        brush("glow", Vector2(p.x+size.x/2, layer.depth-camera.y), Vector2(size.x, 30), Color("110f1e"), 0.85)
        if actor.y >= layer.depth:
            draw_prop(self, layer)
        if fx("reflection"):
            var glint := sin(t*1.4 + actor.x*0.03)
            brush("glow", p + size*Vector2(0.5+glint*0.21, 0.33), Vector2(66, 5), Color("ffe9ab"), 0.85*fx("reflection"))
        return
    var tint := Color.WHITE
    if layer.depth == 9999 and fx("leaves"):
        tint += Color(0.38,0.22,0.04,0)*fx("leaves")*(0.78+0.22*sin(t))
        p.x += sin(t*1.25)*1.8
    if layer.flip:
        size.x *= -1
    var rect := Rect2(p.round(), size)
    if scene.subject == "bike":
        var blur := clampf(speed/1130, 0, 1)*fx("speed")
        rect.position.x = -12.0 - speed/135.0
        draw_texture_rect(textures[layer.file], rect, false, tint)
        for k in [-1, 1, -3, 3]:
            var duplicate := rect
            duplicate.position.x += k*blur
            draw_texture_rect(textures[layer.file], duplicate, false, Color(tint,blur*0.21))
    else:
        draw_texture_rect(textures[layer.file], rect, false, tint)

func draw_atmosphere():
    var shift := -8.0 + roundf(7.0*(320.0-actor.x)/320.0)
    for l in scene.get("air", []):
        var pos := Vector2(shift + l.x*1.025, l.y)
        var size := Vector2(l.w,l.h)
        var color := Color.hex((int(l.color) << 8) | 255)
        var power := float(l.alpha)
        match l.brush:
            "mist":
                var x: float = fposmod(t*l.speed+l.y*3.0,l.w)-l.w
                while x < view.x:
                    brush("mist",Vector2(x+l.w/2,l.y+sin(t*0.72+l.y)*4),size,color,power)
                    x += l.w
            "rays":
                brush("rays",xy(l)+Vector2(7*sin(t),0),size,color,power)
            "lamp":
                power *= 0.92+0.05*sin(11*t+l.x)+0.03*cos(19*t)
                brush("glow",pos,size*1.55,color,power)
                brush("glow",pos,size*0.48,Color("ffb23a"),power)
                brush("glow",pos,Vector2(17,19),Color("fff5b2"),power)
            "crystal":
                brush("glow",pos,size*1.4,color,power*(0.76+0.24*sin(t*2.4+l.x*0.018)))
                var spark := power*pow(maxf(0,sin(l.x+t*2.1)),9)
                brush("glow",pos,Vector2(31,4),Color.WHITE,spark)
                brush("glow",pos,Vector2(4,26),Color.WHITE,spark)
            "glow":
                brush("glow",xy(l),size,color,power)

func draw_air():
    draw_atmosphere()
    var haze := fx("haze")
    if scene.custom and haze:
        var fog: Dictionary = effects.haze
        for i in 6:
            var drift := Vector2(fog.w*(i-2.5)/6 + sin(t*0.24+i)*25, sin(i*4+t*0.2)*22)
            brush("glow", xy(fog)+drift, Vector2(fog.w*0.76, fog.h*0.92), Color("91cafa"), haze*0.46)
    elif not scene.custom:
        brush("glow", Vector2(view.x*0.55, view.y*0.27), view*Vector2(2.4,1.52), Color("abcdf9"), haze*0.59)
        for i in 12:
            var p := Vector2(fposmod(i*113+t*3, view.x+150)-75, view.y*(0.46+0.1*sin(i*7+t*0.2)))
            brush("glow", p, Vector2(270, 110), Color("c9e6ff"), haze*0.35+0.025)
    if fx("rays"):
        var center := xy(effects.rays) + Vector2(38*sin(t*0.32),52)
        var shafts := Vector2(effects.rays.w*2, effects.rays.h*1.4) if scene.custom else Vector2(635,472)
        brush("rays", center, shafts, Color("ffec9e"), fx("rays")*(0.38 if scene.custom else 0.82))
    if fx("sunset"):
        var sun := xy(effects.sunset)
        brush("glow", sun, Vector2(410,360), Color("ff9f3b"), fx("sunset")*0.66)
        brush("glow", sun, Vector2(147,106), Color("ffffb2"), fx("sunset"))
    for kind in ["bloom", "contrast"]:
        if fx(kind):
            var zone: Dictionary = effects[kind]
            var size := Vector2(zone.w, zone.h)
            var p := xy(zone)-camera
            var pulse := 0.9+0.06*sin(t*9)+0.04*sin(t*15)
            brush("glow", p, size*1.8, Color("ff6912"), fx(kind)*pulse*0.68)
            brush("glow", p, size*0.75, Color("ffde89"), fx(kind)*pulse*0.67)

func draw_hearth():
    if not fx("fire"):
        return
    var fire: Dictionary = effects.fire
    var base := xy(fire)-camera
    var size := Vector2(fire.w, fire.h)
    var source := Rect2(Vector2(80*(int(t*22)%24), 0), Vector2(80,86))
    brush("glow", base-Vector2(0,25), size*2, Color("ff6212"), fire.strength*0.8)
    draw_texture_rect_region(textures.flame, Rect2(base-Vector2(size.x/2,size.y), size), source, Color(Color.WHITE,fire.strength))
    for i in 35:
        var age := fposmod(i*0.723+t*(0.37+0.09*(i%4)),1)
        var p := base+Vector2(17*sin(21*i+age*6)+age*32,-21-age*95)
        dot(p, Color(1,0.65,0.2,fire.strength*(1-age)), 1+i%2)

func draw_plants():
    for plant in plants:
        var z: Dictionary = plant.zone
        var p := xy(z)-camera
        var bend: float = plant.bend*z.w*0.42
        for i in 7:
            var root := p+Vector2((i-3)*z.w/11, z.h*0.31)
            var tip := root + Vector2((i-3)*2 + bend + sin(t+i)*1.6, -z.h*(0.46+0.19*sin(i*4)))
            draw_line(root, tip, Color("477442", z.strength), 2)
            for k in 5:
                dot(tip+Vector2(sin(k*3.1+i)*2,k*1.9),Color("ae9bdc",z.strength), 3)
            dot(tip, Color("dcd4ff", z.strength), 2)
            if absf(bend)>1:
                dot(tip + Vector2(i*3 - 10,-fposmod(t*22+i*5,26)), Color(1,0.9,0.3,0.7), 1)

func draw_ground():
    for foot in tracks:
        var p := screen(foot)
        brush("oval", p+Vector2.DOWN, Vector2(10,4), Color("e6f4ff"), fx("tracks"))
        brush("oval", p, Vector2(10,4), Color("293c62"), fx("tracks")*0.86)
    if fx("water"):
        var lake: Dictionary = effects.water
        var size := Vector2(lake.w, lake.h)
        var p := xy(lake)-camera
        if size.y < 65:
            for j in ceili(size.y):
                var v := j - size.y/2
                var radius := size.x*0.5*sqrt(maxf(0,1-pow(v*2/size.y,2)))
                var left := roundf(p.x-radius + 4*sin(j*1.3)+3*cos(j*0.6))
                var width := maxf(1,2*radius+6*sin(j*4.8))
                var tone := Color("44345b").lerp(Color("9bacd6"),0.48+0.16*sin(j*2.7+t)+0.29*cos(j*0.41))
                draw_rect(Rect2(left,p.y+v,width,1),Color(tone,0.94*lake.strength))
                var shine := 0.58+0.38*sin(t*2+j*13)
                draw_rect(Rect2(left+width*(0.28+0.08*sin(j*4+t)),p.y+v,width*0.21*shine,1),Color("ffdb88",shine*lake.strength))
                for k in 6:
                    var start := left + width*(0.05+k*0.15+sin(j*26.7+k+t*0.62)*0.065)
                    var band := Color("f6dc93") if k%3 == 0 else Color("50365d")
                    draw_rect(Rect2(start,p.y+v,width*(0.1+0.06*cos(k+j)),1),Color(band,0.44*lake.strength))
                dot(Vector2(left,p.y+v),Color("ffe189",0.9*lake.strength),1)
        else:
            brush("oval",p,size,Color("79bdd6"),0.21*lake.strength)
        for i in 54:
            var offset := Vector2(sin(i*23.4+t*0.2), cos(i*7.1))*size*0.34
            var alpha: float = lake.strength*pow(maxf(0, sin(t*2+i)), 6)
            draw_rect(Rect2(p+offset, Vector2(2+i%8,1)), Color(1,0.95,0.68,alpha))

func draw_waves():
    for wave in wakes:
        var age: float = t-wave.start
        var p := screen(wave.foot)
        var strength: float = wave.force * fx("water")
        brush("ring",p,Vector2(7+age*61,3+age*12),Color("bffffc"), strength*(1-age/1.14))
        brush("ring",p,Vector2(5+age*41,2+age*9),Color("ffe699"),strength*(1-age/1.14))
        if age >= 0.41:
            continue
        for i in 12:
            var u := age/0.41
            var delta := Vector2(sin(i*12.98)*32*u, -u*(1-u)*(34+4*i))
            dot(p + delta*strength, Color(0.94,1,1,1-u*u), 1+i%3)

func draw_road():
    var blur := clampf(speed/1130, 0, 1)*fx("speed")
    for i in 6:
        var u := fposmod(206+i*223-road*0.14, 1338)-106
        if u>675:
            continue
        var top := 60 if i==0 else 94+i*19%62
        var w := 22+i*7%14
        var spread := blur*12
        for j in range(-3,4):
            var left := u+j*spread/3
            draw_rect(Rect2(left,top,w,191-top), Color("261947",0.28))
            draw_rect(Rect2(left+15,top+(190-top)*0.62,w+14,(190-top)*0.39), Color("432855",0.18))
        for row in range(top+5,190,6):
            var light := Color("f98ca2") if (i+int((row-top)/6.0))%4==0 else Color("92b7ff")
            draw_rect(Rect2(u-spread*0.5,row,w+spread,1),Color(light,0.42))
        brush("glow",Vector2(u+w/2.0,173),Vector2(151,77),Color("eb788a"),0.53)
    draw_rect(Rect2(0,187,640,14),Color("1d1835"))
    draw_rect(Rect2(0,188,640,2),Color("ff8595"))
    for band in [[192,41,"301831"],[196,3,"fb4b72"],[203,2,"945071"],[220,3,"c16b89"],
            [225,135,"211838"],[231,3,"682653"],[236,8,"392953"],[343,5,"503660"],[349,11,"130d25"]]:
        draw_rect(Rect2(0, band[0], 640, band[1]), Color(band[2]))
    brush("glow",Vector2(448,268),Vector2(440,156),Color("ff5475"),0.38)
    brush("glow",Vector2(67,221),Vector2(300,70),Color("f23b87"),0.53)
    brush("glow",Vector2(541,308),Vector2(410,96),Color("4639e8"),0.43)
    for i in 225:
        var u := fposmod(i*0.7427,1)
        var x := fposmod(187*i-road*(0.38+u*0.83),880)-190
        var color := Color("ea4076") if i%2 else Color("609bd5")
        var y := 228+u*132
        var length := 10+blur*(32+i%76)
        draw_rect(Rect2(x,y,length,1+i%2),Color(color,0.17+u*0.25))
        if i%4 == 0:
            brush("glow", Vector2(x,y), Vector2(length*3.4,11), color, 0.64)
    for i in 5:
        var x := fposmod(i*200-road*0.56,1000)-150
        draw_rect(Rect2(x,193,10,35),Color("26162d"))
        draw_rect(Rect2(x,196,63+blur*95,3),Color("ff93b9"))
        brush("glow",Vector2(x+64,196),Vector2(220,28),Color("ff234f"),0.72)
        draw_rect(Rect2(x*2-360,324,145,3),Color("e991a6"))

func draw_actor(feet: Vector2):
    var cell: Vector2 = CELLS[scene.subject]
    var pivot: Vector2 = PIVOTS[scene.subject]
    var bike: bool = scene.subject == "bike"
    var row := pose if bike else gait*8+direction
    var col := floori(phase*(12 if bike else (8 if gait == 0 else 16)))
    var frame := Rect2(Vector2(col,row)*cell,cell)
    var factor := depth()*(1-0.48*fx("scale") if scene.custom else 1.0)
    var tint := Color(Color.WHITE, fx("scale") if not scene.custom and effects.has("scale") else 1.0)
    var image: Texture2D = textures[scene.get("sprite", scene.subject)]
    var dest := Rect2((feet-pivot*factor).round(), (cell*factor).round())
    var liquid: bool = fx("water") > 0 and inside(actor, effects.water)
    if liquid or bike or (fx("reflection") and not effects.has("water")):
        var stretch := 0.6 if bike else 0.85
        var amplitude := 0.4 if bike else 0.79
        var limit := pivot.y*factor*stretch
        if liquid:
            limit = minf(limit, effects.water.y+effects.water.h*0.5-actor.y)
        for i in range(0, ceili(limit), 2):
            var offset := sin(i*1.44+t*3.1)*(0.8+i*0.041)
            var target := Rect2(dest.position.x+offset,feet.y+i,dest.size.x,2)
            var source := Rect2(frame.position.x,frame.position.y+pivot.y-(i+2)/(factor*stretch),cell.x,2/(factor*stretch))
            draw_texture_rect_region(image,target,source,Color(0.69,0.88,0.98,amplitude*(1-i/maxf(1,limit))*tint.a))
    var shadow := Color("0d0a23", 0.56*tint.a)
    if fx("sunset"):
        var skew: float = (feet.x-effects.sunset.x)*0.004*fx("sunset")
        draw_set_transform_matrix(Transform2D(Vector2.RIGHT, Vector2(-skew,-0.46), feet))
        draw_texture_rect_region(image,Rect2(-pivot*factor,cell*factor),frame,shadow)
        draw_set_transform(Vector2.ZERO)
        draw_texture_rect_region(image,Rect2(dest.position+Vector2(-2,-1),dest.size),frame,Color(2.6,1.8,0.4,fx("sunset")))
    brush("glow",feet,Vector2(78,15)*factor,shadow,0.94*tint.a)
    brush("oval",feet,Vector2(27,4)*factor,shadow,0.48*tint.a)
    if bike:
        brush("glow",feet+Vector2(-87,-3)*factor, Vector2(260,30),Color("ed255f"),0.83)
        brush("glow",feet+Vector2(95,-4)*factor, Vector2(190,22),Color("21c5fc"),0.95)
        var tail := feet-Vector2(115,94)*factor
        draw_rect(Rect2(tail-Vector2(220,0),Vector2(220,2)),Color("ff325e",fx("speed")*speed/1400))
    if fx("reflection") and not bike:
        var gleam := sin(t*2.3+actor.x*0.027)
        tint.r += 0.17*gleam*fx("reflection")
        tint.b -= 0.09*gleam*fx("reflection")
    if fx("bloom"):
        var distance := feet.distance_to(xy(effects.bloom)-camera)
        var heat := clampf(1.0-distance/143.0,0,1)*fx("bloom")
        tint *= Color(1.0+heat*0.5, 1.0+heat*0.1, 1.0-heat*0.25)
    for l in scene.get("air", []):
        if l.brush == "lamp" or l.brush == "crystal":
            var center := Vector2(-8+roundf(7*(320-actor.x)/320)+1.025*l.x,l.y)
            var gain := maxf(0,1.0-center.distance_to(actor-Vector2(0,32))/l.w)
            tint *= Color.WHITE.lerp(Color(1.35,1.1,0.82) if l.brush == "lamp" else Color(1.23,0.92,1.33),gain)
    draw_texture_rect_region(image,dest,frame,tint)
    if fx("reflection") and not bike:
        var shine := pow(maxf(0,cos(t*3+actor.x*0.04)),8)*fx("reflection")
        var highlight := feet+Vector2(9,-pivot.y*0.6)*factor
        brush("glow", highlight,Vector2(40,4), Color("fff7a6"), shine)
        brush("glow", highlight,Vector2(12,16), Color("fff7bd"), shine)

func draw_weather():
    var crystal: bool = scene.get("climate", "") == "crystal"
    for i in 56:
        var u := fposmod(137*i+t*(2+i%4),view.x)
        var v := view.y*(0.52+0.38*sin(i*8.6+t*0.22))
        var pulse := maxf(0,sin(i*7.7+t*1.84))
        var p := Vector2(u,v)
        var amount := fx("fireflies")*pulse
        if amount > 0:
            brush("glow",p,Vector2(16,16),Color("ee69fe" if crystal else "b9e450"),amount*0.72)
        dot(p,Color(1,0.93,1.0 if crystal else 0.6,pulse*(0.21+fx("rays")*0.48)+amount),1+i%2)
    if fx("snow"):
        for i in 164:
            var x := fposmod(i*73+11*t+sin(i+t)*10,680)-20
            var y := fposmod(i*37+t*(29+12*(i%3)),360)
            dot(Vector2(x,y), Color(0.94,0.98,1,fx("snow")*(0.37+i%7*0.09)),1+i%3)
    brush("vignette", view/2,view,Color("080722"), fx("vignette"))
    if fx("snow") or fx("lamp"):
        brush("vignette",view/2,view,Color("020526"),0.84*fx("vignette"))

func exposure(data: Array) -> float:
    var p := actor/16.0
    var i := mini(58,int(p.x)) + 60*mini(32,int(p.y))
    var u := fposmod(p.x,1)
    return lerpf(lerpf(data[i],data[i+1],u),lerpf(data[i+60],data[i+61],u),fposmod(p.y,1))*0.01

func draw_rig(feet: Vector2):
    var blend := 0.5-0.5*cos(t*1.15)
    var sun := lerpf(exposure(scene.lux),exposure(scene.windLux),blend)
    var warmth := 0.0
    for layer in scene.layers:
        if layer.depth == -1:
            var alpha := blend if layer.key == "wind" else 1.0
            draw_texture(textures[layer.file],-camera.round(),Color(1,1,1,alpha))
        elif layer.depth <= actor.y and layer.key.begins_with("prop"):
            draw_prop(self,layer)
    for lamp in scene.lamps:
        var power: float = lamp.power*(0.78+0.13*sin(t*4.0+lamp.x)+0.09*cos(t*13))
        brush("glow", xy(lamp)-camera, Vector2(102,102),Color("ffb14d"),power*.33)
        warmth += power*exp(-actor.distance_squared_to(xy(lamp)+Vector2(0,39))/4200.0)
    for i in 2:
        var u := fposmod(t*(11 if i else -7)-camera.x*(1.0 if i else .84),512)-512
        var y := (225 if i else 135)-camera.y*.5+sin(t*.72+i)*6
        while u < view.x:
            brush("mist",Vector2(u+256,y),Vector2(512,132),Color("a7cee5"),scene.mist*(.14 if i else .19))
            u += 512
    backdrop_fx(camera.round(),feet,view,1.4,gait!=0)
    var k := .88+sun*.32
    var glow := Color(k+warmth*.32,k+warmth*.11,.96+sun*.16-warmth*.13)
    var src := Rect2(floori(phase*24)*160,direction*160,160,160)
    draw_texture_rect_region(textures[scene.sprite+str(gait)],Rect2(feet-Vector2(60,112),Vector2(160,160)),src,glow*flash_color())
    draw_battle(camera.round(),actor,t,1.4)
    draw_weather()
    foreground_fx(camera.round(),feet,view,1.4)
    battle_hud(640)

func _draw():
    var feet := screen(actor).round()
    if scene.subject == "rig":
        draw_rig(feet)
        return
    var sky := true
    for layer in scene.layers:
        if layer.depth == -1:
            draw_layer(layer,feet)
            if sky:
                draw_air()
                sky = false
    if scene.subject == "bike":
        draw_road()
    draw_ground()
    for layer in scene.layers:
        if layer.depth >= 0 and layer.depth <= actor.y:
            draw_layer(layer,feet)
    var behind: bool = effects.has("fire") and actor.y < effects.fire.y
    if not behind:
        draw_hearth()
    draw_plants()
    backdrop_fx(camera.round(),feet,view,1.4,gait!=0 or scene.subject=="bike")
    draw_actor(feet)
    draw_waves()
    for layer in scene.layers:
        if layer.depth == -2 or layer.depth > actor.y:
            draw_layer(layer,feet)
    if behind:
        draw_hearth()
    draw_weather()
    foreground_fx(camera.round(),feet,view,1.4)

func record():
    DirAccess.make_dir_recursive_absolute(capture)
    var abilities := OS.get_environment("PIXEL_ABILITIES") == "1"
    for i in scenes.size():
        if i != 0:
            select_scene(i)
        var prefix := capture.path_join(scene.id)
        if battle:
            var trace:=FileAccess.open(prefix+"-combat.csv",FileAccess.WRITE)
            for j in 240:
                advance(Vector2.RIGHT if j>=85 and j<132 else Vector2.ZERO,true,1.0/60,false,j>=100)
                trace.store_line(combat_row())
                if j==50 or j==112:
                    await RenderingServer.frame_post_draw
                    get_viewport().get_texture().get_image().save_png(prefix+"-"+str(j)+".png")
            trace.close()
            select_scene(i)
        var start := actor
        for suffix in ["idle","move"]:
            if suffix == "move":
                for step in 36:
                    advance(Vector2.DOWN if scene.subject == "bike" else Vector2.RIGHT, true, 1.0/60, abilities and step < 10)
            await RenderingServer.frame_post_draw
            var image := get_viewport().get_texture().get_image()
            if image.save_png(prefix+"-"+suffix+".png") != OK:
                get_tree().quit(1)
                return
        var report := FileAccess.open(prefix+".json",FileAccess.WRITE)
        report.store_string(JSON.stringify({"x":actor.x,"y":actor.y,"startX":start.x,"startY":start.y}))
        report.close()
    get_tree().quit()
