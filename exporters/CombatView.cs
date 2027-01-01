[Serializable] public sealed class AttackFX {
    [Serializable] public sealed class FoeRows { public int[] phases; }
    public int hero;
    public FoeRows[] foes;

    public int Row(Combat.Foe foe) => foes[foe.kind].phases[foe.phase];
}

AttackFX attackFX;
Combat battle;
int defeatTicks;
void BeginBattle(Combat.Config cfg,Vector2[] homes,AttackFX effects) {
    attackFX=effects;
    defeatTicks=0;
    battle=null;
    if(cfg==null || cfg.count==0) return;
    battle=new Combat(cfg);
    foreach(var p in homes) battle.add(p);
}
bool Unlocked => battle==null || (battle.hp>0 && (!battle.cfg.required || battle.kills==battle.foes.Count));
Color FlashColor => battle!=null && battle.hurt>0 && battle.hurt%8<4 ? Tint(0xff6659) : Color.white;

void Spark(Vector2 p,float width,Color color) =>
    Paint(Image(""),p.x-width*.5f,p.y-width*.5f,width,width,color);
void Flare(Vector2 p,float size,Color color) =>
    Paint(Image("glow"),p.x-size*.5f,p.y-size*.5f,size,size,color);

static int AttackColumn(Vector2 direction) =>
    FloorToInt(Atan2(direction.y,direction.x)*8/PI+.5f)&15;

void AttackFrame(Vector2 p,int column,int row,float factor,float opacity=1) {
    float side=Round(32*factor)*2;
    Paint(Image("attacks",column,row,64,64),p.x-side*.5f,p.y-side*.5f,side,side,Tint(0xffffff,opacity));
}

void DrawSlash(Vector2 origin,Vector2 aim,int row,float reach) {
    float radius=reach*.85f;
    float offset=Max(0,radius-65);
    AttackFrame(origin+aim*offset,AttackColumn(aim),row,(radius-offset)/26);
}

void DrawBattle(Vector2 cam,Vector2 player,float seconds,float factor) {
    if(battle==null) return;
    var cfg=battle.cfg;
    var heightOffset=Vector2.up*(19*factor);
    var hand=player-cam-heightOffset;
    Color cyan=Tint(0x71eaff),red=Tint(0xff5348),ivory=Tint(0xfff3c4);
    foreach(var foe in battle.foes) {
        var p=foe.pos-cam;
        int size=foe.profile.boss?2:1;
        var center=p-Vector2.up*(20*size*factor);
        var accent=Tint(foe.phase==0?0xffbf54:foe.phase%2==1?0xe587ff:0xff583e);
        var origin=p-heightOffset;
        var impact=foe.profile.boss ? origin+Vector2.right*(Sign(player.x-foe.pos.x)*17*factor) : center;
        if(foe.hp<=0) {
            if(foe.flash>0) {
                AttackFrame(impact,8-foe.flash,11,factor);
                for(int i=0;i<12;i++)
                    Spark(center+new Vector2(Cos(i*2.4f),Sin(i*2.4f))*(10-foe.flash)*(2+i%3),2,i%2==1?ivory:red);
            }
            continue;
        }
        int pose=(int)(seconds*10)%4;
        if(foe.state=="windup") {
            pose=foe.timer>foe.tuning.windup*.5f?4:5;
            Flare(center,68*factor,Tint(0xff4014,.92f));
        } else if(foe.state=="recover"&&foe.timer>foe.tuning.recovery-9) {
            pose=6;
            p+=foe.aim*6;
        }
        if(foe.flash>0) pose=7;
        if(foe.shift>0) {
            pose=5;
            Flare(center,128,accent);
            int burstFrame=(24-foe.shift)*16/24;
            AttackFrame(center,burstFrame,12,(foe.profile.boss?2.8f:1.7f)*factor);
        }
        float sx=foe.aim.x<0?-factor:factor;
        Paint(Image(foe.kind==0?"enemy":"enemy"+(foe.kind+1),pose%4,pose/4,64*size,56*size),p.x-32*sx*size,p.y-50*factor*size,64*sx*size,56*factor*size,foe.flash>3?Tint(0xff7366):Color.white);
        if(foe.state=="windup") {
            int windup=foe.tuning.windup;
            float charge=(float)(windup-foe.timer)/windup;
            int burst=foe.tuning.burst;
            float reach=Min(foe.tuning.reach,100);
            for(int lane=0;lane<burst;lane++) {
                float a=Atan2(foe.aim.y,foe.aim.x)+(lane-(burst-1)*.5f)*14*Deg2Rad;
                var ray=new Vector2(Cos(a),Sin(a));
                int column=AttackColumn(ray);
                for(int i=0;i<5;i++) {
                    var spot=origin+ray*reach*(i+1)/5;
                    float pulse=Max(0,1-Abs(i-charge*4)*.6f);
                    AttackFrame(spot,column,0,factor,.58f+.22f*charge+.2f*pulse);
                }
            }
            AttackFrame(origin+foe.aim*14*factor*size,AttackColumn(foe.aim),1+5*(windup-foe.timer)/windup,factor);
        } else if(foe.state=="recover" && foe.tuning.attack=="melee") {
            int age=foe.tuning.recovery-foe.timer;
            if(age<10)
                DrawSlash(origin,foe.aim,attackFX.Row(foe)+age/2,foe.tuning.reach);
        }
        if(foe.flash>0) AttackFrame(impact,8-foe.flash,11,factor);
        int w=foe.profile.boss?78:22,h=foe.profile.boss?4:2;
        float bx=Round(p.x-w*.5f),by=Max(8,Round(p.y-48*size*factor));
        var dark=Tint(0x211430);
        Paint(Image(""),bx-1,by-1,w+2,h+2,dark);
        Paint(Image(""),bx,by,Round((float)w*foe.hp/foe.profile.enemyHp),h,foe.shift>0?ivory:accent);
        for(int k=1;k<foe.profile.phases.Length;k++) {
            int mark=foe.profile.phases[k].at*foe.profile.enemyHp/100;
            Paint(Image(""),bx+Round((float)w*mark/foe.profile.enemyHp)-1,by-1,2,h+2,dark);
        }
    }
    int flight=RoundToInt(seconds*60)/3%4;
    foreach(var shot in battle.shots) {
        var p=shot.pos-cam-heightOffset;
        Flare(p,36*factor,shot.hostile?red:cyan);
        float travel=(shot.hostile?shot.owner.tuning.reach:cfg.range)-shot.remaining;
        int row=shot.hostile?attackFX.Row(shot.owner):attackFX.hero;
        AttackFrame(p,AttackColumn(shot.velocity),row+(travel<31*factor?4:flight),factor);
    }
    if(battle.swing>defeatTicks) {
        int frame=(10-battle.swing+defeatTicks)/2;
        if(cfg.weapon=="melee") {
            DrawSlash(hand,battle.aim,attackFX.hero+frame,cfg.range);
        } else {
            var muzzle=hand+battle.aim*16*factor;
            Flare(muzzle,24*factor,Tint(0x66f5ff,battle.swing*.1f));
            AttackFrame(muzzle,AttackColumn(battle.aim),6+frame,factor);
        }
    }
    int hurtAge=45-battle.hurt+defeatTicks;
    if(hurtAge<8) AttackFrame(hand,8+hurtAge,11,factor);
}
void BattleHud(int width) {
    if(battle==null) return;
    var dark=Tint(0x211430);
    Paint(Image(""),11,23,56,7,dark);
    Paint(Image(""),13,25,Round(52f*battle.hp/battle.cfg.hp),3,battle.hurt<35?Tint(0xff6870):Color.white);
    for(int i=0;i<battle.foes.Count;i++) {
        var p=new Vector2(width-16-i*8,26);
        Spark(p,7,dark);
        Spark(p,3,Tint(i<battle.kills?0x80ffdc:0xff9460));
    }
}
string CombatRow() {
    var row=$"{battle.hp},{battle.kills},{battle.shots.Count}";
    foreach(var foe in battle.foes) row+=","+foe.state+","+foe.hp;
    if(battle.cfg.groups!=null && battle.cfg.groups.Length>0)
        foreach(var foe in battle.foes) row+=","+foe.kind+","+foe.phase;
    return row;
}
