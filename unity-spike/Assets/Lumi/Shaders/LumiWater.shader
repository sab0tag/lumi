// Озеро (_Fall 0) і водоспад (_Fall 1): хвилі, відблиск неба, піна біля берега.
Shader "Lumi/Water"
{
    Properties { _Deep ("Deep", Color) = (.13,.42,.55,1) _Shallow ("Shallow", Color) = (.45,.85,.85,1) _Fall ("Waterfall", Range(0,1)) = 0 }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "Queue"="Transparent" "RenderType"="Transparent" }
        Pass
        {
            Tags { "LightMode"="UniversalForward" } Blend SrcAlpha OneMinusSrcAlpha ZWrite Off Cull Off
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fog
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/DeclareDepthTexture.hlsl"
            CBUFFER_START(UnityPerMaterial) half4 _Deep, _Shallow; half _Fall; CBUFFER_END
            struct A { float4 v:POSITION; float2 uv:TEXCOORD0; }; struct V { float4 p:SV_POSITION; float3 w:TEXCOORD0; float2 uv:TEXCOORD1; half fog:TEXCOORD2; };
            float h(float2 p) { return frac(sin(dot(p, float2(127.1, 311.7))) * 43758.5453); } float ns(float2 p) { float2 i = floor(p), f = frac(p); f = f * f * (3 - 2 * f); return lerp(lerp(h(i), h(i + float2(1,0)), f.x), lerp(h(i + float2(0,1)), h(i + 1), f.x), f.y); }
            V vert(A i) { V o; o.w = TransformObjectToWorld(i.v.xyz); o.p = TransformWorldToHClip(o.w); o.uv = i.uv; o.fog = ComputeFogFactor(o.p.z); return o; }
            half4 frag(V i) : SV_Target
            {
                float t = _Time.y; if (_Fall > .5) { float s = ns(float2(i.uv.x * 14, i.uv.y * 3 + t * 2.6)) * .6 + ns(float2(i.uv.x * 34, i.uv.y * 6 + t * 4)) * .4; half a = smoothstep(.22, .6, s) * smoothstep(0, .12, i.uv.x) * smoothstep(1, .88, i.uv.x); return half4(MixFog(lerp(_Shallow.rgb, 1, s) * (GetMainLight().color * .45 + SampleSH(float3(0,1,0)) * .7), i.fog), a * .85); }
                float2 q = i.w.xz; float e = .08, a0 = ns(q * 1.3 + t * .35) + ns(q * 2.7 - t * .5) * .5, ax = ns((q + float2(e,0)) * 1.3 + t * .35) + ns((q + float2(e,0)) * 2.7 - t * .5) * .5, az = ns((q + float2(0,e)) * 1.3 + t * .35) + ns((q + float2(0,e)) * 2.7 - t * .5) * .5; float3 n = normalize(float3((a0 - ax) / e * .09, 1, (a0 - az) / e * .09)), v = GetWorldSpaceNormalizeViewDir(i.w);
                float under = LinearEyeDepth(SampleSceneDepth(GetNormalizedScreenSpaceUV(i.p)), _ZBufferParams) - i.p.w; half depth = saturate(under / 2.2), fr = pow(1 - saturate(dot(n, v)), 4); Light l = GetMainLight(); half3 c = lerp(_Shallow.rgb, _Deep.rgb, depth) * (l.color * .5 + SampleSH(n)); c = lerp(c, SampleSH(reflect(-v, n)) * 1.7, fr * .75); c += l.color * pow(saturate(dot(reflect(-l.direction, n), v)), 220) * 1.6; half foam = smoothstep(.34, .05, under + ns(q * 3 + t * .4) * .22); c = lerp(c, l.color * .5 + SampleSH(n), foam * .8);
                return half4(MixFog(c, i.fog), saturate(.55 + depth * .4 + foam + fr * .3));
            }
            ENDHLSL
        }
    }
}
