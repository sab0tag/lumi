using System.Collections.Generic;
using Lumi.Core;
using UnityEngine;
using static Lumi.Game.Space3;
namespace Lumi.Game
{
    /// <summary>Процедурна анімація на кістках hero.glb: спрощений порт web/js/bunny.js. Числа поз ті самі; хутро, очі й міміка не перенесені.</summary>
    public sealed class HeroRig : MonoBehaviour
    {
        const float Size = 1.1f;
        public Transform Model; public Material CapeMat; Transform pivot; readonly Dictionary<string, Transform> B = new Dictionary<string, Transform>();
        float t, ph, wing, sq, sv, lean, roll, air, prone, dive; readonly Vector2[,] ear = new Vector2[2, 3], earV = new Vector2[2, 3]; Cape cape;
        static readonly string[] Side = { "L", "R" }; static readonly int Edge = Shader.PropertyToID("_Edge");
        void Awake()
        {
            pivot = new GameObject("pivot").transform; pivot.SetParent(transform, false); transform.localScale = Vector3.one * Size; Model.SetParent(pivot, false); Model.localPosition = Vector3.down * .55f;
            foreach (var x in Model.GetComponentsInChildren<Transform>(true)) B[x.name] = x; cape = new Cape(CapeMat);
        }
        void Set(string b, float x, float y = 0, float z = 0) { if (B.TryGetValue(b, out var q)) q.localRotation = Rot(x, y, z); }
        /// <summary>Повертає кількість кроків за кадр.</summary>
        public int Pose(Player p, Vector3 at, float dt)
        {
            t += dt; float sp = (float)M.Hypot(p.Vx, p.Vz), run = Mathf.Clamp(sp / 7.2f, 0, 1.5f), rn = Mathf.Min(run, 1), vy = (float)p.Vy; bool fly = !p.Grounded; int steps = 0; float s = Mathf.Sin((float)p.Yaw), c = Mathf.Cos((float)p.Yaw), aF = (float)(p.Ax * s + p.Az * c), aR = (float)(p.Ax * c - p.Az * s);
            wing = Damp(wing, p.Gliding || p.InDraft && fly || p.FlapT < .42 ? 1 : 0, p.Gliding ? 8 : 6, dt); air = Damp(air, fly ? 1 : 0, 14, dt); dive = Damp(dive, p.Diving ? 1 : 0, 5, dt); prone = Damp(prone, p.Gliding ? p.InDraft ? .55f : 1 : 0, 5, dt); float flap = p.FlapT < .5 ? Mathf.Sin((float)p.FlapT / .5f * Mathf.PI) : 0;
            if (!fly && sp > .35f) { int was = Mathf.FloorToInt(ph / Mathf.PI); ph += dt * (3.6f + sp * 1.42f); steps = Mathf.FloorToInt(ph / Mathf.PI) - was; } else if (!fly) ph = Mathf.Round(ph / Mathf.PI) * Mathf.PI;
            float hop = fly ? 0 : Mathf.Abs(Mathf.Sin(ph)) * Mathf.Clamp01(sp / 3), sw = Mathf.Sin(ph) * rn * (1 - air), cw = Mathf.Cos(ph) * rn * (1 - air), goal = p.Prep > 0 ? .3f : fly && !p.Gliding ? Mathf.Clamp(-Mathf.Abs(vy) * .013f, -.13f, 0) : p.Recover > 0 ? .14f : -hop * .035f;
            if (p.LandT < dt * 1.5f && p.LandV > 2) sv += Mathf.Min((float)p.LandV, 16) * .26f; int n = Mathf.Max(1, Mathf.CeilToInt(dt / .008f)); float h = dt / n; for (int i = 0; i < n; i++) { sv += ((goal - sq) * 330 - sv * 21) * h; sq = Mathf.Clamp(sq + sv * h, -.22f, .42f); }
            lean = Damp(lean, p.Swimming ? .5f : fly ? Mathf.Clamp(sp * .02f - vy * .012f, -.12f, .3f) : run * .17f + Mathf.Clamp(aF * .011f, -.24f, .22f), 9, dt); roll = Damp(roll, p.Gliding ? (float)p.Bank : Mathf.Clamp((float)p.Bank * .9f - aR * .003f, -.3f, .3f), 9, dt);
            transform.SetPositionAndRotation(at, Yaw(p.Yaw)); float pitch = lean + prone * (1.12f + dive * .5f - Mathf.Clamp(vy * .06f, 0, .5f));
            pivot.localPosition = Vector3.up * (.55f + hop * .13f - sq * .34f + prone * .18f - (p.Swimming ? .05f + Mathf.Sin(t * 2.4f) * .05f : 0)); pivot.localRotation = Rot(pitch, 0, roll); pivot.localScale = new Vector3(1 + sq * .42f, 1 - sq * .72f + Mathf.Sin(t * 2.1f) * .01f, 1 + sq * .42f);
            Set("hips", 0, -sw * .16f); Set("chest", rn * .05f + Mathf.Sin(t * 2.1f) * .012f, sw * .3f); Set("head", -pitch * .72f + prone * .02f + Mathf.Abs(cw) * .05f + Mathf.Clamp(vy * .012f, -.2f, .1f) * air, -sw * .14f, -roll * .5f + Mathf.Sin(t * .7f) * .03f * (1 - rn));
            float tuck = air * (1 - prone), rise = Mathf.Clamp(vy / 9, -1, 1);
            for (int i = 0; i < 2; i++)
            {
                float k = i == 1 ? 1 : -1, w = k * sw, wc = k * cw, kick = prone * (.75f + Mathf.Sin(t * 3 + i * 2) * .06f); string q = Side[i];
                Set("arm" + q, (w * .95f - rn * .15f) * (1 - wing) - tuck * (.35f + Mathf.Max(0, rise) * .9f) * (1 - wing), 0, k * (-.42f * (1 - wing) * (1 - tuck * .9f) + wing * (.62f - flap * 1.25f) + tuck * .35f * (1 - wing)));
                Set("fore" + q, -(.35f + rn * .55f) * (1 - wing), 0, k * wing * (.32f - flap * .3f));
                Set("leg" + q, -w * 1.02f + tuck * (rise > 0 ? .62f : .75f) * rise + kick + (p.Swimming ? Mathf.Sin(t * 9 + i * Mathf.PI) * .6f : 0) - (p.Prep > 0 ? .25f : 0), 0, k * .03f);
                Set("foot" + q, Mathf.Clamp(w * .75f - Mathf.Max(0, -wc) * .3f, -.7f, .9f) + tuck * (rise > 0 ? .55f : -.3f) + kick * .7f);
                Ears(i, k, sp, vy, aF, h, n);
            }
            Set("tail", Mathf.Sin(t * 11) * .12f * rn, Mathf.Sin(t * 8) * .12f * rn); var chest = B.TryGetValue("chest", out var ch) ? ch : transform; cape.Step(chest, wing, flap, V(p.Vx, 0, p.Vz), p.Grounded ? at.y + .03f : -1e3f, dt, t); CapeMat.SetFloat(Edge, wing * (.62f + .1f * Mathf.Sin(t * 2.6f)) + flap * .9f);
            return steps;
        }
        void Ears(int i, float k, float sp, float vy, float aF, float h, int n)
        {
            float wind = Mathf.Clamp(sp * .05f, 0, .95f) * (1 - prone * .35f), up = Mathf.Clamp(vy * .045f, -.75f, .6f) * (1 - prone);
            for (int j = 0; j < 3; j++)
            {
                var goal = j == 0 ? new Vector2(-.06f - wind * .55f - up * .42f, -k * .03f) : new Vector2(ear[i, j - 1].x * .42f - wind * .3f + Mathf.Sin(t * (13 + j) + k) * .05f * wind, ear[i, j - 1].y * .4f); float K = j == 0 ? 150 : j == 1 ? 95 : 70, C = j == 0 ? 11 : j == 1 ? 8 : 6.2f;
                for (int q = 0; q < n; q++) { earV[i, j] += ((goal - ear[i, j]) * K - earV[i, j] * C - new Vector2(Mathf.Clamp(aF, -30, 30) * .6f, 0)) * h; ear[i, j] += earV[i, j] * h; }
                Set("ear" + Side[i] + (j + 1), ear[i, j].x, 0, ear[i, j].y);
            }
        }
        void LateUpdate() => cape.Draw();
    }

    /// <summary>Накидка: сітка Верле, верхній ряд тримається плечей; у польоті розкривається крилами.</summary>
    public sealed class Cape
    {
        const int X = 13, Y = 9; readonly Vector3[] p = new Vector3[X * Y], o = new Vector3[X * Y]; readonly Mesh mesh; readonly Material mat; bool fresh = true;
        public Cape(Material m)
        {
            mat = m; mesh = new Mesh { name = "cape" }; mesh.MarkDynamic(); var uv = new Vector2[X * Y]; var col = new Color[X * Y]; var id = new List<int>();
            for (int j = 0; j < Y; j++) for (int i = 0; i < X; i++) { uv[j * X + i] = new Vector2(i / (X - 1f), 1 - j / (Y - 1f)); col[j * X + i] = Color.white; if (i < X - 1 && j < Y - 1) { int a = j * X + i; id.AddRange(new[] { a, a + 1, a + X, a + 1, a + X + 1, a + X }); } }
            mesh.vertices = p; mesh.uv = uv; mesh.colors = col; mesh.SetTriangles(id, 0);
        }
        static Vector3 Rest(float u, float v, float w)
        {
            float s = u * 2 - 1, a = s * (2.72f - v * .62f), sh = Mathf.Min(1, v * 3.2f), R = .225f + .115f * Mathf.Sin(sh * 1.5708f) + v * .2f;
            var hang = new Vector3(-Mathf.Sin(a) * R * 1.14f, .195f - v * .62f, -Mathf.Cos(a) * R * 1.05f - .02f); var open = new Vector3(-s * (.35f + .75f * Mathf.Sin(Mathf.Min(1, v * 1.6f) * 1.57f)), .18f - v * .1f, -.12f - v * (.75f - .3f * Mathf.Abs(s))); return Vector3.Lerp(hang, open, w);
        }
        public void Step(Transform chest, float w, float flap, Vector3 vel, float floor, float dt, float t)
        {
            var c = chest.position; float cell = .62f / (Y - 1) * 1.1f; dt = Mathf.Min(dt, 1 / 30f);
            for (int j = 0; j < Y; j++) for (int i = 0; i < X; i++)
            {
                int k = j * X + i; float v = j / (Y - 1f); var goal = chest.TransformPoint(Rest(i / (X - 1f), v, w) + Vector3.up * flap * .22f * Mathf.Abs(i / (X - 1f) * 2 - 1)); if (fresh || j == 0 || (p[k] - goal).sqrMagnitude > 9) { p[k] = o[k] = goal; continue; }
                var was = p[k]; var wind = -vel * (1.35f * (1 - w * .8f)) + new Vector3(Mathf.Sin(t * 2.1f + i), 0, Mathf.Cos(t * 1.7f + j)) * .5f; p[k] += (p[k] - o[k]) * .94f + (Vector3.down * 9 * (1 - w) + wind) * (dt * dt); o[k] = was; p[k] = Vector3.Lerp(p[k], goal, 1 - Mathf.Exp(-(w * 16 + 5 * (1 - v)) * dt));
            }
            fresh = false;
            for (int it = 0; it < 3; it++) for (int j = 1; j < Y; j++) for (int i = 0; i < X; i++) { int k = j * X + i; var d = p[k] - p[k - X]; float l = d.magnitude; if (l > cell * (1 + w)) p[k] = p[k - X] + d / l * cell * (1 + w); var r = p[k] - c; r.y *= .55f; float m = r.magnitude; if (m < .3f && w < .5f) p[k] += (p[k] - c).normalized * (.3f - m); if (p[k].y < floor) p[k].y = floor; }
        }
        public void Draw() { mesh.vertices = p; mesh.RecalculateNormals(); mesh.RecalculateBounds(); Graphics.RenderMesh(new RenderParams(mat) { shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.On, receiveShadows = true }, mesh, 0, Matrix4x4.identity); }
    }
}
