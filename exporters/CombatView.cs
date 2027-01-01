Combat battle;
int defeatTicks;
void BeginBattle(Combat.Config cfg,Vector2[] homes) {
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

void DrawBattle(Vector2 cam,Vector2 player,float seconds,float factor) {
    if(battle==null) return;
    var cfg=battle.cfg;
    Color cyan=Tint(0x71eaff),red=Tint(0xff5348),ivory=Tint(0xfff3c4);
    foreach(var foe in battle.foes) {
        var p=foe.pos-cam;
        int size=foe.profile.boss?2:1;
        var center=p-Vector2.up*(20*size*factor);
        var accent=Tint(foe.phase==0?0xffbf54:foe.phase%2==1?0xe587ff:0xff583e);
        if(foe.hp<=0) {
            if(foe.flash>0)
                for(int i=0;i<12;i++)
                    Spark(center+new Vector2(Cos(i*2.4f),Sin(i*2.4f))*(10-foe.flash)*(2+i%3),2,i%2==1?ivory:red);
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
            for(int i=0;i<24;i++) {
                float a=i*PI/12+.032f*foe.shift;
                var spot=center+new Vector2(Cos(a),Sin(a))*(80-foe.shift*1.6f);
                Spark(spot,5,Tint(0x471d42));
                Spark(spot,3,i%3==0?ivory:accent);
            }
        }
        float sx=foe.aim.x<0?-factor:factor;
        Paint(Image(foe.kind==0?"enemy":"enemy"+(foe.kind+1),pose%4,pose/4,64*size,56*size),p.x-32*sx*size,p.y-50*factor*size,64*sx*size,56*factor*size,foe.flash>3?Tint(0xff7366):Color.white);
        if(foe.state=="windup") {
            int burst=foe.tuning.burst;
            for(int lane=0;lane<burst;lane++) {
                float a=Atan2(foe.aim.y,foe.aim.x)+(lane-(burst-1)*.5f)*14*Deg2Rad;
                var ray=new Vector2(Cos(a),Sin(a));
                for(int i=0;i<7;i++) {
                    var spot=p-Vector2.up*(19*factor)+ray*(i+1)*Min(foe.tuning.reach,100)/7;
                    Spark(spot,4,Tint(0x50182f));
                    Spark(spot,2,i%2==1?ivory:red);
                }
            }
        }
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
    foreach(var shot in battle.shots) {
        var p=shot.pos-cam-Vector2.up*(19*factor);
        var tint=shot.hostile?red:cyan;
        Flare(p,36,tint);
        for(int i=0;i<4;i++) Spark(p-shot.velocity*i*.7f,6-i,tint);
        Spark(p,4,Color.white);
    }
    if(battle.swing>0) {
        var hand=player-cam-Vector2.up*(19*factor);
        if(cfg.weapon=="melee") {
            for(int i=0;i<19;i++) {
                float a=Atan2(battle.aim.y,battle.aim.x)+i*.075f-1.6f+(10-battle.swing)*.17f;
                Spark(hand+new Vector2(Cos(a),Sin(a))*cfg.range*.85f,2+i/6,i<9?cyan:ivory);
            }
        } else Flare(hand+battle.aim*20,24,Tint(0x66f5ff,battle.swing*.1f));
    }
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
