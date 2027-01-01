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
        var center=p-Vector2.up*(20*factor);
        if(foe.hp<=0) {
            if(foe.flash>0)
                for(int i=0;i<12;i++)
                    Spark(center+new Vector2(Cos(i*2.4f),Sin(i*2.4f))*(10-foe.flash)*(2+i%3),2,i%2==1?ivory:red);
            continue;
        }
        int pose=(int)(seconds*10)%4;
        if(foe.state=="windup") {
            pose=foe.timer>cfg.windup*.5f?4:5;
            Flare(center,68*factor,Tint(0xff4014,.92f));
            for(int i=0;i<6;i++) Spark(center+foe.aim*(i+1)*Min(cfg.reach,100)/6,3,i%2==1?ivory:red);
        } else if(foe.state=="recover"&&foe.timer>cfg.recovery-9) {
            pose=6;
            p+=foe.aim*6;
        }
        if(foe.flash>0) pose=7;
        float sx=foe.aim.x<0?-factor:factor;
        Paint(Image("enemy",pose%4,pose/4,64,56),p.x-32*sx,p.y-50*factor,64*sx,56*factor,foe.flash>3?Tint(0xff7366):Color.white);
        Paint(Image(""),p.x-12,p.y-48*factor,24,4,Tint(0x211430));
        Paint(Image(""),p.x-11,p.y-48*factor+1,Round(22f*foe.hp/cfg.enemyHp),2,pose==5?red:Tint(0xffb55e));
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
    return row;
}
