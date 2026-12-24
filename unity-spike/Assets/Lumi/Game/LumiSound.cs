using System;
using Lumi.Core;
using UnityEngine;
namespace Lumi.Game
{
    /// <summary>Звук без файлів, як у браузерній версії: усе синтезується на старті в AudioClip. На Web немає OnAudioFilterRead, тому кліпи готові наперед.</summary>
    public sealed class LumiSound : MonoBehaviour
    {
        const int Rate = 44100; AudioSource music, wind, water, one; AudioClip jump, flap, splash, land, bell; readonly AudioClip[] steps = new AudioClip[5]; System.Random rnd = new System.Random(3);
        void Awake()
        {
            music = Loop(Music(), .55f); wind = Loop(Clip("wind", 4, (t, i) => Noise(.045f) * 3, true), .02f); water = Loop(Clip("water", 4, (t, i) => Noise(.16f) * 1.6f, true), 0); one = gameObject.AddComponent<AudioSource>();
            jump = Clip("jump", .25f, (t, i) => Sin(300 + 880 * t, t) * Env(t, .16f) * .25f + Noise(.3f) * Env(t, .1f) * .2f); flap = Clip("flap", .45f, (t, i) => Noise(.06f + .2f * t) * Env(t, .3f) * 1.8f + Sin(180 + 530 * t, t) * Env(t, .3f) * .3f);
            splash = Clip("splash", .6f, (t, i) => Noise(.25f) * Env(t, .4f) * .9f + Sin(500 - 900 * t * .5f, t) * Env(t, .2f) * .2f); land = Clip("land", .22f, (t, i) => Sin(140 - 300 * t, t) * Env(t, .15f) * .7f + Noise(.12f) * Env(t, .08f) * .6f); bell = Clip("bell", 2, (t, i) => Bell(587.33f, t) * .4f);
            float[] cut = { .28f, .08f, .16f, .4f, .11f }; for (int k = 0; k < 5; k++) { float f = cut[k]; steps[k] = Clip("step" + k, .14f, (t, i) => Noise(f) * Env(t, .07f)); }
        }
        float lp; float Noise(float cut) => lp += ((float)rnd.NextDouble() * 2 - 1 - lp) * cut;
        static float Sin(float f, float t) => Mathf.Sin(2 * Mathf.PI * f * t); static float Env(float t, float d) => Mathf.Min(1, t / .005f) * Mathf.Exp(-t / d * 4); static float Hz(int m) => 440 * Mathf.Pow(2, (m - 69) / 12f);
        static float Bell(float f, float t) => (Sin(f, t) + .35f * Sin(f * 2.003f, t) * Mathf.Exp(-t * 2) + .07f * Sin(f * 5.4f, t) * Mathf.Exp(-t * 14)) * Env(t, 2);
        AudioClip Clip(string n, float sec, Func<float, int, float> f, bool loop = false)
        {
            lp = 0; int len = (int)(sec * Rate); var a = new float[len]; for (int i = 0; i < len; i++) a[i] = f(i / (float)Rate, i); if (loop) { int x = Rate / 4; for (int i = 0; i < x; i++) { float k = i / (float)x; a[i] = a[i] * k + a[len - x + i] * (1 - k); } Array.Resize(ref a, len - x); }
            for (int i = 0; i < a.Length; i++) a[i] = Mathf.Clamp(a[i], -1, 1); var c = AudioClip.Create(n, a.Length, 1, Rate, false); c.SetData(a, 0); return c;
        }
        /// <summary>Чотири м'які акорди й пентатоніка поверх, 32 с по колу.</summary>
        AudioClip Music()
        {
            int[][] ch = { new[] { 38, 50, 57, 62, 66 }, new[] { 35, 47, 54, 62, 66 }, new[] { 31, 43, 55, 59, 66 }, new[] { 33, 45, 57, 61, 64 } }; int[] pent = { 62, 64, 66, 69, 71, 74, 76, 78, 81 }; const float bar = 8; var r = new System.Random(5); int len = (int)(32 * Rate); var a = new float[len];
            for (int b = 0; b < 4; b++) foreach (int m in ch[b]) foreach (float det in new[] { .9977f, 1.0029f }) { float f = Hz(m) * det, g = m < 45 ? .075f : .026f; int s = (int)(b * bar * Rate), n = (int)((bar + 1.2f) * Rate); for (int i = 0; i < n; i++) { float t = i / (float)Rate, e = Mathf.Min(1, t / 3) * Mathf.Clamp01((bar + 1.2f - t) / 3); a[(s + i) % len] += Sin(f, t) * e * g; } }
            int k = 4; for (float at = 1; at < 31; at += .5f + (float)r.NextDouble() * 1.5f) { k = Mathf.Clamp(k + r.Next(5) - 2, 0, 8); float f = Hz(pent[k]); int s = (int)(at * Rate); for (int i = 0; i < 2 * Rate; i++) a[(s + i) % len] += Bell(f, i / (float)Rate) * .06f; }
            var c = AudioClip.Create("music", len, 1, Rate, false); c.SetData(a, 0); return c;
        }
        AudioSource Loop(AudioClip c, float v) { var s = gameObject.AddComponent<AudioSource>(); s.clip = c; s.loop = true; s.volume = v; s.Play(); return s; }
        public void Play(Ev e, Player p) { switch (e) { case Ev.Jump: one.PlayOneShot(jump, .5f); break; case Ev.Flap: one.PlayOneShot(flap, .8f); one.PlayOneShot(bell, .12f); break; case Ev.Splash: one.PlayOneShot(splash, .8f); break; case Ev.Land: one.PlayOneShot(land, Mathf.Clamp((float)p.LandV / 12, .3f, 1)); break; case Ev.Caught: one.PlayOneShot(bell, .5f); break; } }
        public void Footstep(Surf s) { int k = s == Surf.Path ? 1 : s == Surf.Sand ? 2 : s == Surf.Rock ? 3 : s == Surf.Water ? 4 : 0; one.pitch = .92f + (float)rnd.NextDouble() * .16f; one.PlayOneShot(steps[k], .4f); }
        public void Frame(Player p, SliceWorld w) { float sp = (float)M.Hypot(p.Vx, p.Vz), k = 1 - Mathf.Exp(-5 * Time.deltaTime); wind.volume = Mathf.Lerp(wind.volume, .05f + sp / 20 * (p.Gliding ? .6f : .25f), k); wind.pitch = Mathf.Lerp(wind.pitch, .8f + sp / 30, k); water.volume = Mathf.Lerp(water.volume, .28f * (float)M.Smooth(18, 6, M.Hypot(p.X - w.PondX, p.Z - w.PondZ)), k); }
    }
}
