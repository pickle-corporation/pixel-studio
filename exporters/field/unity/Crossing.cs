using System;
using System.Collections.Generic;
using System.IO;
using UnityEngine;
using static UnityEngine.Mathf;

namespace PixelStudio {
    public sealed class Crossing : MonoBehaviour {
        // MOTION
        Motion motion;
        float remainder;
        bool actionPending, firePending;
        [Serializable] public class Wall {
            public Vector2[] points;
            public bool Blocks(Vector2 p) {
                bool hit = false;
                Vector2 prev = points[points.Length-1];
                foreach (var v in points) {
                    if ((p.y < v.y) != (p.y < prev.y) && p.x < (prev.x-v.x)*(p.y-v.y)/(prev.y-v.y)+v.x)
                        hit = !hit;
                    prev = v;
                }
                return hit;
            }
        }
        [Serializable] public class Door { public float x, y, radius; public int target; }
        [Serializable] public class Source { public float x, y, power; }
        [Serializable] public class Bound { public float x, top, bottom; }
        [Serializable] public class Rock { public float x, y, rx, ry; }
        [Serializable]
        public class Plane {
            public string file, key;
            public float x, y, w, h, depth, parallax;
            public bool flip;
        }
        [Serializable]
        public class Effect {
            public string kind;
            public float x, y, w, h, strength;
            [NonSerialized] public float bend, speed;
            public bool Inside(Vector2 p) {
                var d = new Vector2((p.x - x) / w, (p.y - y) / h);
                return d.sqrMagnitude <= .25f;
            }
        }
        [Serializable]
        public class AirLayer {
            public string brush;
            public float x, y, w, h, alpha, speed;
            public int color;
        }
        [Serializable]
        public class Field {
            public Combat.Config combat;
            public AttackFX attackFX;
            public SceneFX[] effects;
            public Vector2[] enemies;
            public AirLayer[] air;
            public float[] lux, windLux;
            public float mist;
            public Door[] doors;
            public Wall[] walls;
            public Source[] lamps;
            public string id, title, subject, climate, sprite, form;
            public int width, height, vw, vh, facing;
            public float pace, @base, origin, slope, ax, ay, bx, by, edge, scroll;
            public bool perspective, custom, courtyard;
            public Vector2 spawn;
            public Bound[] bounds;
            public Rock[] rocks;
            public Plane[] layers;
            public Effect[] fx;

            public bool Clear(Vector2 p) {
                if (p.x < bounds[0].x || p.x > bounds[bounds.Length - 1].x) return false;
                for (int i = 1; i < bounds.Length; i++) {
                    Bound a = bounds[i - 1], b = bounds[i];
                    if (p.x > b.x) continue;
                    float t = (p.x - a.x) / (b.x - a.x);
                    if (p.y < Lerp(a.top, b.top, t) || p.y > Lerp(a.bottom, b.bottom, t)) return false;
                    break;
                }
                if (walls != null) foreach (var wall in walls) if (wall.Blocks(p)) return false;
                foreach (var r in rocks) {
                    var d = new Vector2((p.x - r.x) / r.rx, (p.y - r.y) / r.ry);
                    if (d.sqrMagnitude < 1) return false;
                }
                return true;
            }

            public Vector2 Project(Vector2 p) => new Vector2(ax * p.x + bx - Max(0, p.x - edge) * scroll, ay * p.y + by);
        }
        [Serializable] public class Book { public Field[] scenes; }
        struct Mark { public Vector2 p; public float age, size; public bool water; }
        readonly List<Mark> marks = new List<Mark>();
        readonly Dictionary<string, Effect> effects = new Dictionary<string, Effect>();
        readonly Dictionary<string, Texture2D> textures = new Dictionary<string, Texture2D>();
        readonly Dictionary<(string, int, int), Sprite> sprites = new Dictionary<(string, int, int), Sprite>();
        readonly List<SpriteRenderer> pool = new List<SpriteRenderer>();
        Camera view;
        Material reveal, regular;
        MaterialPropertyBlock props;
        int cursor, index, direction, gait, bikeRow;
        float phase, time, speed, distance, steer;
        Vector2 position, velocity, cameraPos;
        Book book;
        Field field;
        bool Riding => field.subject == "bike";
        float Scale => field.@base + (position.y - field.origin) * field.slope;
        float Fx(string kind) => effects.TryGetValue(kind, out var zone) ? zone.strength : 0;
        static Color Tint(int rgb, float a = 1) =>
            new Color((rgb >> 16) / 255f, ((rgb >> 8) & 255) / 255f, (rgb & 255) / 255f, Clamp01(a));

        Sprite Image(string name, int col = 0, int row = 0, int w = 0, int h = 0) {
            var key = (name, col, row);
            if (sprites.TryGetValue(key, out var sprite)) return sprite;
            if (!textures.TryGetValue(name, out var tex)) {
                if (name == "") tex = Texture2D.whiteTexture;
                else {
                    tex = new Texture2D(2, 2, TextureFormat.RGBA32, false);
                    var data = Resources.Load<TextAsset>("Crossing/" + name);
                    if (!data || !tex.LoadImage(data.bytes, true)) throw new IOException("Missing texture: " + name);
                    tex.filterMode = FilterMode.Point;
                    tex.wrapMode = TextureWrapMode.Clamp;
                }
                textures[name] = tex;
            }
            if (w == 0) { w = tex.width; h = tex.height; }
            var rect = new Rect(col * w, tex.height - (row + 1) * h, w, h);
            return sprites[key] = Sprite.Create(tex, rect, Vector2.up, 1, 0, SpriteMeshType.FullRect);
        }

        SpriteRenderer Paint(Sprite sprite, float x, float y, float w, float h, Color color, float angle = 0) {
            if (cursor == pool.Count) {
                var layer = new GameObject("Plane").AddComponent<SpriteRenderer>();
                layer.transform.SetParent(transform, false);
                layer.sortingOrder = cursor;
                if (!regular) regular = layer.sharedMaterial;
                pool.Add(layer);
            }
            var r = pool[cursor++];
            r.enabled = true;
            r.sharedMaterial = regular;
            r.SetPropertyBlock(null);
            r.sprite = sprite;
            r.color = color;
            r.transform.localPosition = new Vector3(Round(x), -Round(y), 0);
            r.transform.localScale = new Vector3(w / sprite.rect.width, h / sprite.rect.height, 1);
            r.transform.localRotation = Quaternion.Euler(0, 0, angle);
            return r;
        }
        void Box(float x, float y, float w, float h, int c, float a = 1) =>
            Paint(Image(""), x, y, w, h, Tint(c, a));
        void Glow(float x, float y, float w, float h, int c, float a) =>
            Paint(Image("glow"), x - w / 2, y - h / 2, w, h, Tint(c, a));
        void Start() {
            props = new MaterialPropertyBlock();
            book = JsonUtility.FromJson<Book>(Resources.Load<TextAsset>("Crossing/scenes").text);
            view = new GameObject("Main Camera").AddComponent<Camera>();
            view.tag = "MainCamera";
            view.transform.SetParent(transform, false);
            view.orthographic = true;
            view.clearFlags = CameraClearFlags.SolidColor;
            view.backgroundColor = Color.black;
            var shader = Resources.Load<Shader>("Crossing/Tree");
            if (shader) reveal = new Material(shader);
            Select(0);
        }

        void Select(int slot) {
            motion = new Motion();
            remainder = 0;
            actionPending = firePending = false;
            field = book.scenes[index = slot % book.scenes.Length];
            BeginBattle(field.combat,field.enemies,field.attackFX);
            effects.Clear();
            marks.Clear();
            foreach (var f in field.fx) {
                f.bend = f.speed = 0;
                effects[f.kind] = f;
            }
            position = field.spawn;
            BeginFX(field.effects,field.Project(position));
            velocity = Vector2.zero;
            time = phase = distance = steer = 0;
            gait = bikeRow = 0;
            direction = field.facing;
            speed = 780;
            cameraPos = CameraTarget();
            view.transform.localPosition = new Vector3(field.vw / 2, -field.vh / 2, -10);
            Draw();
        }
        void OnDestroy() {
            if (!Application.isPlaying) return;
            foreach (var sprite in sprites.Values) Destroy(sprite);
            foreach (var pair in textures) if (pair.Key != "") Destroy(pair.Value);
            if (reveal) Destroy(reveal);
        }
        static int Held(KeyCode arrow, KeyCode key, KeyCode alternate = KeyCode.None) =>
            Input.GetKey(arrow) || Input.GetKey(key) || Input.GetKey(alternate) ? 1 : 0;
        void Update() {
            if (Unlocked && Input.GetKeyDown(KeyCode.Tab)) Select(index + 1);
            if (Unlocked && Input.GetKeyDown(KeyCode.E) && field.doors != null)
                foreach (var door in field.doors)
                    if (Vector2.Distance(position, new Vector2(door.x,door.y)) <= door.radius) {
                        Select(door.target);
                        break;
                    }
            if (Input.GetKeyDown(KeyCode.R)) Select(index);
            int x = Held(KeyCode.RightArrow, KeyCode.D) - Held(KeyCode.LeftArrow, KeyCode.A, KeyCode.Q);
            int y = Held(KeyCode.DownArrow, KeyCode.S) - Held(KeyCode.UpArrow, KeyCode.W, KeyCode.Z);
            Advance(new Vector2(x, y), Input.GetKey(KeyCode.LeftShift) || Input.GetKey(KeyCode.RightShift), Min(Time.deltaTime, .05f), Input.GetKey(KeyCode.X) || Input.GetKeyDown(KeyCode.X), Input.GetKey(KeyCode.F) || Input.GetKeyDown(KeyCode.F));
            Draw();
        }
        Vector2 CameraTarget() => new Vector2(
            Clamp(position.x + velocity.x * .32f - field.vw / 2, 0, field.width - field.vw),
            Clamp(position.y + velocity.y * .08f - 38 - field.vh / 2, 0, field.height - field.vh));
        public void Advance(Vector2 input, bool run, float dt, bool action = false, bool fire = false) {
            const float step = 1f / 60;
            actionPending |= action;
            firePending |= fire;
            remainder += dt;
            while (remainder >= step) {
                remainder -= step;
                Tick(input, run, step, actionPending || action, firePending || fire);
                actionPending = firePending = false;
            }
        }
        void Tick(Vector2 input, bool run, float dt, bool action, bool fire) {
            TickFX();
            if (battle!=null && battle.hp==0) {
                if (++defeatTicks>=48) Select(index);
                return;
            }
            time += dt;
            if (Riding) {
                float target = input.x < 0 ? 0 : run ? 1230 : input.x > 0 ? 1060 : 780;
                speed = Lerp(speed, target, 1 - Exp(-dt * 3.5f));
                distance += speed * dt;
                steer = Lerp(steer, input.y * 151, 1 - Exp(-dt * 15));
                position.y = Clamp(position.y + steer * dt, 232, 327);
                position.x = 277 + (speed - 780) * .068f;
                bikeRow = Abs(steer) > 48 && position.y > 232 && position.y < 327 ? (steer < 0 ? 3 : 4) : target < 500 ? 1 : target > 1000 ? 2 : 0;
                return;
            }
            for (int i = marks.Count - 1; i >= 0; i--) {
                var m = marks[i];
                m.age += dt;
                if (m.water && m.age > 1) marks.RemoveAt(i); else marks[i] = m;
            }
            bool moving = input.sqrMagnitude > 0;
            bool boosting=motion.boost>0;
            motion.step(dt, true, false, action, false, moving);
            if (!boosting && motion.boost>0) EmitFX("dash",field.Project(position),input.x<0);
            int next = moving ? (run ? 2 : 1) : gait;
            float pace = field.perspective ? Scale : field.pace;
            float stride = (next == 2 ? 78 : 52) * pace;
            float rate = stride * motion.scale / (next == 2 ? .64f : 1.12f);
            var targetV = input.normalized * rate;
            float acceleration = rate / (moving ? .12f : .08f);
            int steps = CeilToInt(dt * Max(125 * Max(1, pace), motion.boost * .5f));
            float seconds = dt / steps, travel = 0;
            for (int i = 0; i < steps; i++) {
                var old = velocity;
                float ramp = Min(seconds, (targetV - old).magnitude / acceleration);
                velocity = Vector2.MoveTowards(old, targetV, acceleration * seconds);
                var step = velocity * seconds - (velocity - old) * (.5f * ramp);
                if (motion.boost > 0) step = input.normalized * motion.boost * seconds;
                if (step.sqrMagnitude == 0) break;
                var projected = new Vector2(step.x, step.y * .405f);
                if (!field.Clear(position + projected)) {
                    if (step.x != 0 && step.y != 0 && field.Clear(position + Vector2.right * step.x))
                        projected.y = step.y = velocity.y = 0;
                    else if (step.x != 0 && step.y != 0 && field.Clear(position + Vector2.up * projected.y))
                        projected.x = step.x = velocity.x = 0;
                    else { velocity = Vector2.zero; break; }
                }
                position += projected;
                travel += step.magnitude;
                direction = (8 + RoundToInt(Atan2(step.y, step.x) * 4 / PI)) % 8;
            }
            float advance = travel > 0 ? travel / stride : dt / 1.6f;
            int contacts = field.form == "wheel" ? 12 : 2;
            if (field.form != "hover" && travel > 0 && (gait == 0 || Floor(phase * contacts) != Floor((phase + advance) * contacts))) {
                var foot = position + new Vector2(-Sin(direction * PI / 4), Cos(direction * PI / 4) * .405f) * (phase < .5f ? 5 : -5) * Scale;
                if (field.form == "wheel") foot = position;
                bool wet = Fx("water") > 0 && effects["water"].Inside(foot);
                if (wet || Fx("tracks") > 0) {
                    if (marks.Count >= 160) marks.RemoveAt(0);
                    marks.Add(new Mark { p = foot, size = Scale * (next == 2 ? 1 : .75f), water = wet });
                }
            }
            if (battle!=null) {
                battle.step(position,new Vector2(Cos(direction*PI/4),Sin(direction*PI/4)),fire,motion.boost>0,field.Clear);
                CombatFX(field.Project(position),true);
                if (battle.swing>0) direction=(8+RoundToInt(Atan2(battle.aim.y,battle.aim.x)*4/PI))%8;
            }
            gait = velocity.sqrMagnitude > 0 ? next : 0;
            phase = (phase + advance) % 1;
            cameraPos = Vector2.Lerp(cameraPos, CameraTarget(), 1 - Exp(-6 * dt));
            foreach (var f in field.fx) if (f.kind == "plants") {
                float delta = f.x - position.x;
                float push = Abs(delta) < f.w * .65f && Abs(f.y - position.y) < f.h * .7f ? Sign(delta) * .64f : 0;
                f.speed += ((push - f.bend) * 115 - 12 * f.speed) * dt;
                f.bend += f.speed * dt;
            }
        }
        void Draw() {
            cursor = 0;
            view.orthographicSize = Max(field.vh * .5f, field.vw / (2 * view.aspect));
            float y = cameraPos.y;
            if (field.courtyard) {
                float travel = field.height - field.vh;
                y = Max(0, (y - 33) * travel / (travel - 33));
            }
            var cam = new Vector2(Round(cameraPos.x), Round(y));
            var feet = field.Project(position) - cam;
            float scale = Scale * (field.custom ? 1 - .48f * Fx("scale") : 1);
            if (field.subject == "rig") DrawRig(cam,feet);
            else if (Riding) Ride(feet, scale, cam);
            else {
                foreach (var l in field.layers) if (l.depth == -1) Layer(l, cam, feet, scale);
                Atmosphere(cam);
                foreach (var l in field.layers) if (l.depth >= 0 && l.depth <= position.y) Layer(l, cam, feet, scale);
                foreach (var f in field.fx) {
                    if (f.kind == "plants") Plants(f, cam);
                    if (f.kind == "fire" && f.y <= position.y) Fire(f, cam);
                }
                foreach (var m in marks) {
                    var p = field.Project(m.p) - cam;
                    if (m.water) {
                        float d = (6 + 58 * m.age) * m.size;
                        Paint(Image("ring"), p.x - d / 2, p.y - d / 10, d, d / 5, Tint(0xcaefff, (1 - m.age) * Fx("water")));
                        for (int i = 0; i < 9; i++) {
                            float t = m.age * 2.7f;
                            if (t < 1) Box(p.x + Cos(i * 2.4f) * t * 23, p.y - 4 * t * (1 - t) * (10 + i) * m.size, 1, 2, 0xf5fbfe, 1 - t);
                        }
                    }
                    else {
                        Box(p.x - 5 * m.size, p.y, 10 * m.size, 4 * m.size, 0xaccfe8, Fx("tracks"));
                        Box(p.x - 5 * m.size, p.y - 1, 9 * m.size, 3 * m.size, 0x20365f, Fx("tracks") * .85f);
                    }
                }
                BackdropFX(cam,feet,new Vector2(field.vw,field.vh),1.4f,gait!=0);
                Walk(feet, scale);
                foreach (var l in field.layers) if (l.depth > position.y) Layer(l, cam, feet, scale);
                foreach (var f in field.fx) if (f.kind == "fire" && f.y > position.y) Fire(f, cam);
                Particles();
            }
            ForegroundFX(cam,feet,new Vector2(field.vw,field.vh),1.4f);
            BattleHud(field.vw);
            for (int i = cursor; i < pool.Count; i++) pool[i].enabled = false;
        }
        float Exposure(float[] data) {
            var p = position / 16;
            int i = Min(58,(int)p.x) + 60 * Min(32,(int)p.y);
            float u = p.x % 1;
            return Lerp(Lerp(data[i],data[i+1],u), Lerp(data[i+60],data[i+61],u), p.y % 1) * .01f;
        }
        void DrawRig(Vector2 cam, Vector2 feet) {
            float blend = .5f - .5f * Cos(time * 1.15f);
            float sun = Lerp(Exposure(field.lux), Exposure(field.windLux),blend), warmth = 0;
            foreach (var l in field.layers) {
                if (l.depth == -1)
                    Paint(Image(l.file),-cam.x,-cam.y,l.w,l.h,Tint(0xffffff,l.key=="wind"?blend:1));
                else if (l.depth <= position.y && l.key.StartsWith("prop",StringComparison.Ordinal))
                    Paint(Image(l.file),l.x-cam.x,l.y-cam.y,l.w,l.h,Color.white);
            }
            foreach (var lamp in field.lamps) {
                float power = lamp.power*(.78f+.13f*Sin(time*4+lamp.x)+.09f*Cos(time*13));
                Glow(lamp.x-cam.x,lamp.y-cam.y,102,102,0xffb14d,power*.33f);
                warmth += power*Exp(-(position-new Vector2(lamp.x,lamp.y+39)).sqrMagnitude/4200);
            }
            for (int i=0;i<2;i++) {
                float x = Repeat(time*(i==1?11:-7)-cam.x*(i==1?1:.84f),512)-512;
                float y = (i==1?225:135)-cam.y*.5f+Sin(time*.72f+i)*6;
                for (;x<field.vw;x+=512) Paint(Image("mist"),x,y-66,512,132,Tint(0xa7cee5,field.mist*(i==1?.14f:.19f)));
            }
            BackdropFX(cam,feet,new Vector2(field.vw,field.vh),1.4f,gait!=0);
            float k = .88f+sun*.32f;
            var glow = new Color(k+warmth*.32f,k+warmth*.11f,.96f+sun*.16f-warmth*.13f);
            Paint(Image(field.sprite+gait,FloorToInt(phase*24),direction,160,160),feet.x-60,feet.y-112,160,160,glow*FlashColor);
            DrawBattle(cam,position,time,1.4f);
            Particles();
            foreach (var l in field.layers) {
                if(l.depth <= position.y) continue;
                float x=l.x-cam.x, y=l.y-cam.y;
                if(l.depth==9999) {
                    x=l.x-cameraPos.x*l.parallax+Sin(time*1.6f+l.parallax*5)*2;
                    y=l.y-cameraPos.y*(1+.29f*(l.parallax-1));
                }
                var item=Paint(Image(l.file),x,y,l.w,l.h,Color.white);
                if (!reveal) continue;
                item.sharedMaterial=reveal;
                props.SetVector("_Crown",Vector4.zero);
                props.SetVector("_Reveal",new Vector4(feet.x,-feet.y+36,1,1));
                item.SetPropertyBlock(props);
            }
        }
        void Layer(Plane l, Vector2 cam, Vector2 feet, float scale) {
            float shift = (field.spawn.x - position.x) * l.parallax;
            float x = l.x - cam.x + shift, y = l.y - cam.y;
            bool front = l.depth > position.y;
            bool prop = l.depth >= 0 && l.depth < 9999;
            bool tree = l.key.StartsWith("tree-", StringComparison.Ordinal);
            if (tree) x -= shift;
            if (prop) Glow(x + l.w / 2, l.depth - cam.y, l.w * .77f, 19, 0x04101c, .8f);
            var r = Paint(Image(l.file), x + (l.flip ? l.w : 0), y, l.flip ? -l.w : l.w, l.h, Color.white);
            if (reveal && prop) {
                r.sharedMaterial = reveal;
                props.SetVector("_Crown", new Vector4(tree ? shift : 0, .04f, 0, 0));
                props.SetVector("_Reveal", new Vector4(feet.x, -feet.y + 36 * scale, scale, front ? 1 : 0));
                r.SetPropertyBlock(props);
            }
            if (l.depth == 9999 && Fx("leaves") > 0)
                Glow(x + l.w * .5f, y + l.h * .72f, 190, 120, 0xd6ff5e, Fx("leaves") * (.25f + .08f * Sin(time)));
            if (prop && Fx("reflection") > 0) {
                float u = x + l.w * (.53f + .19f * Sin(time + position.x * .015f));
                Glow(u, y + l.h * .34f, 60, 8, 0xffddb4, .58f * Fx("reflection"));
            }
        }
        void DrawAir() {
            if (field.air == null) return;
            float shift = -8 + Round(7 * (320 - position.x) / 320);
            foreach (var l in field.air) {
                float x = shift + l.x * 1.025f, y = l.y, a = l.alpha;
                switch (l.brush) {
                    case "mist":
                        float start = Repeat(time * l.speed + y * 3, l.w) - l.w;
                        for (float left = start; left < field.vw; left += l.w)
                            Paint(Image("mist"), left, y - l.h / 2 + Sin(time * .72f + y) * 4, l.w, l.h, Tint(l.color, a));
                        break;
                    case "rays":
                        Paint(Image("rays"), l.x - l.w / 2 + Sin(time) * 7, y - l.h / 2, l.w, l.h, Tint(l.color, a));
                        break;
                    case "lamp":
                        a *= .92f + .05f * Sin(11 * time + l.x) + .03f * Cos(19 * time);
                        Glow(x, y, l.w * 1.55f, l.h * 1.55f, l.color, a);
                        Glow(x, y, l.w * .48f, l.h * .48f, 0xffb23a, a);
                        Glow(x, y, 17, 19, 0xfff5b2, a);
                        break;
                    case "crystal":
                        Glow(x, y, l.w * 1.4f, l.h * 1.4f, l.color, a * (.76f + .24f * Sin(time * 2.4f + l.x * .018f)));
                        float spark = a * Pow(Max(0, Sin(l.x + time * 2.1f)), 9);
                        Glow(x, y, 31, 4, 0xffffff, spark);
                        Glow(x, y, 4, 26, 0xffffff, spark);
                        break;
                    case "glow": Glow(l.x, y, l.w, l.h, l.color, a); break;
                }
            }
        }
        void Atmosphere(Vector2 cam) {
            DrawAir();
            foreach (var f in field.fx) {
                float x = f.x - cam.x, y = f.y - cam.y, a = f.strength;
                switch (f.kind) {
                    case "haze":
                        if (field.custom) {
                            for (int i = 0; i < 6; i++)
                                Glow(x + f.w * (i - 2.5f) / 6 + Sin(time * .24f + i) * 25, y + Sin(i * 4 + time * .2f) * 22, f.w * .76f, f.h * .92f, 0x91cafa, .46f * a);
                        } else Glow(field.vw * .51f, field.vh * .43f, field.vw * 1.78f, field.vh * .91f, 0xa0d4ff, .52f * a);
                        break;
                    case "water":
                        if (f.h < 65) {
                            for (int row = 0; row < f.h; row++) {
                                float u = (row + .5f) * 2 / f.h - 1;
                                float width = f.w * Sqrt(1 - u * u) + 7 * Sin(row * 4.8f);
                                float left = x - width / 2 + 6 * Sin(row * 1.3f) + 4 * Cos(row * .6f);
                                float line = y + row - f.h / 2;
                                Box(left, line, width, 1.5f, 0x29233e, a * .82f);
                                Box(left + 3, line, width - 6, 1.5f, 0x6879ac, a * (.48f + u * .16f));
                                Box(left + width * (.32f + .14f * Sin(row * 2 + time)), line, width * (.24f + .14f * Cos(row * 3 - time)), 1, 0xffcc79, a * .79f);
                            }
                        }
                        else Paint(Image("oval"), x - f.w / 2, y - f.h / 2, f.w, f.h, Tint(0x74c9e8, .05f * a));
                        for (int i = 0; i < 38; i++) {
                            float v = Sin(i * 13.4f);
                            Box(x + .46f * f.w * Sin(i * 3.1f) * Cos(v * 1.5f), y + .45f * f.h * v, 2 + i % 8, 1, 0xfffad6, a * Pow(Max(0, Sin(i + time * 2)), 4) * .98f);
                        }
                        break;
                    case "sunset":
                        Glow(x, y, 385, 306, 0xff9f37, .68f * a);
                        Glow(x, y, 88, 88, 0xffedb5, a);
                        break;
                    case "rays":
                        Paint(Image("rays"), x - f.w + Sin(time * .57f) * 7, y - f.h * .6f, f.w * 2, f.h * 1.4f, Tint(0xfffbc3, a * (field.custom ? .38f : .88f)));
                        break;
                    case "leaves": Glow(x, y, 232, 96, 0xeefe62, a * .19f); break;
                    case "bloom":
                    case "contrast":
                        Glow(x, y, f.w * 1.6f, f.h * 1.4f, 0xff9440, a * (.54f + .06f * Sin(time * 13)));
                        break;
                }
            }
        }
        void Plants(Effect f, Vector2 cam) {
            float x = f.x - cam.x, y = f.y - cam.y + (field.custom ? 0 : f.h * .42f);
            for (int i = -2; i <= 2; i++) {
                float sway = f.bend + i * .22f + Sin(i + time * 2) * .06f;
                float dx = x + i * f.w * .085f, h = f.h * (.75f - .1f * Abs(i));
                Paint(Image("oval"), dx - 1, y, 2, -h, Tint(0x316445, f.strength), -sway * 57);
                float u = dx + h * Sin(sway), v = y - h * Cos(sway);
                for (int petal = 0; petal < 7; petal++) {
                    float j = petal * 1.65f;
                    float px = u + (petal % 2 == 0 ? 1 : -2) - j * Sin(sway);
                    float py = v - 6 + j * Cos(sway);
                    Box(px, py, 2 + petal * .35f, 3, petal < 3 ? 0xbda6ed : 0x66569c, f.strength);
                    Box(px, py, 1, 1, 0xf7ddff, f.strength * .85f);
                }
                if (Abs(f.bend) > .08f) Box(u + Sin(time * 5 + i) * 13, v - Cos(i + time * 3) * 12, 2, 2, 0xffef99, f.strength);
            }
        }
        void Fire(Effect f, Vector2 cam) {
            float x = f.x - cam.x, y = f.y - cam.y, a = f.strength;
            Glow(x, y, 289, 90, 0xff6318, .69f * a);
            Glow(x, y - 23, 124, 145, 0xffbd3d, (.72f + .08f * Sin(time * 16)) * a);
            Paint(Image("flame", (int)(time * 22) % 24, 0, 80, 86), x - f.w / 2, y - f.h, f.w, f.h, Tint(0xffffff, a));
            for (int i = 0; i < 24; i++) {
                float life = Repeat(i * .383f + time * (.47f + i % 4 * .11f), 1);
                Box(x + Sin(i * 7 + life * 3) * 17 + life * 18, y - 25 - life * 71, 1, 2, 0xffd26e, a * (1 - life));
            }
        }
        void Walk(Vector2 p, float s) {
            bool knight = field.subject == "knight";
            bool cast = field.subject == "cast";
            int w = cast ? 128 : knight ? 208 : 80, h = cast ? 128 : knight ? 152 : 96;
            int col = (int)(phase * (gait == 0 ? 8 : 16));
            var sprite = Image(cast ? field.sprite : field.subject, col, gait * 8 + direction, w, h);
            float x = p.x - w * s / 2, y = p.y - (cast ? 112 : knight ? 120 : 80) * s;
            float a = !field.custom && effects.ContainsKey("scale") ? Fx("scale") : 1;
            float sunset = Fx("sunset");
            bool wet = Fx("water") > 0 && effects["water"].Inside(position);
            if (wet || (Fx("reflection") > 0 && !knight)) {
                float ratio = .57f;
                if (wet) ratio = Min(ratio, Max(0, effects["water"].y + effects["water"].h * .5f - position.y) / (p.y - y));
                if (ratio > 0) Paint(sprite, x, p.y + (p.y - y) * ratio, s * w, -s * h * ratio, Tint(0x86cce0, .42f * a));
            }
            if (sunset > 0) {
                float angle = position.x > effects["sunset"].x ? 54 : -54;
                var pivot = Quaternion.Euler(0, 0, angle) * new Vector3(s * w * .5f, (p.y - y) * .81f, 0);
                Paint(sprite, p.x - pivot.x, p.y + pivot.y, s * w, -s * h * .81f, Tint(0x170c29, .64f * sunset), angle);
                Paint(sprite, x - 2, y - 1, s * w, s * h, Tint(0xffcc50, sunset));
            }
            Glow(p.x, p.y, s * 62, s * 11, 0x081119, a);
            bool behind = direction >= 5;
            if (behind) Lamp(p, s);
            Color lit = Tint(0xffffff, a);
            if (field.air != null) foreach (var l in field.air) {
                if (l.brush != "lamp" && l.brush != "crystal") continue;
                var center = new Vector2(-8 + Round(7 * (320 - position.x) / 320) + l.x * 1.025f, l.y);
                float gain = Clamp01(1 - Vector2.Distance(center, position - new Vector2(0, 32)) / l.w);
                lit *= Color.Lerp(Color.white, l.brush == "lamp" ? new Color(1.35f, 1.1f, .82f) : new Color(1.23f, .92f, 1.33f), gain);
            }
            Paint(sprite, x, y, s * w, s * h, lit);
            if (!behind) Lamp(p, s);
            if (knight && Fx("reflection") > 0) {
                float glint = Pow(Max(0, Cos(time * 2 + position.x * .03f)), 8) * Fx("reflection");
                Glow(p.x + Sin(time) * 9 * s, p.y - 68 * s, 31, 5, 0xfff8ac, glint);
            }
        }
        void Lamp(Vector2 p, float s) {
            if (Fx("lamp") <= 0) return;
            float x = p.x + (direction >= 2 && direction <= 5 ? -15 : 15) * s;
            float y = p.y - (31 + Sin(phase * PI * 2) * 3) * s;
            foreach (var l in field.layers) if (l.depth == -2)
                Paint(Image(l.file), x + l.x * s, y + l.y * s, l.w * s, l.h * s, Color.white);
            Glow(x, y, 186, 159, 0xff8129, .42f + .04f * Sin(time * 8));
            Glow(x, p.y, 119, 21, 0xffa644, .21f);
            Glow(x, y, 39, 39, 0xffed9b, .88f);
        }
        void Particles() {
            bool crystal = field.climate == "crystal";
            float snow = Fx("snow"), flies = Fx("fireflies"), rays = Fx("rays");
            int count = snow > 0 ? 145 : 55;
            for (int i = 0; i < count; i++) {
                float d = 1 + i % 3;
                float x = Repeat(i * 137 + Sin(i + time * .71f) * 11 + time * (snow > 0 ? 11 : 2), field.vw);
                float y = Repeat(i * 83 + time * (snow > 0 ? 17 + 12 * d : 3), field.vh);
                if (snow > 0) Box(x, y, d, d, 0xf0faff, snow * (.37f + i % 7 * .09f));
                float a = Pow(Max(0, Sin(i * 3 + time)), 2);
                if (flies > 0 && i < 41) Glow(x, y, 14, 14, crystal ? 0xee69fe : 0xbeff72, flies * a * .71f);
                if (snow == 0 || flies > 0)
                    Box(x, y, d * .7f, 1.3f, crystal ? 0xffeaff : 0xffef99, a * (.46f + .45f * Max(flies, rays)));
            }
            if (Fx("vignette") > 0) {
                Paint(Image("vignette"), 0, 0, field.vw, field.vh, Tint(0x03051a, Fx("vignette")));
                if (snow > 0 || Fx("lamp") > 0)
                    Paint(Image("vignette"), 0, 0, field.vw, field.vh, Tint(0x020526, .84f * Fx("vignette")));
            }
        }
        void Ride(Vector2 p, float s, Vector2 cam) {
            float blur = Fx("speed") * Min(1, speed / 1130);
            var sky = field.layers[0];
            float horizon = -12 - speed / 135;
            Paint(Image(sky.file), horizon, sky.y, sky.w, sky.h, Color.white);
            for (int i = 1; i <= 4 && blur > 0; i++) {
                float offset = (i % 2 == 0 ? 1 : -1) * ((i + 1) / 2) * blur;
                Paint(Image(sky.file), horizon + offset, sky.y, sky.w, sky.h, Tint(0xffffff, blur / (1 + i)));
            }
            for (int i = 0; i < 6; i++) {
                float u = Repeat(100 + i * 223 - distance * .14f + 106, 1338) - 106;
                if (u > 675) continue;
                float top = i == 0 ? 60 : 94 + i * 19 % 62;
                float w = 22 + i * 7 % 14, spread = blur * 12;
                for (int j = -3; j <= 3; j++) {
                    float left = u + j * spread / 3;
                    Box(left, top, w, 191 - top, 0x261947, .28f);
                    Box(left + 15, top + (190 - top)*.62f, w + 14, (190 - top)*.39f, 0x432855, .18f);
                }
                for (int floor = 0; floor * 6 < 185 - top; floor++) {
                    float row = top + 5 + floor * 6;
                    Box(u - spread*.5f, row, w + spread, 1, (i + floor) % 4 == 0 ? 0xf98ca2 : 0x92b7ff, .42f);
                }
                Glow(u + w/2, 173, 151, 77, 0xeb788a, .53f);
            }
            Box(0, 187, 640, 14, 0x1d1835);
            Box(0, 188, 640, 2, 0xff8595);
            Box(0, 201, 640, 159, 0x201635);
            for (int i = 0; i < 11; i++) {
                Box(0, 203 + i * 2, 640, 1, 0xb0658e, .6f - i * .04f);
                float u = Repeat(i * 79 - distance * .69f, 790) - 80;
                Box(u, 209, 59, 3, 0xf45588);
                Glow(u + 30, 209, 92, 16, 0xff588e, .8f);
            }
            Box(0, 233, 640, 127, 0x372740);
            for (int i = 0; i < 220; i++) {
                float y = Repeat(i * 81, 126);
                float u = Repeat(i * 317 - distance * (.64f + y * .006f), 850) - 175;
                Box(u, y + 234, 15 + (i % 11) * 15 * blur, 1 + i % 2, i % 3 == 0 ? 0xc36388 : 0x100c27, .18f);
            }
            Glow(380, 269, 513, 81, 0xe36989, .29f);
            BackdropFX(cam,p,new Vector2(field.vw,field.vh),1.4f,true);
            var bike = Image("bike", (int)(distance / 32) % 12, bikeRow, 336, 208);
            float x = p.x - 168 * s;
            Paint(bike, x, p.y + 190 * s * .57f, 336 * s, -208 * s * .57f, Tint(0x7969bb, .48f));
            Glow(p.x, p.y, 368 * s, 27 * s, 0x0b051c, 1);
            Glow(p.x + 90 * s, p.y, 140, 21, 0x17b9ff, .62f);
            Box(0, p.y - 94 * s, 158, 2, 0xff1846, blur);
            Paint(bike, x, p.y - 190 * s, 336 * s, 208 * s, Color.white);
            for (int i = 0; i < 8; i++) Box(Repeat(i * 147 - distance * 1.6f, 1160) - 320, 348, 246, 3, 0xff6875, .53f);
        }

#if UNITY_EDITOR
    [Serializable] class CaptureState { public float x,y,startX,startY; }
    public static void Capture() {
        string folder=Environment.GetEnvironmentVariable("PIXEL_CAPTURE");
        if(string.IsNullOrEmpty(folder)) throw new InvalidOperationException("Set PIXEL_CAPTURE");
        Directory.CreateDirectory(folder);
        var scene=UnityEditor.SceneManagement.EditorSceneManager.OpenScene("Assets/PixelStudio/Crossing.unity");
        var game=scene.GetRootGameObjects()[0].GetComponent<Crossing>();
        game.Start();
        var target=new RenderTexture(640,360,24);
        game.view.targetTexture=target;
        game.view.aspect=16f/9;
        var image=new Texture2D(640,360,TextureFormat.RGBA32,false);
        void Shot(string suffix) {
            game.Draw();
            game.view.Render();
            RenderTexture.active=target;
            image.ReadPixels(new Rect(0,0,640,360),0,0);
            image.Apply();
            RenderTexture.active=null;
            File.WriteAllBytes(Path.Combine(folder,game.field.id+suffix+".png"),image.EncodeToPNG());
        }
        bool abilities=Environment.GetEnvironmentVariable("PIXEL_ABILITIES")=="1";
        for(int i=0;i<game.book.scenes.Length;i++) {
            game.Select(i);
            if(game.battle!=null) {
                using var trace=new StreamWriter(Path.Combine(folder,game.field.id+"-combat.csv"));
                for(int j=0;j<240;j++) {
                    game.Advance(j>=85&&j<132?Vector2.right:Vector2.zero,true,1f/60,false,j>=100);
                    trace.WriteLine(game.CombatRow());
                    if(j==50||j==112) Shot("-"+j);
                }
                game.Select(i);
            }
            Shot("-idle");
            var start=game.position;
            for(int j=0;j<18;j++) game.Advance(game.Riding?Vector2.up:Vector2.right,true,1f/30,abilities&&j<5);
            Shot("-move");
            var state=new CaptureState{x=game.position.x,y=game.position.y,startX=start.x,startY=start.y};
            File.WriteAllText(Path.Combine(folder,game.field.id+".json"),JsonUtility.ToJson(state));
        }
        game.view.targetTexture=null;
        target.Release();
    }
#endif
    }
}
