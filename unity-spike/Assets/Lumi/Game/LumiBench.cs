using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using Lumi.Core;
using UnityEngine;
using UnityEngine.Networking;
using UnityEngine.Profiling;
using UnityEngine.Rendering.Universal;
namespace Lumi.Game
{
    /// <summary>Замір на пристрої. Поля ті самі, що у web/js/report.js, тож tools/device-check.py приймає обидва звіти й цифри порівнянні.
    /// Запуск: адреса з ?bench (Web), LUMI_BENCH під час збірки (iOS, Android) або клавіша B.</summary>
    public sealed class LumiBench : MonoBehaviour
    {
        [Serializable] public class Row { public string q, scene; public float p50, p95, p99, avg, over33; public int n; public long tris; }
        [Serializable] public class Report { public string engine, kind = "unity", ua, gpu, date; public int[] screen; public float hz, dpr, scale, loadSec; public bool hidden; public long memReservedMB, memGfxMB, memSystemMB, memMonoMB; public Row[] rows; }
        public LumiGame Game; public LumiLight Light; public string ReportUrl = ""; bool busy, hidden; string text; const float Sec = 8;
        IEnumerator Start()
        {
            Application.targetFrameRate = Application.isMobilePlatform ? 60 : -1; bool auto = Application.absoluteURL.Contains("bench") || Environment.GetCommandLineArgs().Contains("-bench");
#if LUMI_BENCH
            auto = true;
#endif
            yield return new WaitForSeconds(2); if (auto) yield return Run();
        }
        void Update() { var k = UnityEngine.InputSystem.Keyboard.current; if (k != null && k.bKey.wasPressedThisFrame && !busy) StartCoroutine(Run()); }
        void OnApplicationPause(bool p) => hidden |= p;
        IEnumerator Run()
        {
            busy = true; hidden = false; float load = Time.realtimeSinceStartup; var rows = new List<Row>(); QualitySettings.vSyncCount = 0; if (!Application.isMobilePlatform && Application.platform != RuntimePlatform.WebGLPlayer) Application.targetFrameRate = 1000;
            foreach (var (name, night, drive) in new (string, float, Func<Player, float, Command>)[] { ("біг", 0, RunRoute()), ("політ", 0, FlyRoute()), ("ніч, біг", 1, RunRoute()) })
            {
                Game.ResetPlayer(); Light.Goal = Light.Night = night; Game.Drive = drive; yield return new WaitForSeconds(1.5f); var a = new List<float>(); float end = Time.realtimeSinceStartup + Sec; while (Time.realtimeSinceStartup < end) { yield return null; a.Add(Time.unscaledDeltaTime * 1000); }
                a.Sort(); float Q(float q) => a[Mathf.Min(a.Count - 1, (int)(a.Count * q))]; rows.Add(new Row { q = QualitySettings.names[QualitySettings.GetQualityLevel()], scene = name, p50 = Q(.5f), p95 = Q(.95f), p99 = Q(.99f), avg = a.Average(), over33 = 100f * a.Count(x => x > 35) / a.Count, n = a.Count });
            }
            Game.Drive = null; Light.Goal = 0; const long MB = 1 << 20;
            var r = new Report { engine = "Unity " + Application.unityVersion, ua = SystemInfo.deviceModel + " " + SystemInfo.operatingSystem, gpu = SystemInfo.graphicsDeviceName + " " + SystemInfo.graphicsDeviceType, date = DateTime.UtcNow.ToString("o"), screen = new[] { Screen.width, Screen.height }, hz = (float)Screen.currentResolution.refreshRateRatio.value, dpr = Screen.dpi / 163f, scale = UniversalRenderPipeline.asset ? UniversalRenderPipeline.asset.renderScale : 1, loadSec = load, hidden = hidden, memReservedMB = Profiler.GetTotalReservedMemoryLong() / MB, memGfxMB = Profiler.GetAllocatedMemoryForGraphicsDriver() / MB, memSystemMB = SystemInfo.systemMemorySize, memMonoMB = Profiler.GetMonoUsedSizeLong() / MB, rows = rows.ToArray() };
            string json = JsonUtility.ToJson(r, true); Debug.Log("LUMI_REPORT " + json); System.IO.File.WriteAllText(System.IO.Path.Combine(Application.persistentDataPath, "lumi-bench.json"), json); text = string.Join("\n", rows.Select(x => $"{x.scene}: медіана {x.p50:0.0}  P95 {x.p95:0.0} мс")) + $"\nпам'ять {r.memReservedMB} МБ + графіка {r.memGfxMB} МБ";
            string url = Application.platform == RuntimePlatform.WebGLPlayer ? new Uri(new Uri(Application.absoluteURL), "/report").ToString() : ReportUrl; if (url != "") { using var w = new UnityWebRequest(url, "POST") { uploadHandler = new UploadHandlerRaw(System.Text.Encoding.UTF8.GetBytes(json)) }; w.SetRequestHeader("Content-Type", "application/json"); yield return w.SendWebRequest(); text += w.result == UnityWebRequest.Result.Success ? "\nзвіт надіслано" : "\nзвіт не надіслано: " + w.error; }
            busy = false;
        }
        void OnGUI() { if (text == null) return; GUI.skin.label.fontSize = Mathf.Max(18, Screen.height / 28); GUI.Label(new Rect(20, 20, Screen.width - 40, Screen.height / 2f), text); }
        static Command To(Player p, double x, double z) { double d = Math.Max(1e-6, M.Hypot(x - p.X, z - p.Z)); return new Command { X = (x - p.X) / d, Z = (z - p.Z) / d }; }
        /// <summary>Той самий маршрут, що ROUTES.run у web/js/slice-play.js.</summary>
        public static Func<Player, float, Command> RunRoute() { double[,] L = { { .6, 8 }, { -1.4, 2 }, { -3.4, 3.2 }, { -6.2, 3.4 }, { -3, -1 }, { 2.2, .6 }, { 4.4, -7.5 }, { 9.5, -6.5 }, { 11, 2 }, { 3.4, 1.4 } }; int i = 0; return (p, t) => { if (M.Hypot(L[i, 0] - p.X, L[i, 1] - p.Z) < 1.1) i = (i + 1) % 10; var c = To(p, L[i, 0], L[i, 1]); c.Sprint = true; return c; }; }
        /// <summary>Коло над озером і луками: ROUTES.loop.</summary>
        public static Func<Player, float, Command> FlyRoute() { int n = 0; return (p, t) => { double a = t * .42; var c = To(p, Math.Cos(a) * 15, Math.Sin(a) * 15 - 3); c.Hold = true; c.Jump = p.Above < 4 && n++ % 30 == 0; return c; }; }
    }
}
