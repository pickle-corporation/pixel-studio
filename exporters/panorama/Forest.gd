extends ColorRect

@export_range(0, 1.8) var lanterns := 1.08
@export_range(0, 1) var rain := 0.38
@export_range(0, 1) var fog := 0.62
@export_range(0, 1) var wind := 0.33
@export_range(0, 1) var reflections := 1.0
@export_range(-1, 1) var camera_offset := 0.0
@export var auto_camera := true
@export var playing := true
var elapsed := 0.0
var config: Dictionary
var duration: float
var surface := ShaderMaterial.new()

func _ready():
    config = JSON.parse_string(FileAccess.get_file_as_string("res://travel.json"))
    duration = config.frames.size() * config.ms
    surface.shader = load("res://Surface.gdshader")
    material = surface
    var noise := Image.new()
    noise.load_png_from_buffer(FileAccess.get_file_as_bytes("res://images/field.bin"))
    for key in config.textures:
        if key == "field":
            continue
        var image := Image.new()
        var err := image.load_png_from_buffer(FileAccess.get_file_as_bytes("res://images/" + key + ".bin"))
        if err != OK:
            push_error("PNG " + key)
            get_tree().quit(1)
            return
        if key == "material":
            # Stay within eight custom textures in the compatibility renderer.
            for y in range(256):
                for x in range(256):
                    var color := image.get_pixel(x,y)
                    color.a = noise.get_pixel(x,y).r
                    image.set_pixel(x,y,color)
        param(key, ImageTexture.create_from_image(image))
    param("size", Vector2(config.w,config.h))
    param("res", Vector2(config.width,config.height))
    param("lamp", Vector2(config.lx,config.ly))
    param("skyline",config.skyline)
    param("moon",config.moon)
    seek(0.0)
    var target := OS.get_environment("PIXEL_CAPTURES")
    if target.is_empty():
        return
    playing = false
    for shot in config.shots:
        rain = shot.rain
        lanterns = shot.lum
        fog = shot.fog
        wind = shot.wind
        reflections = shot.reflection
        param("detail",int(shot.detail))
        seek(shot.ms)
        await RenderingServer.frame_post_draw
        var frame := get_viewport().get_texture().get_image()
        if frame.save_png(target.path_join("godot-" + shot.id + ".png")) != OK:
            get_tree().quit(1)
            return
        print("Godot ",shot.id," ",frame.get_size())
    get_tree().quit()

func param(key, value):
    surface.set_shader_parameter(key,value)

func seek(ms: float):
    elapsed = fposmod(ms,duration)
    var f = config.frames[int(elapsed/config.ms)]
    var k = sin(elapsed*TAU/duration)*0.88 if auto_camera else camera_offset
    param("cam",k*config.camera)
    param("time",elapsed/1000.0)
    param("scale",f.scale)
    param("foot",Vector2(f.x,f.y))
    param("pose",Vector2(f.u,f.v))
    param("hand",Vector2(f.lx,f.ly))
    param("soleL",Vector3(f.ax,f.ay,f.a))
    param("soleR",Vector3(f.bx,f.by,f.b))
    param("rain",rain)
    param("fog",fog)
    param("wind",wind)
    param("reflection",reflections)
    param("lum",lanterns)

func _process(delta):
    if playing:
        seek(elapsed+delta*1000.0)

func _unhandled_key_input(event):
    if event.is_pressed() and not event.echo:
        match event.keycode:
            KEY_SPACE: playing = not playing
            KEY_LEFT: playing = false; seek(elapsed-config.ms)
            KEY_RIGHT: playing = false; seek(elapsed+config.ms)
            KEY_R: rain = 1.0 if rain < 0.5 else 0.0
            KEY_L: lanterns = 0.0 if lanterns > 0 else 1.08
        seek(elapsed)
