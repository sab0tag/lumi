using System.Collections.Generic;
using System.IO;
using System.Linq;
using Lumi.Core;
using Lumi.Game;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.Rendering;
using UnityEngine.Rendering.Universal;
using static Lumi.Game.Space3;
namespace Lumi.EditorTools
{
    /// <summary>Збирає контрольну сцену з моделей і розстановки браузерної версії. Меню LUMI → Build slice або -executeMethod Lumi.EditorTools.SliceBuilder.Build.</summary>
    public static class SliceBuilder
    {
        public const string ScenePath = "Assets/Lumi/Slice.unity"; const string Gen = "Assets/Lumi/Generated"; static SliceWorld W; static Transform root;
        [MenuItem("LUMI/Build slice")] public static void Build()
        {
            AssetDatabase.DeleteAsset(Gen); AssetDatabase.CreateFolder("Assets/Lumi", "Generated"); W = SliceWorld.Parse(File.ReadAllText("Assets/Lumi/Resources/slice.txt")); Pipeline();
            var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single); root = new GameObject("World").transform;
            Material solid = Mat("solid", 0, .22f), leaf = Mat("leaf", .6f, .35f, true, true), grass = Mat("grass", 1, .1f, false, true), cape = Mat("cape", 0, .35f, false, true, "#5b2f96"), window = Mat("lamp", 0, 0); window.SetColor("_Glow", new Color(2.2f, 1.5f, .6f));
            Mesh("terrain", Ground(), solid); Water(); Grass(grass);
            foreach (var m in W.Models) Put(m.Kind == "cliff" || m.Kind == "island" ? m.Kind : "rocks", m.Kind, m, solid);
            foreach (var t in W.Trees) { var g = Put(t.Kind == "oak" ? "oak" : "trees", t.Kind, t, solid); Crown(t, g, leaf); }
            Put("house", "house", new Item { X = W.HouseX, Y = W.HouseY, Z = W.HouseZ, S = W.HouseS, A = W.HouseA }, solid); var bush = Ball("bush", 90, .5f, .32f); var tone = new[] { "#7f9a3c", "#e79ac0", "#b9a2f0" }; foreach (var b in W.Bushes) { var g = Leafy("bush", bush, leaf, V(b.X, b.Y + b.S * .35, b.Z), (float)b.S * 1.5f); Tint(g, tone[b.Kind[4] - '0']); }
            var lamps = new List<Light>(); foreach (var l in W.Lanterns) { var g = GameObject.CreatePrimitive(PrimitiveType.Sphere); Object.DestroyImmediate(g.GetComponent<Collider>()); g.name = "lantern"; g.transform.SetParent(root); g.transform.position = V(l.X, l.Y + 1.7, l.Z); g.transform.localScale = Vector3.one * .22f; g.GetComponent<Renderer>().sharedMaterial = window; var q = g.AddComponent<Light>(); q.type = LightType.Point; q.range = 7; q.color = new Color(1, .75f, .42f); lamps.Add(q); }
            foreach (var u in W.Drafts) Updraft(u);
            Hero(solid, cape, lamps.ToArray()); EditorSceneManager.SaveScene(scene, ScenePath); EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(ScenePath, true) }; AssetDatabase.SaveAssets(); Debug.Log("LUMI: сцену зібрано");
        }
        static void Pipeline()
        {
            var r = ScriptableObject.CreateInstance<UniversalRendererData>(); AssetDatabase.CreateAsset(r, Gen + "/Renderer.asset"); ResourceReloader.TryReloadAllNullIn(r, UniversalRenderPipelineAsset.packagePath); var a = UniversalRenderPipelineAsset.Create(r); a.supportsCameraDepthTexture = true; a.supportsHDR = true; a.msaaSampleCount = 2; a.shadowDistance = 45; a.mainLightShadowmapResolution = 2048; a.shadowCascadeCount = 2; AssetDatabase.CreateAsset(a, Gen + "/URP.asset");
            GraphicsSettings.defaultRenderPipeline = a; int now = QualitySettings.GetQualityLevel(); for (int i = 0; i < QualitySettings.names.Length; i++) { QualitySettings.SetQualityLevel(i, false); QualitySettings.renderPipeline = a; } QualitySettings.SetQualityLevel(now, false); PlayerSettings.colorSpace = ColorSpace.Linear;
        }
        static Color Hex(string h) { ColorUtility.TryParseHtmlString(h, out var c); return c.linear; }
        static Material Mat(string n, float wind, float rim, bool leaf = false, bool two = false, string tint = "#ffffff") { var m = new Material(Shader.Find("Lumi/Lit")) { name = n, enableInstancing = true }; m.SetFloat("_Wind", wind); m.SetFloat("_Rim", rim); m.SetFloat("_Leaf", leaf ? 1 : 0); m.SetFloat("_Cull", two ? 0 : 2); ColorUtility.TryParseHtmlString(tint, out var c); m.SetColor("_Tint", c); AssetDatabase.CreateAsset(m, $"{Gen}/{n}.mat"); return m; }
        static readonly Dictionary<(Material, string), Material> tints = new Dictionary<(Material, string), Material>();
        static void Tint(GameObject g, string hex) { var r = g.GetComponent<Renderer>(); var k = (r.sharedMaterial, hex); if (!tints.TryGetValue(k, out var m) || !m) { m = new Material(r.sharedMaterial); ColorUtility.TryParseHtmlString(hex, out var c); m.SetColor("_Tint", c); AssetDatabase.CreateAsset(m, $"{Gen}/{r.sharedMaterial.name}-{hex.Substring(1)}.mat"); tints[k] = m; } r.sharedMaterial = m; }
        static GameObject Mesh(string n, Mesh m, Material mat) { AssetDatabase.CreateAsset(m, $"{Gen}/{n}.asset"); var g = new GameObject(n, typeof(MeshFilter), typeof(MeshRenderer)); g.transform.SetParent(root); g.GetComponent<MeshFilter>().sharedMesh = m; g.GetComponent<MeshRenderer>().sharedMaterial = mat; g.isStatic = true; return g; }
        static GameObject Leafy(string n, Mesh m, Material mat, Vector3 at, float s) { var g = new GameObject(n, typeof(MeshFilter), typeof(MeshRenderer)); g.transform.SetParent(root); g.transform.position = at; g.transform.localScale = Vector3.one * s; g.GetComponent<MeshFilter>().sharedMesh = m; g.GetComponent<MeshRenderer>().sharedMaterial = mat; return g; }

        /// <summary>Рельєф ядра як сітка: колір трави, стежки, піску й моху з палітри Visual Reference Pack.</summary>
        static Mesh Ground()
        {
            const int N = 220; const float R = 38; var v = new Vector3[(N + 1) * (N + 1)]; var c = new Color[v.Length]; var id = new List<int>(); Color dark = Hex("#6f8a34"), light = Hex("#a9bd52"), path = Hex("#cdb48f"), sand = Hex("#e3cf9f"), rock = Hex("#8d8597");
            for (int j = 0; j <= N; j++) for (int i = 0; i <= N; i++)
            {
                double x = (i / (double)N * 2 - 1) * R, z = (j / (double)N * 2 - 1) * R, e = SliceWorld.Edge(System.Math.Atan2(z, x)) - M.Hypot(x, z); int k = j * (N + 1) + i; double h = W.TerrainRaw(x, z); if (e < .4) h -= (0.4 - e) * 5; v[k] = V(x, h, z); var q = Color.Lerp(dark, light, (float)M.Smooth(.32, .68, M.Fbm(x * .13 + 3, z * .13)));
                q = Color.Lerp(q, path, (float)M.Smooth(1.15, .75, W.PathD(x, z))); q = Color.Lerp(q, sand, (float)M.Smooth(1.4, .6, W.PondD(x, z))); c[k] = Color.Lerp(q, rock, (float)M.Smooth(.6, -.2, e));
                if (i < N && j < N && e > -3) id.AddRange(new[] { k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2 }.Reverse());
            }
            var m = new Mesh { name = "terrain", indexFormat = IndexFormat.UInt32, vertices = v, colors = c }; m.SetTriangles(id, 0); m.uv = new Vector2[v.Length]; m.RecalculateNormals(); m.RecalculateBounds(); return m;
        }
        static void Water()
        {
            Material Make(string n, float fall) { var m = new Material(Shader.Find("Lumi/Water")) { name = n }; m.SetFloat("_Fall", fall); AssetDatabase.CreateAsset(m, $"{Gen}/{n}.mat"); return m; } GameObject Quad(string n, Material m) { var g = GameObject.CreatePrimitive(PrimitiveType.Quad); Object.DestroyImmediate(g.GetComponent<Collider>()); g.name = n; g.transform.SetParent(root); g.GetComponent<Renderer>().sharedMaterial = m; return g; }
            var pond = Quad("pond", Make("pond", 0)); pond.transform.SetPositionAndRotation(V(W.PondX, W.PondNow, W.PondZ), Quaternion.Euler(90, 0, 0)); pond.transform.localScale = Vector3.one * (float)(W.PondR * 2 + 5); var cliff = W.Models.First(m => m.Kind == "cliff"); var fm = Make("fall", 1);
            var f = Quad("waterfall", fm); f.transform.position = V(cliff.X + .4, W.PondNow + 2.4, cliff.Z + 2.1); f.transform.localScale = new Vector3(2.2f, 5.2f, 1); var isle = Quad("island waterfall", fm); isle.transform.position = V(W.HereX + 4, W.HereY - 9, W.HereZ + 6); isle.transform.localScale = new Vector3(2, 18, 1);
        }
        /// <summary>Травинки одним мешем на клітинку 8×8 м: відсікаються камерою разом.</summary>
        static void Grass(Material mat)
        {
            var r = new System.Random(4); float F() => (float)r.NextDouble(); Color low = Hex("#6f8a34"), high = Hex("#c3d069"); int cell = 0;
            for (int cx = -5; cx < 5; cx++) for (int cz = -5; cz < 5; cz++)
            {
                var v = new List<Vector3>(); var n = new List<Vector3>(); var c = new List<Color>(); var uv = new List<Vector2>(); var id = new List<int>();
                for (int k = 0; k < 900; k++) { double x = (cx + F()) * 8, z = (cz + F()) * 8; if (double.IsInfinity(W.Terrain(x, z)) || W.PathD(x, z) < 1 || W.PondD(x, z) < 1.2 || M.Hypot(x - W.HouseX, z - W.HouseZ) < 3) continue; var p = V(x, W.TerrainRaw(x, z), z); float a = F() * 6.28f, h = .16f + F() * .24f; var s = new Vector3(Mathf.Cos(a), 0, Mathf.Sin(a)) * .022f; int b = v.Count; v.Add(p - s); v.Add(p + s); v.Add(p + Vector3.up * h + new Vector3(F() - .5f, 0, F() - .5f) * .14f); for (int q = 0; q < 3; q++) n.Add(Vector3.up); var t = Color.Lerp(low, high, F() * .7f); c.Add(t * .8f); c.Add(t * .8f); c.Add(Color.Lerp(t, high, .6f)); uv.Add(new Vector2(.5f, 0.12f)); uv.Add(new Vector2(.5f, .12f)); uv.Add(new Vector2(.5f, 1)); id.Add(b); id.Add(b + 1); id.Add(b + 2); }
                if (v.Count == 0) continue; var m = new Mesh { name = "grass" }; m.SetVertices(v); m.SetNormals(n); m.SetColors(c); m.SetUVs(0, uv); m.SetTriangles(id, 0); m.RecalculateBounds(); var g = Mesh("grass" + cell++, m, mat); g.GetComponent<MeshRenderer>().shadowCastingMode = ShadowCastingMode.Off;
            }
        }
        static GameObject Put(string file, string node, Item i, Material mat)
        {
            var src = AssetDatabase.LoadAssetAtPath<GameObject>($"Assets/Lumi/Models/{file}.glb"); if (!src) throw new FileNotFoundException($"{file}.glb не імпортовано: перевір пакет glTFast"); var t = src.GetComponentsInChildren<Transform>(true).FirstOrDefault(x => x.name == node) ?? src.transform; var f = t.GetComponentInChildren<MeshFilter>(true);
            var g = new GameObject(node, typeof(MeshFilter), typeof(MeshRenderer)); g.transform.SetParent(root); g.transform.SetPositionAndRotation(V(i.X, i.Y, i.Z), Yaw(i.A)); g.transform.localScale = Vector3.one * (float)i.S; g.GetComponent<MeshFilter>().sharedMesh = f.sharedMesh; g.GetComponent<MeshRenderer>().sharedMaterial = mat; g.isStatic = true; return g;
        }
        static Mesh Ball(string name, int cards, float radius, float size)
        {
            var r = new System.Random(cards); float F() => (float)r.NextDouble() * 2 - 1; var v = new List<Vector3>(); var n = new List<Vector3>(); var c = new List<Color>(); var uv = new List<Vector2>(); var id = new List<int>();
            for (int k = 0; k < cards; k++) { var d = new Vector3(F(), F(), F()); if (d.sqrMagnitude > 1 || d.sqrMagnitude < .05f) { k--; continue; } var o = d.normalized; var p = o * radius * (.65f + .35f * Mathf.Abs(F())); var x = Vector3.Cross(o, new Vector3(F(), F(), F())).normalized * size; var y = Vector3.Cross(x, o).normalized * size + o * size * .35f; int b = v.Count; float shade = .72f + .28f * (o.y * .5f + .5f); foreach (var (a, e) in new[] { (-1, -1), (1, -1), (1, 1), (-1, 1) }) { v.Add(p + (x * a + y * e) * .5f); n.Add(o); c.Add(Color.white * shade); uv.Add(new Vector2(a * .5f + .5f, e * .5f + .5f)); } id.AddRange(new[] { b, b + 1, b + 2, b, b + 2, b + 3 }); }
            var m = new Mesh { name = name }; m.SetVertices(v); m.SetNormals(n); m.SetColors(c); m.SetUVs(0, uv); m.SetTriangles(id, 0); m.RecalculateBounds(); AssetDatabase.CreateAsset(m, $"{Gen}/{name}.asset"); return m;
        }
        static Mesh puff; static readonly Dictionary<string, (string hex, float[][] at)> Crowns = new Dictionary<string, (string, float[][])>
        { // згустки крони: web/js/proto-trees.js (кінці гілок і extra)
            ["oak"] = ("#8fae3f", new[] { new[] { 2.8f, 3.1f, .4f, 1.7f }, new[] { -2.5f, 3.6f, .4f, 1.6f }, new[] { .1f, 3.9f, 2.3f, 1.5f }, new[] { -.3f, 3.8f, -2.4f, 1.55f }, new[] { -1.3f, 4.6f, 1.4f, 1.3f }, new[] { 1, 4.6f, -1.1f, 1.3f }, new[] { -.2f, 4.9f, 0, 1.45f }, new[] { 1, 4.4f, .7f, 1.2f }, new[] { -1.3f, 4.5f, -.6f, 1.2f } }),
            ["sakura"] = ("#f3b4cf", new[] { new[] { 1.4f, 2.9f, .3f, 1.1f }, new[] { -1.3f, 2.9f, 1.1f, 1.1f }, new[] { -.4f, 3.2f, -1.4f, 1.05f }, new[] { .4f, 3.7f, 1.1f, 1 }, new[] { -1, 3.9f, -.3f, 1 }, new[] { .8f, 3.7f, -.9f, 1 }, new[] { 0, 4.05f, 0, .95f }, new[] { .6f, 3.6f, .5f, .9f } }),
            ["gold"] = ("#f0b63c", new[] { new[] { 1, 2.4f, .4f, .8f }, new[] { -.8f, 2.4f, .5f, .8f }, new[] { 0, 2.8f, -.9f, .78f }, new[] { .1f, 3, .75f, .72f }, new[] { 0, 3.35f, 0, .75f } }),
            ["wisteria"] = ("#b79cf0", new[] { new[] { 1.4f, 2.5f, .15f, 1 }, new[] { -1.5f, 2.7f, .7f, 1.05f }, new[] { -.3f, 2.9f, -1.3f, .95f }, new[] { .5f, 3.1f, 1.3f, .93f }, new[] { .2f, 3.6f, 0, .9f }, new[] { -.6f, 3.35f, .3f, .75f } }),
        };
        static void Crown(Item t, GameObject trunk, Material leaf) { if (!puff) puff = Ball("puff", 150, 1, .42f); var (hex, at) = Crowns[t.Kind]; foreach (var q in at) { var g = Leafy("crown", puff, leaf, trunk.transform.TransformPoint(new Vector3(-q[0], q[1], q[2])), q[3] * (float)t.S); g.transform.rotation = Quaternion.Euler(0, q[0] * 90, 0); Tint(g, hex); } }
        static ParticleSystem Dots(string n, string hex, float size, float life) { var g = new GameObject(n, typeof(ParticleSystem)); g.transform.SetParent(root); var p = g.GetComponent<ParticleSystem>(); var m = p.main; m.startSize = size; m.startLifetime = life; ColorUtility.TryParseHtmlString(hex, out var c); m.startColor = c; m.maxParticles = 220; m.simulationSpace = ParticleSystemSimulationSpace.World; var r = g.GetComponent<ParticleSystemRenderer>(); var mat = AssetDatabase.LoadAssetAtPath<Material>($"{Gen}/dots.mat"); if (!mat) { mat = new Material(Shader.Find("Universal Render Pipeline/Particles/Unlit")); mat.SetFloat("_Surface", 1); mat.SetOverrideTag("RenderType", "Transparent"); mat.SetInt("_SrcBlend", (int)BlendMode.SrcAlpha); mat.SetInt("_DstBlend", (int)BlendMode.One); mat.SetInt("_ZWrite", 0); mat.renderQueue = 3000; mat.mainTexture = AssetDatabase.GetBuiltinExtraResource<Texture2D>("Default-Particle.psd"); AssetDatabase.CreateAsset(mat, $"{Gen}/dots.mat"); } r.sharedMaterial = mat; return p; }
        static void Updraft(Draft u) { var p = Dots("updraft", "#ffc3da", .28f, 5); p.transform.position = V(u.X, u.Y0, u.Z); p.transform.rotation = Quaternion.Euler(-90, 0, 0); var m = p.main; m.startSpeed = (float)(u.Top - u.Y0) / 5; var e = p.emission; e.rateOverTime = 30; var s = p.shape; s.shapeType = ParticleSystemShapeType.Cone; s.angle = 1; s.radius = (float)u.R * .8f; }

        static void Hero(Material solid, Material cape, Light[] lamps)
        {
            var sys = new GameObject("Game"); var input = sys.AddComponent<LumiInput>(); var sound = sys.AddComponent<LumiSound>(); var game = sys.AddComponent<LumiGame>(); var light = sys.AddComponent<LumiLight>(); var bench = sys.AddComponent<LumiBench>();
            var h = new GameObject("Lumi"); var rig = h.AddComponent<HeroRig>(); var src = AssetDatabase.LoadAssetAtPath<GameObject>("Assets/Lumi/Models/hero.glb"); var body = Object.Instantiate(src, h.transform); body.name = "hero"; foreach (var r in body.GetComponentsInChildren<Renderer>()) r.sharedMaterials = r.sharedMaterials.Select(_ => solid).ToArray(); rig.Model = body.transform; rig.CapeMat = cape; Eyes(body.transform);
            var c = new GameObject("Camera", typeof(Camera), typeof(AudioListener)); c.tag = "MainCamera"; var cam = c.GetComponent<Camera>(); cam.nearClipPlane = .12f; cam.farClipPlane = 400; cam.fieldOfView = 50; var extra = cam.GetUniversalAdditionalCameraData(); extra.renderPostProcessing = true; extra.requiresDepthTexture = true;
            var vol = new GameObject("Post").AddComponent<Volume>(); var prof = ScriptableObject.CreateInstance<VolumeProfile>(); AssetDatabase.CreateAsset(prof, Gen + "/Post.asset"); var bloom = prof.Add<Bloom>(true); bloom.threshold.value = 1; bloom.intensity.value = .55f; var tone = prof.Add<Tonemapping>(true); tone.mode.value = TonemappingMode.Neutral; AssetDatabase.AddObjectToAsset(bloom, prof); AssetDatabase.AddObjectToAsset(tone, prof); vol.sharedProfile = prof;
            var sun = new GameObject("Sun").AddComponent<Light>(); sun.type = LightType.Directional; sun.shadows = LightShadows.Soft; RenderSettings.sun = sun; var sky = new Material(Shader.Find("Lumi/Sky")); AssetDatabase.CreateAsset(sky, Gen + "/Sky.mat"); RenderSettings.skybox = sky; light.Sun = sun; light.Sky = sky; light.Lanterns = lamps;
            var dust = Dots("dust", "#fff0c8", .14f, .7f); var em = dust.emission; em.enabled = false; var dm = dust.main; dm.startSpeed = 2; dm.gravityModifier = .4f; game.Cam = cam; game.Hero = rig; game.Input = input; game.Sound = sound; game.Dust = dust; bench.Game = game; bench.Light = light; bench.ReportUrl = System.Environment.GetEnvironmentVariable("LUMI_REPORT_URL") ?? "";
        }
        static void Eyes(Transform body) { var head = body.GetComponentsInChildren<Transform>().First(x => x.name == "head"); var m = Mat("eye", 0, .1f, false, false, "#2a1838"); foreach (int s in new[] { -1, 1 }) { var g = GameObject.CreatePrimitive(PrimitiveType.Sphere); Object.DestroyImmediate(g.GetComponent<Collider>()); g.name = "eye"; g.transform.SetParent(head, false); g.transform.localPosition = new Vector3(s * .145f, .25f, .262f); g.transform.localScale = new Vector3(.12f, .16f, .07f); g.GetComponent<Renderer>().sharedMaterial = m; } }
    }
}
