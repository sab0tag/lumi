using System;
using System.Globalization;
namespace Lumi.Core
{
    /// <summary>Порівнює C#-рух із записаним рухом браузерної версії. Той самий код викликають тест Unity й tools/parity.</summary>
    public static class Parity
    {
        public static (double worst, string report) Check(string world, string trace)
        {
            var W = SliceWorld.Parse(world); Player p = null; double worst = 0, w = 0; string name = null; var r = new System.Text.StringBuilder(); int n = 0;
            void Done() { if (name != null) r.AppendLine($"{name}: кроків {n}, найбільша розбіжність {w.ToString("0.0e+00", CultureInfo.InvariantCulture)}"); worst = Math.Max(worst, w); }
            foreach (var line in trace.Split('\n'))
            {
                if (line.Length == 0) continue; if (line[0] == '#') { Done(); name = line.Substring(2).Trim(); w = 0; n = 0; p = new Player(W) { Beats = 2, MaxBeats = 2 }; continue; }
                var t = line.Trim().Split(' '); double N(int i) => double.Parse(t[i], NumberStyles.Float, CultureInfo.InvariantCulture); var b = t[2];
                p.Tick(new Command { X = N(0), Z = N(1), Jump = b[0] == '1', Hold = b[1] == '1', Sprint = b[2] == '1', Dive = b[3] == '1' }); n++; if (t.Length < 12) continue;
                double[] a = { p.X, p.Y, p.Z, p.Vx, p.Vy, p.Vz }; for (int i = 0; i < 6; i++) w = Math.Max(w, Math.Abs(a[i] - N(3 + i))); w = Math.Max(w, Math.Abs(M.Wrap(p.Yaw - N(9))));
                string f = (p.Grounded ? "1" : "0") + (p.Gliding ? "1" : "0") + (p.Diving ? "1" : "0") + (p.Swimming ? "1" : "0"); if (f != t[10] || p.Beats != (int)N(11)) w = Math.Max(w, 1000);
            }
            Done(); return (worst, r.ToString());
        }
    }
}
