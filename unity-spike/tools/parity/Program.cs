using System; using System.IO; using System.Diagnostics; using Lumi.Core;
// dotnet run --project unity-spike/tools/parity -- unity-spike/Assets/Lumi
var root = args[0]; var w = File.ReadAllText(root + "/Resources/slice.txt"); var (worst, rep) = Parity.Check(w, File.ReadAllText(root + "/Tests/trace.txt")); Console.Write(rep);
var p = new Player(SliceWorld.Parse(w)) { Beats = 2, MaxBeats = 2 }; for (int i = 0; i < 20000; i++) p.Tick(new Command { X = Math.Cos(i * .01), Z = Math.Sin(i * .01), Hold = i % 90 < 50, Jump = i % 90 == 0 });
var t = Stopwatch.StartNew(); for (int i = 0; i < 60000; i++) p.Tick(new Command { X = Math.Cos(i * .01), Z = Math.Sin(i * .01), Hold = i % 90 < 50, Jump = i % 90 == 0 }); Console.WriteLine($"крок руху {t.Elapsed.TotalMilliseconds / 60000 * 1000:0.0} мкс");
Console.WriteLine(worst < 1e-3 ? "ЗБІГ" : "РОЗБІЖНІСТЬ"); return worst < 1e-3 ? 0 : 1;
