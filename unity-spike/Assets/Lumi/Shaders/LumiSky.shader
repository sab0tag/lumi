Shader "Lumi/Sky"
{
    Properties { _Top ("Top", Color) = (.5,.7,.93,1) _Mid ("Mid", Color) = (.91,.82,.95,1) _Low ("Low", Color) = (1,.9,.81,1) _Stars ("Stars", Range(0,1)) = 0 }
    SubShader
    {
        Tags { "Queue"="Background" "RenderType"="Background" "PreviewType"="Skybox" } Cull Off ZWrite Off
        Pass
        {
            HLSLPROGRAM
            #pragma vertex vert
            #pragma fragment frag
            #include "Packages/com.unity.render-pipelines.universal/ShaderLibrary/Core.hlsl"
            CBUFFER_START(UnityPerMaterial) half4 _Top, _Mid, _Low; half _Stars; CBUFFER_END
            struct V { float4 p:SV_POSITION; float3 d:TEXCOORD0; }; V vert(float4 v:POSITION) { V o; o.p = TransformObjectToHClip(v.xyz); o.d = v.xyz; return o; }
            half4 frag(V i) : SV_Target { float3 d = normalize(i.d); half3 c = lerp(_Low.rgb, _Mid.rgb, smoothstep(-.12, .12, d.y)); c = lerp(c, _Top.rgb, smoothstep(.05, .65, d.y)); float3 q = floor(d * 170); float s = frac(sin(dot(q, float3(12.99, 78.23, 37.72))) * 43758.55); c += _Stars * step(.9975, s) * smoothstep(.02, .4, d.y); return half4(c, 1); }
            ENDHLSL
        }
    }
}
