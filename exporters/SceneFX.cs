[Serializable] public sealed class SceneFX {
    public string preset, file, @event;
    public int w, h, cols, frames, ms, x, y, phase, group;
    public float scale, alpha;
}
SceneFX[] fxClips = Array.Empty<SceneFX>();
readonly List<(SceneFX clip, Vector2 point, int start, bool left)> fxPulses = new List<(SceneFX,Vector2,int,bool)>();
int fxClock;
Vector2 fxSpawn;

void BeginFX(SceneFX[] clips, Vector2 feet) {
    fxClips = clips ?? Array.Empty<SceneFX>();
    fxPulses.Clear();
    fxClock = 0;
    fxSpawn = feet;
    EmitFX("start", feet);
    EmitFX("transition", feet);
}

void EmitFX(string eventName, Vector2 point, bool left=false, int stage=0, int group=0) {
    foreach(var clip in fxClips)
        if(clip.@event==eventName && (clip.group==0 || clip.group==group) && (stage==0 || clip.phase==0 || clip.phase==stage))
            fxPulses.Add((clip,point,fxClock,left));
}

void TickFX() {
    if(fxClips.Length==0) return;
    fxClock++;
    for(int i=fxPulses.Count-1;i>=0;i--) {
        var pulse=fxPulses[i];
        if((fxClock-pulse.start)*1000>=pulse.clip.ms*60) fxPulses.RemoveAt(i);
    }
}

void CombatFX(Vector2 feet, bool finishOnClear=false) {
    if(fxClips.Length==0) return;
    if(battle.swing==10) EmitFX("attack", feet, battle.aim.x<0);
    if(battle.hurt==45) EmitFX("hurt", feet);
    bool killed=false;
    foreach(var foe in battle.foes) {
        int stage=foe.phase+1;
        if(foe.flash==8) {
            EmitFX("hit", foe.pos, false, stage, foe.kind+1);
            if(foe.hp==0) {
                killed=true;
                EmitFX("kill", foe.pos, false, stage, foe.kind+1);
            }
        }
        if(foe.shift==24) EmitFX("phase", foe.pos, false, stage, foe.kind+1);
        if(foe.state=="recover" && foe.timer==foe.tuning.recovery)
            EmitFX("enemy", foe.pos, foe.aim.x<0, stage, foe.kind+1);
    }
    if(finishOnClear && killed && battle.kills==battle.foes.Count) EmitFX("finish",feet);
}

void PaintFX(SceneFX clip, int age, Vector2 point, Vector2 viewport, float factor, bool left=false) {
    int frame=(int)((long)age*1000*clip.frames/(60*clip.ms)%clip.frames);
    var sprite=Image(clip.file,frame%clip.cols,frame/clip.cols,clip.w,clip.h);
    var corner=Vector2.zero;
    var size=viewport;
    if(clip.@event!="sky" && clip.@event!="weather" && clip.@event!="transition") {
        size=new Vector2(Round(clip.w*clip.scale*factor),Round(clip.h*clip.scale*factor));
        if(left) size.x=-size.x;
        corner=point-new Vector2(clip.x*size.x/clip.w,clip.y*size.y/clip.h);
    }
    Paint(sprite,corner.x,corner.y,size.x,size.y,Tint(0xffffff,clip.alpha));
}

void BackdropFX(Vector2 cam, Vector2 feet, Vector2 viewport, float factor, bool moving) {
    int slot=0;
    foreach(var clip in fxClips) {
        switch(clip.@event) {
            case "sky": PaintFX(clip,fxClock,feet,viewport,factor); break;
            case "scenery":
                int offset=(52+42*(slot/2))*(slot%2==0?1:-1);
                PaintFX(clip,fxClock,fxSpawn-cam+Vector2.right*(offset*factor),viewport,factor);
                slot++;
                break;
            case "aura":
            case "move":
                if(moving || clip.@event=="aura") PaintFX(clip,fxClock,feet,viewport,factor);
                break;
        }
    }
}

void ForegroundFX(Vector2 cam, Vector2 feet, Vector2 viewport, float factor) {
    foreach(var pulse in fxPulses)
        if(pulse.clip.@event!="transition") {
            var point=pulse.clip.@event=="attack" || pulse.clip.@event=="dash" ? feet : pulse.point-cam;
            PaintFX(pulse.clip,fxClock-pulse.start,point,viewport,factor,pulse.left);
        }
    foreach(var clip in fxClips)
        if(clip.@event=="weather") PaintFX(clip,fxClock,Vector2.zero,viewport,factor);
    foreach(var pulse in fxPulses)
        if(pulse.clip.@event=="transition")
            PaintFX(pulse.clip,fxClock-pulse.start,Vector2.zero,viewport,factor);
}
