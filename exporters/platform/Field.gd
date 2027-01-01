extends Node2D

# MOTION
var motion := Motion.new()

# Positions are in logical pixels, with the origin at the ground contact.
const STEP := 1.0/60
var world: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://world.txt"))
var platforms: Array = world.platforms
var textures := {}
var x := 91.0
var y := 224.0
var vx := 0.0
var vy := 0.0
var camera := 0.0
var tick := 0
var t := 0.0
var stride := 0.0
var ground := 0
var grace := 0
var buffer := 0
var variable_jump := false
var checkpoint := 0
var facing := 1
var landing := 0
var done := false
var falls := 0
var tokens: Array = world.tokens.map(func(index): return int(index))
var taken := {}
var puff := 0
var capture := OS.get_environment("PIXEL_CAPTURE")

func _ready():
    begin_battle(world)
    begin_fx(world,Vector2(x,y))
    texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    var assets:=["hero","glow","mist","panorama","soleil","vignette"]
    if world.hot: assets.append_array(["flame","halo","lave"])
    if world.chains.size(): assets.append("chaine")
    if world.gears.size(): assets.append_array(["treillis","roue"])
    if world.falls.size(): assets.append("chute")
    for name in assets:
        read_texture(name)
    for layer in world.back + world.front:
        read_texture(layer.file)
    for p in platforms:
        read_texture(deck_name(p))
    if not capture.is_empty():
        set_physics_process(false)
        await record()

func deck_name(p:Dictionary)->String:
    return "p"+str(int(p.w))+("m" if p.hz else "")

func read_texture(key: String):
    if textures.has(key): return
    var path := "res://" + key + ".png"
    textures[key] = load(path) if ResourceLoader.exists(path) else ImageTexture.create_from_image(Image.load_from_file(path))

func reset(full: bool):
    motion=Motion.new()
    if full:
        begin_battle(world)
        taken.clear()
        checkpoint=0
        tick=0
        falls=0
        t=0
    puff=0
    ground=checkpoint
    x=91 if checkpoint==0 else platforms[checkpoint].x+72
    y=platforms[checkpoint].y
    vx=0
    stride=0
    vy=0
    landing=0
    buffer=0
    grace=0
    facing=1
    done=false
    camera=maxf(0,x-185)
    begin_fx(world,Vector2(x,y))

func pos(i: int, time: float) -> Vector2:
    var p: Dictionary=platforms[i]
    var wave := sin(time*p.hz)
    return Vector2(p.x+p.dx*wave,p.y+p.dy*wave)

func advance(axis: float, pressed: bool, held: bool, action: bool, fire:=false):
    tick_fx()
    if battle and battle.hp==0:
        defeat_ticks+=1
        if defeat_ticks>=48: reset(true)
        queue_redraw()
        return
    var last:=t
    tick+=1
    t=tick*STEP
    landing=maxi(0,landing-1)
    if pressed: buffer=8
    if ground>=0:
        var ride:=pos(ground,t)-pos(ground,last)
        x+=ride.x
        y+=ride.y
        grace=7
    var boosting:=motion.boost>0
    motion.step(STEP,ground>=0,pressed and ground<0 and grace==0,action,held,axis!=0)
    if not boosting and motion.boost>0: emit_fx("dash",Vector2(x,y),axis<0 if axis!=0 else facing<0)
    puff=12 if motion.lift>0 else maxi(0,puff-1)
    if motion.lift>0 or (buffer>0 and grace>0):
        emit_fx("jump",Vector2(x,y))
        variable_jump=motion.lift==0
        vy=-motion.lift if motion.lift>0 else -411.42857
        ground=-1
        grace=0
        buffer=0
    grace=maxi(0,grace-1)
    buffer=maxi(0,buffer-1)
    if variable_jump and not held and vy < -220: vy=-220
    if axis!=0: facing=1 if axis>0 else -1
    vx=facing*motion.boost if motion.boost>0 else move_toward(vx,axis*192*motion.scale,42 if ground>=0 else 28)
    x=clampf(x+vx*STEP,22,world.span+488)
    stride=fposmod(stride+absf(vx)*STEP/44,1)
    if ground>=0:
        var left:=pos(ground,t).x
        if x<left-4 or x>left+platforms[ground].w+4: ground=-1
    if ground<0:
        var before:=y
        var next:=minf(motion.limit,vy+(1175.5102 if vy<-.01 else 2115.9184)*STEP)
        y+=(vy+next)*STEP*.5
        vy=next
        for i in platforms.size():
            var q:=pos(i,t)
            if x<q.x-4 or x>q.x+platforms[i].w+4: continue
            if before<=pos(i,last).y+.01 and y>=q.y and vy>0:
                ground=i
                y=q.y
                vy=0
                landing=6
                emit_fx("land",Vector2(x,y))
                if i==world.checkpoint: checkpoint=i
                break
    if y>268:
        falls+=1
        reset(false)
    if ground>=0 and ground in tokens:
        var w:float=platforms[ground].w
        if absf(x-pos(ground,t).x-w/2)<=w*.4 and not taken.has(ground):
            taken[ground]=true
            emit_fx("collect",Vector2(x,y))
    if battle and not done:
        battle.step(Vector2(x,y),Vector2(facing,0),fire,motion.boost>0,func(_p): return true)
        combat_fx(Vector2(x,y))
        if battle.swing>0 and absf(battle.aim.x)>.1: facing=1 if battle.aim.x>0 else -1
    if not done and unlocked() and ground==platforms.size()-1 and x>=world.goal-32 and taken.size()==world.tokens.size():
        done=true
        emit_fx("finish",Vector2(x,y))
    camera=lerpf(camera,clampf(x-197,0,world.span),.115)
    queue_redraw()

func _physics_process(_dt):
    if Input.is_key_pressed(KEY_R): reset(true)
    var axis:=int(Input.is_key_pressed(KEY_RIGHT) or Input.is_key_pressed(KEY_D))-int(Input.is_key_pressed(KEY_LEFT) or Input.is_key_pressed(KEY_Q) or Input.is_key_pressed(KEY_A))
    advance(axis,Input.is_action_just_pressed("ui_accept"),Input.is_action_pressed("ui_accept"),Input.is_key_pressed(KEY_X),Input.is_key_pressed(KEY_F))

func tile(key:String,u:float,v:float,w:float,h:float,col:=Color.WHITE):
    draw_texture_rect(textures[key],Rect2(roundf(u),roundf(v),w,h),false,col)

func glow(u:float,v:float,w:float,h:float,alpha:float):
    tile("glow",u-w/2,v-h/2,w,h,Color(1,.49,.09,alpha) if world.hot else Color(.36,.88,1,alpha))

func cog(u:float,v:float,w:float,a:float,col:Color):
    if u< -w*.5 or u>512+w*.5: return
    draw_set_transform(Vector2(roundf(u),roundf(v)),a)
    tile("roue",-w/2,-w/2,w,w,col)
    draw_set_transform(Vector2.ZERO)

func chain(u:float,v:float,w:float,a:float,col:Color):
    if u< -90 or u>602: return
    draw_set_transform(Vector2(roundf(u),-8),a)
    var h:=v+8
    draw_texture_rect_region(textures.chaine,Rect2(-w/2,0,w,h),Rect2(0,0,14,minf(479,h*14/w)),col)
    draw_set_transform(Vector2.ZERO)

func draw_layers(layers:Array,cam:float,front:bool):
    var ax:=roundf(x-cam)
    var ay:=roundf(y)-18
    for layer in layers:
        var u:=roundf(layer.x-cam*layer.rate)
        if u>=512 or u+layer.w<=0: continue
        var wave:=sin(t*layer.speed+layer.phase)
        var v:=roundf(layer.y+layer.drift*wave)
        if v>=288 or v+layer.h<=0: continue
        var alpha:=clampf(layer.alpha+layer.pulse*wave,0,1)
        if front:
            var dx:=ax-clampf(ax,u,u+layer.w)
            var dy:=ay-clampf(ay,v,v+layer.h)
            alpha*=.20+.80*smoothstep(10,32,sqrt(dx*dx+dy*dy))
        tile(layer.file,u,v,layer.w,layer.h,Color(layer.r,layer.g,layer.b,alpha))

func _draw():
    var cam:=roundf(camera)
    var far:=roundf(cam*(world.backWidth-512)/world.span) if world.parallax else 0.0
    tile("panorama",-far,-30,world.backWidth,360)
    draw_layers(world.back,cam,false)
    for f in world.falls:
        draw_texture_rect_region(textures.chute,Rect2(f.x-f.w/2-far,f.y,f.w,162),Rect2((tick/3%12)*18,0,18,162),Color(1,1,1,.81))
    if world.hot: glow(160-far,135,205,172,.32+.1*sin(t*4))
    if world.hot: tile("halo",0,145,512,148,Color(1,1,1,.46))
    for j in 2:
        var fog:=fposmod(-cam*(.3+j*.11)+(10-j*24)*t,512)-512
        for k in 2: tile("mist",fog+512*k,135+j*80,512,116,Color(.89,.46,.54,.32) if world.hot else Color(.82,.93,1,.43))
    for z in world.gears:
        var u:float=z.x-.84*cam
        if z.y<120: tile("treillis",u-18,z.y-288,36,288,Color(.85,.65,.76))
        else: tile("treillis",u-18,z.y,36,288,Color(.85,.65,.76))
        cog(u,z.y,z.w,t*z.hz,Color(.93,.73,.77,.94))
        glow(u,z.y,54,54,.36)
    for c in world.chains:
        chain(c.x-.77*cam,c.y,c.w,.218*sin(t*2.35+c.x),Color(.74,.67,.76,.93))
    for i in platforms.size():
        var p:Dictionary=platforms[i]
        var q:=pos(i,t)
        var u:=roundf(q.x-cam)
        var v:=roundf(q.y)
        if u>520 or u+p.w< -10: continue
        if i in tokens and not taken.has(i):
            var cx:float=roundf(u+p.w/2)
            var cy:=v-24+roundf(3*sin(t*4+i))
            glow(cx,cy,44,44,.95)
            draw_rect(Rect2(cx-4,cy-2,9,5),Color("ffb854"))
            draw_rect(Rect2(cx-2,cy-4,5,9),Color("ffdf76"))
            draw_rect(Rect2(cx-2,cy-2,4,4),Color("fff9d6"))
        if p.hz and world.chains.size():
            for d in [10,p.w-10]:
                chain(u+d,v+2,7,0,Color.WHITE)
        elif i==world.checkpoint or i==platforms.size()-1:
            var exit_x:float=u+(72 if i==world.checkpoint else 160)
            tile("soleil",exit_x-31,v-80,62,80)
            var on:=checkpoint>0 if i==world.checkpoint else done
            glow(exit_x,v-48,120,128,.86 if on else .32)
            if on:
                if world.hot: draw_texture_rect_region(textures.flame,Rect2(exit_x-18,v-43,36,43),Rect2((tick/3%24)*80,0,80,86))
                for j in 18:
                    var age:=fposmod(t*1.35+j*.061,1)
                    draw_rect(Rect2(exit_x+sin(j*3.1)*age*54,v-17-age*70,2,2),Color(1,.91,.36,1-age))
        tile(deck_name(p),u,v-p.get("offset",0),p.w,176)
        if p.hz: glow(u+p.w/2,v+33,72,49,.54+.23*sin(t*5))
    if world.hot:
        for j in 3: tile("lave",j*256-fposmod(cam*.68+18*t,256),253+2*sin(3*t),256,54)
        tile("halo",0,206,512,86,Color(1,1,1,.46+.065*sin(t*6)))
    var u:=roundf(x-cam)
    var v:=roundf(y)
    backdrop_fx(Vector2(cam,0),Vector2(u,v),Vector2(512,288),1,absf(vx)>5)
    if ground>=0: tile("glow",u-29,v-4,56,10,Color(.14,.02,.1,.97))
    glow(u-7*facing,v-11,89,60,.46+.12*sin(t*11))
    if puff>0:
        var age:float=12-puff
        for j in 9:
            draw_rect(Rect2(roundf(u+sin(j*3.1)*(6+age)),v+age*(2+j%3),4,3),Color(1,.95,.85,puff/12.0))
    var row:=0
    var col:=tick/5%16
    if ground<0:
        row=2 if vy< -120 else (4 if vy>120 else 3)
        col=tick/2%16
    elif landing>=3:
        row=5
        col=(6-landing)*4
    elif absf(vx)>5:
        row=1
        col=floori(stride*16)
    draw_set_transform(Vector2(u,v),0,Vector2(facing,1))
    draw_texture_rect_region(textures.hero,Rect2(-50,-46,80,56),Rect2(col*80,row*56,80,56),Color.WHITE if done else flash_color())
    draw_set_transform(Vector2.ZERO)
    if landing>0:
        var age:=6-landing
        for j in 9: draw_rect(Rect2(u+sin(j*2.2)*(9+age*4),v-age*(j%3+1)*.86,2,1),Color(1,.81,.26,.88))
    for j in (95 if world.hot or world.snowParticles else 0):
        var b:=fposmod(53*j+(-1 if world.hot else 1)*t*(9+j%12*3),300)
        var a:=fposmod(37*j+8*sin(j+t)-cam*(.4+j%5*.25),520)
        draw_rect(Rect2(a,b,1+j%2,1+j%3),Color(1,.79,.34,(.37+.28*sin(j+t*4))*(.4+b/350)) if world.hot else Color(.91,.97,1,.81))
    if not done: draw_battle(Vector2(cam,0),Vector2(x,y),t,1)
    draw_layers(world.front,cam,true)
    for i in ceili(world.span/320.0)+1:
        if world.gears.size(): cog(288+i*476-1.42*cam,361-(i%3)*13,200,-.23*t,Color(.27,.21,.34,1))
        var hook:=45+i*476-1.42*cam
        var theta:=.19*sin(t*1.7+i)-.29
        var fade:=smoothstep(12,66,absf(hook-tan(theta)*(v-4)-u))
        if world.chains.size(): chain(hook,91+i%2*52,23,theta,Color(.34,.27,.39,.09+.91*fade))
    tile("vignette",0,0,512,288,Color(.095,.05,.18,.64))
    foreground_fx(Vector2(cam,0),Vector2(u,v),Vector2(512,288),1)
    battle_hud(512)
    for i in world.tokens.size():
        draw_rect(Rect2(491-i*10,11,9,9),Color("191632",.83))
        draw_rect(Rect2(493-i*10,13,5,5),Color("ffdb83") if i<taken.size() else Color("534665"))
    if motion.meter>=0:
        draw_rect(Rect2(11,11,45,7),Color("191632",.83))
        for i in 6:
            draw_rect(Rect2(13+7*i,13,6,3),Color("ffdb83") if i<roundi(motion.meter*6) else Color("534665"))

func record():
    DirAccess.make_dir_recursive_absolute(capture)
    var abilities:=OS.get_environment("PIXEL_ABILITIES")=="1"
    if abilities:
        var probe:=FileAccess.open(capture+"/ability.csv",FileAccess.WRITE)
        for i in 100:
            advance(1 if i>=40 and i<=46 else 0,i==0 or i==17 or i==28,i<40,i>=40 and i<=56)
            probe.store_line("%s,%s,%s,%s,%s,%s,%s,%s"%[i,x,y,ground,motion.lift,motion.boost,motion.meter,vy])
        probe.close()
        reset(true)
    var records:=FileAccess.open(capture+"/positions.csv",FileAccess.WRITE)
    var trace:=FileAccess.open(capture+"/combat.csv",FileAccess.WRITE) if battle else null
    var pause:=0
    var start:=80 if abilities else 40
    var finish_ticks:=0
    for i in maxi(720,ceili(world.goal/3.2)+70+start+(150+battle.foes.size()*120 if battle else 0)):
        if battle and done:
            finish_ticks+=1
            if finish_ticks>42 and i>=720: break
        var jump:=false
        if ground>=0 and ground<platforms.size()-1:
            jump=roundf(pos(ground,t).x+platforms[ground].w-x)<13
        if abilities and (i==0 or i==17): jump=true
        if battle and ground==1 and pause<145: pause+=1
        var waiting:=pause>0 and pause<145
        var fire:=false
        if battle and pause>=76:
            for foe in battle.foes:
                if foe.hp<=0: continue
                var distance:=foe.pos.distance_to(Vector2(x,y))
                if distance<=battle.cfg.range and foe.shift==0: fire=true
                if foe.profile.boss and ground>0 and battle.cfg.weapon=="ranged" and distance<minf(140,battle.cfg.range-8): waiting=true
                if ground>0 and absf(foe.home.x-x)<23: waiting=true
        advance(1 if not waiting and i>=start and x<world.goal-6 else 0,jump and not waiting,jump or vy<0,abilities and i==40,fire)
        if trace: trace.store_line(combat_row())
        records.store_line("%s,%s,%s,%s,%s"%[tick,x,y,ground,falls])
        if i%2==0 and OS.get_environment("PIXEL_LOG")!="1":
            await RenderingServer.frame_post_draw
            get_viewport().get_texture().get_image().save_png(capture+"/%04d.png"%(i/2))
    records.close()
    if trace: trace.close()
    print("END ",x," ",y," ",falls," ",done)
    get_tree().quit(0 if done and falls==0 else 1)
