using System;
using System.IO;
using UnityEngine;

namespace PixelStudio {
[DisallowMultipleComponent]
public sealed class PixelForest : MonoBehaviour {
    [Serializable] public class Frame {
        public float x,y,u,v,scale,lx,ly,ax,ay,a,bx,by,b;
    }
    [Serializable] public class Shot {
        public string id;
        public float ms,rain,lum,fog,wind,reflection;
        public int detail;
    }
    [Serializable] public class Travel {
        public int width,height,w,h,ms;
        public float camera,skyline,lx,ly,moon;
        public Frame[] frames;
        public string[] textures;
        public Shot[] shots;
    }
    [Range(0,1.8f)] public float lanterns=1.08f;
    [Range(0,1)] public float rain=.38f, fog=.62f, wind=.33f, reflections=1;
    [Range(-1,1)] public float cameraOffset=0;
    public bool autoCamera=true, playing=true;
    public float elapsed;
    Material surface;
    RenderTexture output;
    Texture2D[] maps;
    Travel config;
    public RenderTexture Output => output;

    void OnEnable() {
        config=JsonUtility.FromJson<Travel>(Resources.Load<TextAsset>("PixelForest/travel").text);
        surface=new Material(Resources.Load<Shader>("PixelForest/Surface"));
        maps=new Texture2D[config.textures.Length];
        for(int i=0;i<maps.Length;i++){
            string key=config.textures[i];
            var tex=maps[i]=new Texture2D(2,2,TextureFormat.RGBA32,false,true);
            if(!tex.LoadImage(Resources.Load<TextAsset>("PixelForest/"+key).bytes,true))
                throw new IOException("PNG "+key);
            tex.filterMode=key=="field"?FilterMode.Bilinear:FilterMode.Point;
            tex.wrapMode=key=="field"?TextureWrapMode.Repeat:TextureWrapMode.Clamp;
            surface.SetTexture(key=="material"?"ps_material":key,tex);
            if(key=="walker") Pair("atlas",tex.width,tex.height);
        }
        output=new RenderTexture(config.width,config.height,0,RenderTextureFormat.ARGB32,RenderTextureReadWrite.Linear);
        output.filterMode=FilterMode.Point;
        Pair("ps_size",config.w,config.h);
        Pair("res",config.width,config.height);
        Pair("lamp",config.lx,config.ly);
        surface.SetFloat("moon",config.moon);
        surface.SetFloat("skyline",config.skyline);
        Seek(elapsed);
    }
    void Pair(string key,float x,float y,float z=0) {
        surface.SetVector(key,new Vector4(x,y,z,0));
    }
    public void Seek(float ms) {
        float duration=config.frames.Length*config.ms;
        elapsed=Mathf.Repeat(ms,duration);
        Frame f=config.frames[(int)(elapsed/config.ms)];
        float offset=autoCamera?.88f*Mathf.Sin(elapsed*2*Mathf.PI/duration):cameraOffset;
        surface.SetFloat("cam",offset*config.camera);
        surface.SetFloat("ps_time",elapsed/1000);
        surface.SetFloat("ps_scale",f.scale);
        Pair("foot",f.x,f.y);
        Pair("pose",f.u,f.v);
        Pair("hand",f.lx,f.ly);
        Pair("soleL",f.ax,f.ay,f.a);
        Pair("soleR",f.bx,f.by,f.b);
        surface.SetFloat("rain",rain);
        surface.SetFloat("ps_fog",fog);
        surface.SetFloat("wind",wind);
        surface.SetFloat("ps_reflection",reflections);
        surface.SetFloat("lum",lanterns);
        var previous=RenderTexture.active;
        bool srgb=GL.sRGBWrite;
        try {
            GL.sRGBWrite=false;
            Graphics.Blit(null,output,surface,0);
        } finally {
            RenderTexture.active=previous;
            GL.sRGBWrite=srgb;
        }
    }
    void Update(){Seek(elapsed+(playing?Time.deltaTime*1000:0));}
    void OnGUI(){
        if(output) GUI.DrawTexture(new Rect(0,0,Screen.width,Screen.height),output,ScaleMode.ScaleToFit,false);
    }
    void Release(UnityEngine.Object obj){
        if(!obj) return;
        if(Application.isPlaying) Destroy(obj); else DestroyImmediate(obj);
    }
    void OnDisable(){
        if(maps!=null) foreach(var tex in maps) Release(tex);
        Release(output);
        Release(surface);
    }

#if UNITY_EDITOR
    [UnityEditor.MenuItem("Pixel Studio/Rowan - Add forest")]
    public static void Add(){
        var obj=new GameObject("Rowan");
        UnityEditor.Undo.RegisterCreatedObjectUndo(obj,"Rowan");
        obj.AddComponent<PixelForest>();
        UnityEditor.Selection.activeGameObject=obj;
    }
    public static void Capture(){
        var folder=Environment.GetEnvironmentVariable("PIXEL_CAPTURES");
        if(string.IsNullOrEmpty(folder)) throw new IOException("PIXEL_CAPTURES");
        var obj=new GameObject("Validate");
        var scene=obj.AddComponent<PixelForest>();
        try {
            if(!scene.surface) scene.OnEnable();
            if(UnityEditor.ShaderUtil.ShaderHasError(scene.surface.shader))
                throw new InvalidDataException("Surface.shader");
            foreach(var shot in scene.config.shots){
                scene.rain=shot.rain;
                scene.lanterns=shot.lum;
                scene.wind=shot.wind;
                scene.fog=shot.fog;
                scene.reflections=shot.reflection;
                scene.surface.SetInt("detail",shot.detail);
                scene.Seek(shot.ms);
                var saved=RenderTexture.active;
                var frame=new Texture2D(scene.output.width,scene.output.height,TextureFormat.RGBA32,false,true);
                try {
                    RenderTexture.active=scene.output;
                    frame.ReadPixels(new Rect(0,0,frame.width,frame.height),0,0);
                    frame.Apply();
                    File.WriteAllBytes(Path.Combine(folder,"unity-"+shot.id+".png"),frame.EncodeToPNG());
                    Debug.Log("Pixel Studio "+shot.id+" "+frame.width+"x"+frame.height);
                } finally {RenderTexture.active=saved; DestroyImmediate(frame);}
            }
        } finally {scene.OnDisable(); DestroyImmediate(obj);}
    }
#endif
}
}
