using UnityEngine;
using UnityEngine.Rendering;
namespace Lumi.Game
{
    /// <summary>День і ніч: сонце, небо, туман, ліхтарі. Night 0..1; клавіша N або замір перемикають плавно.</summary>
    [ExecuteAlways] public sealed class LumiLight : MonoBehaviour
    {
        [Range(0, 1)] public float Night; public float Goal; public Light Sun; public Material Sky; public Light[] Lanterns;
        static Color C(string h) { ColorUtility.TryParseHtmlString(h, out var c); return c; }
        static readonly Color[] Top = { C("#7fb2ee"), C("#1d1f52") }, Mid = { C("#e9d2f2"), C("#6a5aa8") }, Low = { C("#ffe6cf"), C("#a884c4") }, SunC = { C("#ffe2b8"), C("#9fb4ff") }, Amb = { C("#b9b4e6"), C("#4a4a8c") }, Gnd = { C("#8f9a5c"), C("#2f3358") }, Fog = { C("#dccdf0"), C("#5b5092") };
        static Color L(Color[] c, float k) => Color.Lerp(c[0], c[1], k);
        void Update()
        {
            if (Application.isPlaying) { var k = UnityEngine.InputSystem.Keyboard.current; if (k != null && k.nKey.wasPressedThisFrame) Goal = Goal > .5f ? 0 : 1; Night = Mathf.MoveTowards(Night, Goal, Time.deltaTime / 4); }
            if (!Sun || !Sky) return; Sun.color = L(SunC, Night); Sun.intensity = Mathf.Lerp(1.9f, .75f, Night); Sun.transform.rotation = Quaternion.Euler(Mathf.Lerp(42, 30, Night), Mathf.Lerp(-38, 24, Night), 0);
            RenderSettings.ambientMode = AmbientMode.Trilight; RenderSettings.ambientSkyColor = L(Amb, Night); RenderSettings.ambientEquatorColor = L(Mid, Night) * .55f; RenderSettings.ambientGroundColor = L(Gnd, Night) * .7f; RenderSettings.fog = true; RenderSettings.fogMode = FogMode.Exponential; RenderSettings.fogColor = L(Fog, Night); RenderSettings.fogDensity = .0065f;
            Sky.SetColor("_Top", L(Top, Night)); Sky.SetColor("_Mid", L(Mid, Night)); Sky.SetColor("_Low", L(Low, Night)); Sky.SetFloat("_Stars", Night); Shader.SetGlobalFloat("_LumiNight", Night); if (Lanterns != null) foreach (var l in Lanterns) if (l) l.intensity = Mathf.Lerp(.4f, 5, Night);
        }
    }
}
