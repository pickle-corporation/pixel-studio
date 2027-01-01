using System;
using System.IO;
using System.Collections.Generic;
using UnityEngine;
using static UnityEngine.Mathf;

namespace PixelStudio {
public sealed class Crossing : MonoBehaviour {
    // MOTION
    Motion motion;
    [Serializable] public class Part {
        public float x, y, w, hz, dx, dy, offset;
        public Vector2 At(float time) => new Vector2(x,y)+new Vector2(dx,dy)*Sin(time*hz);
    }
    [Serializable] public class Layer {
        public string file;
        public float x, y, w, h, rate, drift, speed, phase, alpha, pulse, r, g, b;
    }
    [Serializable] public class World {
        public Part[] platforms, chains, falls, gears;
        public Layer[] back, front;
        public int checkpoint, span, goal, backWidth;
        public int[] tokens;
        public Combat.Config combat;
        public AttackFX attackFX;
        public SceneFX[] effects;
        public Vector2[] enemies;
        public bool hot, snow, snowParticles, parallax;
    }
    World world;
    Part[] platforms;
    const float Step=1f/60f;
    float x,y,vx,vy,cam,t,stride;
    int tick, ground, grace, buffer, checkpoint, facing, landing, falls;
    bool done, pressed, variableJump, actionPressed;
    int puff;
    readonly HashSet<int> taken=new HashSet<int>();
    int cursor;
    readonly Dictionary<string, Texture2D> textures = new Dictionary<string, Texture2D>();
    readonly Dictionary<(string, int, int, int, int), Sprite> sprites = new Dictionary<(string, int, int, int, int), Sprite>();
    readonly List<SpriteRenderer> pool = new List<SpriteRenderer>();
    Camera view;
    static Color Tint(int rgb, float a = 1) =>
        new Color((rgb >> 16) / 255f, ((rgb >> 8) & 255) / 255f, (rgb & 255) / 255f, Clamp01(a));

    Sprite Image(string name, int col = 0, int row = 0, int w = 0, int h = 0) {
        var key = (name, col, row, w, h);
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
        return sprites[key] = Sprite.Create(tex, rect, new Vector2(.5f,.5f), 1, 0, SpriteMeshType.FullRect);
    }

    SpriteRenderer Paint(Sprite sprite, float x, float y, float w, float h, Color color, float angle = 0) {
        if (cursor == pool.Count) {
            var layer = new GameObject("Plane").AddComponent<SpriteRenderer>();
            layer.transform.SetParent(transform, false);
            layer.sortingOrder = cursor;
            pool.Add(layer);
        }
        var r = pool[cursor++];
        r.enabled = true;
        r.flipX = false;
        r.SetPropertyBlock(null);
        r.sprite = sprite;
        r.color = color;
        r.transform.localPosition = new Vector3(Round(x)+w*.5f, -Round(y)-h*.5f, 0);
        r.transform.localScale = new Vector3(w / sprite.rect.width, h / sprite.rect.height, 1);
        r.transform.localRotation = Quaternion.Euler(0, 0, angle);
        return r;
    }
    void Start() {
        world=JsonUtility.FromJson<World>(Resources.Load<TextAsset>("Crossing/world").text);
        platforms=world.platforms;
        view=new GameObject("Main Camera").AddComponent<Camera>();
        view.tag="MainCamera";
        view.orthographic=true;
        view.orthographicSize=144;
        view.transform.position=new Vector3(256,-144,-10);
        view.clearFlags=CameraClearFlags.SolidColor;
        view.backgroundColor=Color.black;
        if(Application.isPlaying) Time.fixedDeltaTime=Step;
        Restart(true);
        Draw();
    }
    void Restart(bool full) {
        motion=new Motion();
        puff=0;
        if(full) { BeginBattle(world.combat,world.enemies,world.attackFX); taken.Clear(); checkpoint=tick=falls=0; t=0; }
        ground=checkpoint;
        x=checkpoint==0?91:platforms[checkpoint].x+72;
        y=platforms[checkpoint].y;
        vx=vy=stride=0;
        landing=buffer=grace=0;
        facing=1;
        done=pressed=actionPressed=false;
        cam=Max(0,x-185);
        BeginFX(world.effects,new Vector2(x,y));
    }
    void Update() {
        if(Input.GetKeyDown(KeyCode.R)) Restart(true);
        pressed|=Input.GetKeyDown(KeyCode.Space);
        actionPressed|=Input.GetKeyDown(KeyCode.X);
        float ratio=Screen.width*9f/(Screen.height*16);
        view.rect=ratio>=1?new Rect((1-1/ratio)*.5f,0,1/ratio,1):new Rect(0,(1-ratio)*.5f,1,ratio);
        Draw();
    }
    void FixedUpdate() {
        int right=Input.GetKey(KeyCode.RightArrow)||Input.GetKey(KeyCode.D)?1:0;
        int left=Input.GetKey(KeyCode.LeftArrow)||Input.GetKey(KeyCode.Q)||Input.GetKey(KeyCode.A)?1:0;
        Advance(right-left,pressed,Input.GetKey(KeyCode.Space),actionPressed||Input.GetKey(KeyCode.X),Input.GetKey(KeyCode.F));
        actionPressed=pressed=false;
    }
    void Advance(int axis,bool jump,bool held,bool action,bool fire=false) {
        TickFX();
        if(battle!=null && battle.hp==0) {
            if(++defeatTicks>=48) Restart(true);
            return;
        }
        float last=t;
        t=++tick*Step;
        landing=Max(0,landing-1);
        if(jump) buffer=8;
        if(ground>=0) {
            var ride=platforms[ground].At(t)-platforms[ground].At(last);
            x+=ride.x; y+=ride.y; grace=7;
        }
        bool boosting=motion.boost>0;
        motion.step(Step,ground>=0,jump && ground<0 && grace==0,action,held,axis!=0);
        if(!boosting && motion.boost>0) EmitFX("dash",new Vector2(x,y),axis!=0?axis<0:facing<0);
        puff=motion.lift>0?12:Max(0,puff-1);
        if(motion.lift>0 || (buffer>0 && grace>0)) {
            EmitFX("jump",new Vector2(x,y));
            variableJump=motion.lift==0;
            vy=motion.lift>0?-motion.lift:-411.42857f;
            ground=-1; grace=buffer=0;
        }
        grace=Max(0,grace-1); buffer=Max(0,buffer-1);
        if(variableJump && !held && vy< -220) vy=-220;
        if(axis!=0) facing=axis;
        vx=motion.boost>0?facing*motion.boost:MoveTowards(vx,axis*192*motion.scale,ground>=0?42:28);
        x=Clamp(x+vx*Step,22,world.span+488);
        stride=Repeat(stride+Abs(vx)*Step/44,1);
        if(ground>=0) {
            float left=platforms[ground].At(t).x;
            if(x<left-4||x>left+platforms[ground].w+4) ground=-1;
        }
        if(ground<0) {
            float before=y;
            float next=Min(motion.limit,vy+(vy<-.01f?1175.5102f:2115.9184f)*Step);
            y+=(vy+next)*Step*.5f;
            vy=next;
            for(int i=0;i<platforms.Length;i++) {
                var p=platforms[i];
                var q=p.At(t);
                if(x<q.x-4||x>q.x+p.w+4) continue;
                if(before<=p.At(last).y+.01f && y>=q.y && vy>0) {
                    ground=i; y=q.y; vy=0; landing=6;
                    EmitFX("land",new Vector2(x,y));
                    if(i==world.checkpoint) checkpoint=i;
                    break;
                }
            }
        }
        if(y>268) { falls++; Restart(false); }
        if(ground>=0 && Array.IndexOf(world.tokens,ground)>=0) {
            var p=platforms[ground];
            if(Abs(x-p.At(t).x-p.w/2)<=p.w*.4f && taken.Add(ground)) EmitFX("collect",new Vector2(x,y));
        }
        if(battle!=null && !done) {
            battle.step(new Vector2(x,y),new Vector2(facing,0),fire,motion.boost>0,_=>true);
            CombatFX(new Vector2(x,y));
            if(battle.swing>0 && Abs(battle.aim.x)>.1f) facing=battle.aim.x>0?1:-1;
        }
        if(!done && Unlocked && ground==platforms.Length-1 && x>=world.goal-32 && taken.Count==world.tokens.Length) {
            done=true;
            EmitFX("finish",new Vector2(x,y));
        }
        cam=Lerp(cam,Clamp(x-197,0,world.span),.115f);
    }
    void Glow(float u,float v,float w,float h,float a) =>
        Paint(Image("glow"),u-w/2,v-h/2,w,h,Tint(world.hot?0xff7d17:0x5ce0ff,a));
    void Cog(float u,float v,float w,float a,Color color) {
        if(u< -w/2||u>512+w/2) return;
        Paint(Image("roue"),u-w/2,v-w/2,w,w,color,-a*Rad2Deg);
    }
    void Chain(float u,float v,float w,float a,Color color) {
        if(u< -90||u>602) return;
        float h=v+8;
        var link=Image("chaine",0,0,14,Min(479,RoundToInt(h*14/w)));
        Paint(link,u-Sin(a)*h/2-w/2,-8+(Cos(a)-1)*h/2,w,h,color,-a*Rad2Deg);
    }
    void DrawLayers(Layer[] layers,float c,bool front) {
        float ax=Round(x-c),ay=Round(y)-18;
        foreach(var layer in layers) {
            float u=Round(layer.x-c*layer.rate);
            if(u>=512||u+layer.w<=0) continue;
            float wave=Sin(t*layer.speed+layer.phase);
            float v=Round(layer.y+layer.drift*wave);
            if(v>=288||v+layer.h<=0) continue;
            float alpha=Clamp01(layer.alpha+layer.pulse*wave);
            if(front) {
                float dx=ax-Clamp(ax,u,u+layer.w);
                float dy=ay-Clamp(ay,v,v+layer.h);
                alpha*=.20f+.80f*SmoothStep(0,1,InverseLerp(10,32,Sqrt(dx*dx+dy*dy)));
            }
            Paint(Image(layer.file),u,v,layer.w,layer.h,new Color(layer.r,layer.g,layer.b,alpha));
        }
    }
    void Draw() {
        cursor=0;
        float c=Round(cam),far=world.parallax?Round(c*(world.backWidth-512)/world.span):0;
        Paint(Image("panorama"),-far,-30,world.backWidth,360,Color.white);
        DrawLayers(world.back,c,false);
        foreach(var f in world.falls)
            Paint(Image("chute",tick/3%12,0,18,162),f.x-f.w/2-far,f.y,f.w,162,Tint(0xffffff,.81f));
        if(world.hot) {
            Glow(160-far,135,205,172,.32f+.1f*Sin(t*4));
            Paint(Image("halo"),0,145,512,148,Tint(0xffffff,.46f));
        }
        for(int j=0;j<2;j++) {
            float fog=Repeat(-c*(.3f+j*.11f)+(10-j*24)*t,512)-512;
            for(int k=0;k<2;k++) Paint(Image("mist"),fog+512*k,135+j*80,512,116,world.hot?Tint(0xe3758a,.32f):Tint(0xd1edff,.43f));
        }
        foreach(var z in world.gears) {
            float u=z.x-.84f*c;
            Paint(Image("treillis"),u-18,z.y<120?z.y-288:z.y,36,288,Tint(0xd9a6c2));
            Cog(u,z.y,z.w,t*z.hz,Tint(0xedbac4,.94f));
            Glow(u,z.y,54,54,.36f);
        }
        foreach(var p in world.chains) Chain(p.x-.77f*c,p.y,p.w,.218f*Sin(t*2.35f+p.x),Tint(0xbdabc2,.93f));
        for(int i=0;i<platforms.Length;i++) {
            var p=platforms[i];
            var q=p.At(t);
            float u=Round(q.x-c),v=Round(q.y);
            if(u>520||u+p.w< -10) continue;
            if(Array.IndexOf(world.tokens,i)>=0&&!taken.Contains(i)) {
                float cx=Round(u+p.w/2),cy=v-24+Round(3*Sin(t*4+i));
                Glow(cx,cy,44,44,.95f);
                Paint(Image(""),cx-4,cy-2,9,5,Tint(0xffb854));
                Paint(Image(""),cx-2,cy-4,5,9,Tint(0xffdf76));
                Paint(Image(""),cx-2,cy-2,4,4,Tint(0xfff9d6));
            }
            if(p.hz!=0&&world.chains.Length>0) {
                Chain(u+10,v+2,7,0,Color.white); Chain(u+p.w-10,v+2,7,0,Color.white);
            } else if(i==world.checkpoint||i==platforms.Length-1) {
                float gate=u+(i==world.checkpoint?72:160);
                Paint(Image("soleil"),gate-31,v-80,62,80,Color.white);
                bool on=i==world.checkpoint?checkpoint>0:done;
                Glow(gate,v-48,120,128,on?.86f:.32f);
                if(on) {
                    if(world.hot) Paint(Image("flame",tick/3%24,0,80,86),gate-18,v-43,36,43,Color.white);
                    for(int j=0;j<18;j++) {
                        float age=Repeat(t*1.35f+j*.061f,1);
                        Paint(Image(""),gate+Sin(j*3.1f)*age*54,v-17-age*70,2,2,Tint(0xffe85c,1-age));
                    }
                }
            }
            Paint(Image("p"+(int)p.w+(p.hz!=0?"m":"")),u,v-p.offset,p.w,176,Color.white);
            if(p.hz!=0) Glow(u+p.w/2,v+33,72,49,.54f+.23f*Sin(t*5));
        }
        if(world.hot) {
            for(int j=0;j<3;j++) Paint(Image("lave"),j*256-Repeat(c*.68f+18*t,256),253+2*Sin(3*t),256,54,Color.white);
            Paint(Image("halo"),0,206,512,86,Tint(0xffffff,.46f+.065f*Sin(t*6)));
        }
        float sx=Round(x-c),sy=Round(y);
        BackdropFX(new Vector2(c,0),new Vector2(sx,sy),new Vector2(512,288),1,Abs(vx)>5);
        if(ground>=0) Paint(Image("glow"),sx-29,sy-4,56,10,Tint(0x24051a,.97f));
        Glow(sx-7*facing,sy-11,89,60,.46f+.12f*Sin(t*11));
        if(puff>0) {
            float age=12-puff;
            for(int j=0;j<9;j++) Paint(Image(""),sx+Sin(j*3.1f)*(6+age),sy+age*(2+j%3),4,3,Tint(0xfff2d9,puff/12f));
        }
        int row=0,col=tick/5%16;
        if(ground<0) { row=vy< -120?2:vy>120?4:3; col=tick/2%16; }
        else if(landing>=3) { row=5; col=(6-landing)*4; }
        else if(Abs(vx)>5) { row=1; col=FloorToInt(stride*16); }
        Paint(Image("hero",col,row,80,56),sx-(facing==1?50:30),sy-46,80,56,done?Color.white:FlashColor).flipX=facing<0;
        if(landing>0) {
            float age=6-landing;
            for(int j=0;j<9;j++) Paint(Image(""),sx+Sin(j*2.2f)*(9+age*4),sy-age*(j%3+1)*.86f,2,1,Tint(0xffcf42,.88f));
        }
        for(int j=0;j<(world.hot||world.snowParticles?95:0);j++) {
            float b=Repeat(53*j+(world.hot?-1:1)*t*(9+j%12*3),300);
            float a=Repeat(37*j+8*Sin(j+t)-c*(.4f+j%5*.25f),520);
            Paint(Image(""),a,b,1+j%2,1+j%3,world.hot?Tint(0xffc957,(.37f+.28f*Sin(j+t*4))*(.4f+b/350)):Tint(0xe8f7ff,.81f));
        }
        if(!done) DrawBattle(new Vector2(c,0),new Vector2(x,y),t,1);
        DrawLayers(world.front,c,true);
        for(int i=0;i<CeilToInt(world.span/320f)+1;i++) {
            if(world.gears.Length>0) Cog(288+i*476-1.42f*c,361-(i%3)*13,200,-.23f*t,Tint(0x453657));
            float hook=45+i*476-1.42f*c,theta=.19f*Sin(t*1.7f+i)-.29f;
            float fade=SmoothStep(0,1,InverseLerp(12,66,Abs(hook-Tan(theta)*(sy-4)-sx)));
            if(world.chains.Length>0) Chain(hook,91+i%2*52,23,theta,Tint(0x574563,.09f+.91f*fade));
        }
        Paint(Image("vignette"),0,0,512,288,Tint(0x180d2e,.64f));
        ForegroundFX(new Vector2(c,0),new Vector2(sx,sy),new Vector2(512,288),1);
        BattleHud(512);
        for(int i=0;i<world.tokens.Length;i++) {
            Paint(Image(""),491-i*10,11,9,9,Tint(0x191632,.83f));
            Paint(Image(""),493-i*10,13,5,5,Tint(i<taken.Count?0xffdb83:0x534665));
        }
        if(motion.meter>=0) {
            Paint(Image(""),11,11,45,7,Tint(0x191632,.83f));
            for(int i=0;i<6;i++) Paint(Image(""),13+7*i,13,6,3,Tint(i<RoundToInt(motion.meter*6)?0xffdb83:0x534665));
        }
        while(cursor<pool.Count) pool[cursor++].enabled=false;
    }
#if UNITY_EDITOR
    public static void Capture() {
        var folder=Environment.GetEnvironmentVariable("PIXEL_CAPTURE");
        if(string.IsNullOrEmpty(folder)) throw new InvalidOperationException("Set PIXEL_CAPTURE");
        Directory.CreateDirectory(folder);
        var scene=UnityEditor.SceneManagement.EditorSceneManager.OpenScene("Assets/PixelStudio/Crossing.unity");
        var game=scene.GetRootGameObjects()[0].GetComponent<Crossing>();
        game.Start();
        var target=new RenderTexture(512,288,24);
        game.view.targetTexture=target;
        game.view.aspect=16f/9;
        var image=new Texture2D(512,288,TextureFormat.RGBA32,false);
        bool abilities=Environment.GetEnvironmentVariable("PIXEL_ABILITIES")=="1";
        if(abilities) {
            using var probe=new StreamWriter(Path.Combine(folder,"ability.csv"));
            for(int i=0;i<100;i++) {
                game.Advance(i>=40&&i<=46?1:0,i==0||i==17||i==28,i<40,i>=40&&i<=56);
                var m=game.motion;
                probe.WriteLine(FormattableString.Invariant($"{i},{game.x},{game.y},{game.ground},{m.lift},{m.boost},{m.meter},{game.vy}"));
            }
            game.Restart(true);
        }
        using var log=new StreamWriter(Path.Combine(folder,"positions.csv"));
        using var trace=game.battle==null?null:new StreamWriter(Path.Combine(folder,"combat.csv"));
        int pause=0,finishTicks=0;
        int start=abilities?80:40;
        for(int i=0;i<Max(720,CeilToInt(game.world.goal/3.2f)+70+start+(game.battle!=null?150+game.battle.foes.Count*120:0));i++) {
            if(game.battle!=null && game.done && ++finishTicks>42 && i>=720) break;
            bool jump=false;
            if(game.ground>=0 && game.ground<game.platforms.Length-1) {
                var p=game.platforms[game.ground];
                jump=Round(p.At(game.t).x+p.w-game.x)<13;
            }
            if(abilities&&(i==0||i==17)) jump=true;
            if(game.battle!=null&&game.ground==1&&pause<145) pause++;
            bool waiting=pause>0&&pause<145;
            bool fire=false;
            if(game.battle!=null && pause>=76)
                foreach(var foe in game.battle.foes) {
                    if(foe.hp<=0) continue;
                    float distance=Vector2.Distance(foe.pos,new Vector2(game.x,game.y));
                    if(distance<=game.battle.cfg.range && foe.shift==0) fire=true;
                    if(foe.profile.boss && game.ground>0 && game.battle.cfg.weapon=="ranged" && distance<Min(140,game.battle.cfg.range-8)) waiting=true;
                    if(game.ground>0 && Abs(foe.home.x-game.x)<23) waiting=true;
                }
            game.Advance(!waiting&&i>=start&&game.x<game.world.goal-6?1:0,jump&&!waiting,jump||game.vy<0,abilities&&i==40,fire);
            trace?.WriteLine(game.CombatRow());
            log.WriteLine(FormattableString.Invariant($"{game.tick},{game.x},{game.y},{game.ground},{game.falls}"));
            if(i%2!=0||Environment.GetEnvironmentVariable("PIXEL_LOG")=="1") continue;
            game.Draw();
            game.view.Render();
            RenderTexture.active=target;
            image.ReadPixels(new Rect(0,0,512,288),0,0);
            image.Apply();
            RenderTexture.active=null;
            File.WriteAllBytes(Path.Combine(folder,(i/2).ToString("D4")+".png"),image.EncodeToPNG());
        }
        game.view.targetTexture=null;
        target.Release();
        if(!game.done||game.falls!=0) throw new InvalidOperationException("Platform route failed");
        Debug.Log("Platform route complete");
    }
#endif
}
}
