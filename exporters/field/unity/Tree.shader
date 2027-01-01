Shader "PixelStudio/Tree" {
    Properties {
        [PerRendererData] _MainTex ("Tree", 2D) = "white" {}
    }
    SubShader {
        Tags { "Queue"="Transparent" "RenderType"="Transparent" }
        Cull Off ZWrite Off
        Blend SrcAlpha OneMinusSrcAlpha
        Pass {
            CGPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "UnityCG.cginc"

            sampler2D _MainTex;
            float2 _Crown;
            float4 _Reveal;

            struct Output {
                float4 position : SV_POSITION;
                float2 uv : TEXCOORD0;
                float2 distanceToChest : TEXCOORD1;
            };

            Output vert(appdata_base v) {
                Output o;
                o.uv = v.texcoord.xy;
                float4 world = mul(unity_ObjectToWorld, v.vertex);
                world.x += _Crown.x * (o.uv.y - _Crown.y);
                o.position = mul(UNITY_MATRIX_VP, world);
                o.distanceToChest = (world.xy - _Reveal.xy) / (_Reveal.z * float2(36, 54));
                return o;
            }

            fixed4 frag(Output i) : SV_Target {
                fixed4 color = tex2D(_MainTex, i.uv);
                float edge = smoothstep(.7, 1, length(i.distanceToChest));
                color.a *= 1 - _Reveal.w * .78 * (1 - edge);
                return color;
            }
            ENDCG
        }
    }
}
