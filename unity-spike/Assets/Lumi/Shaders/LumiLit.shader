// Кольори вершин + м'яке світло + контровий обідок + вітер. Одна програма для рельєфу, каменю, листя, трави, накидки.
Shader "Lumi/Lit"
{
    Properties
    {
        _Tint ("Tint", Color) = (1,1,1,1) _Rim ("Rim", Range(0,1)) = .25 _Wrap ("Wrap", Range(0,1)) = .45 _Wind ("Wind", Range(0,1)) = 0
        _Leaf ("Leaf cut-out", Range(0,1)) = 0 _Glow ("Glow", Color) = (0,0,0,0) _Edge ("Edge glow", Range(0,2)) = 0 [Enum(Off,0,Back,2)] _Cull ("Cull", Float) = 2
    }
    SubShader
    {
        Tags { "RenderPipeline"="UniversalPipeline" "RenderType"="Opaque" "Queue"="Geometry" }
        HLSLINCLUDE
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
        #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Lighting.hlsl"
        CBUFFER_START(UnityPerMaterial) half4 _Tint, _Glow; half _Rim, _Wrap, _Wind, _Leaf, _Edge, _Cull; CBUFFER_END
        float4 _LumiHero;
        struct A { float4 v:POSITION; float3 n:NORMAL; half4 c:COLOR; float2 uv:TEXCOORD0; UNITY_VERTEX_INPUT_INSTANCE_ID };
        // uv.y — наскільки вершина гнеться (0 біля кореня)
        float3 Sway(float3 w, float bend) { float k = _Wind * bend; float3 d = float3(sin(_Time.y * 1.7 + w.x * .6 + w.z * .4), 0, cos(_Time.y * 1.3 + w.x * .3)) * .09 * k; float2 h = w.xz - _LumiHero.xz; float r = saturate(1 - length(h) / 1.1) * saturate(1 - abs(w.y - _LumiHero.y) / 1.5); d.xz += normalize(h + 1e-4) * r * .45 * k; d.y -= r * .25 * k; return w + d; }
        void Cut(float2 uv) { if (_Leaf > .5) { float2 q = uv * 2 - 1; clip(1 - q.x * q.x * (1.6 + q.y) - q.y * q.y); } }
        ENDHLSL
        Pass
        {
            Tags { "LightMode"="UniversalForward" } Cull [_Cull]
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_fog
            #pragma multi_compile_instancing
            #pragma multi_compile _ _MAIN_LIGHT_SHADOWS _MAIN_LIGHT_SHADOWS_CASCADE
            #pragma multi_compile _ _ADDITIONAL_LIGHTS
            #pragma multi_compile _ _CLUSTER_LIGHT_LOOP
            #pragma multi_compile_fragment _ _SHADOWS_SOFT
            struct V { float4 p:SV_POSITION; float3 w:TEXCOORD0; half3 n:TEXCOORD1; half4 c:COLOR; float2 uv:TEXCOORD2; half fog:TEXCOORD3; UNITY_VERTEX_OUTPUT_STEREO };
            V vert(A i) { V o; UNITY_SETUP_INSTANCE_ID(i); UNITY_INITIALIZE_VERTEX_OUTPUT_STEREO(o); o.w = Sway(TransformObjectToWorld(i.v.xyz), i.uv.y); o.p = TransformWorldToHClip(o.w); o.n = TransformObjectToWorldNormal(i.n); o.c = i.c; o.uv = i.uv; o.fog = ComputeFogFactor(o.p.z); return o; }
            half4 frag(V i, half face:VFACE) : SV_Target
            {
                Cut(i.uv); half3 n = normalize(i.n) * (face > 0 ? 1 : -1), v = GetWorldSpaceNormalizeViewDir(i.w), a = i.c.rgb * _Tint.rgb; Light l = GetMainLight(TransformWorldToShadowCoord(i.w));
                half d = saturate((dot(n, l.direction) + _Wrap) / (1 + _Wrap)); d = d * d * (3 - 2 * d); half3 c = a * (l.color * d * lerp(.35, 1, l.shadowAttenuation) + SampleSH(n)); half rim = pow(1 - saturate(dot(n, v)), 3) * _Rim; c += rim * (l.color * .35 + SampleSH(n)) * a * 1.6;
                #if defined(_ADDITIONAL_LIGHTS)
                InputData inputData = (InputData)0; inputData.positionWS = i.w; inputData.normalizedScreenSpaceUV = GetNormalizedScreenSpaceUV(i.p); uint count = GetAdditionalLightsCount();
                LIGHT_LOOP_BEGIN(count) Light q = GetAdditionalLight(lightIndex, i.w); c += a * q.color * q.distanceAttenuation * saturate(dot(n, q.direction) * .6 + .4); LIGHT_LOOP_END
                #endif
                half e = max(smoothstep(.9, 1, abs(i.uv.x * 2 - 1)), smoothstep(.11, 0, i.uv.y)); c += _Glow.rgb + _Edge * e * half3(2.6, 1.35, .4); return half4(MixFog(c, i.fog), 1);
            }
            ENDHLSL
        }
        Pass
        {
            Name "ShadowCaster" Tags { "LightMode"="ShadowCaster" } ColorMask 0 Cull [_Cull]
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Shadows.hlsl"
            float3 _LightDirection; struct V { float4 p:SV_POSITION; float2 uv:TEXCOORD0; };
            V vert(A i) { V o; UNITY_SETUP_INSTANCE_ID(i); float3 w = Sway(TransformObjectToWorld(i.v.xyz), i.uv.y); o.p = ApplyShadowClamping(TransformWorldToHClip(ApplyShadowBias(w, TransformObjectToWorldNormal(i.n), _LightDirection))); o.uv = i.uv; return o; }
            half4 frag(V i) : SV_Target { Cut(i.uv); return 0; }
            ENDHLSL
        }
        Pass
        {
            Name "DepthOnly" Tags { "LightMode"="DepthOnly" } ColorMask R Cull [_Cull]
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #pragma multi_compile_instancing
            struct V { float4 p:SV_POSITION; float2 uv:TEXCOORD0; };
            V vert(A i) { V o; UNITY_SETUP_INSTANCE_ID(i); o.p = TransformWorldToHClip(Sway(TransformObjectToWorld(i.v.xyz), i.uv.y)); o.uv = i.uv; return o; }
            half frag(V i) : SV_Target { Cut(i.uv); return i.p.z; }
            ENDHLSL
        }
    }
}
