using System;
using System.Collections.Generic;
using System.Globalization;
namespace Lumi.Core
{
    public struct Solid { public double X, Z, R, Y0, Top; }
    public struct Draft { public double X, Z, R, Top, Y0; }
    /// <summary>Річ у сцені: вид, місце, масштаб, поворот навколо Y у системі браузерної версії (права).</summary>
    public struct Item { public string Kind; public double X, Y, Z, S, A; }
    public sealed class Heights { public double X0, Z0, Step; public int Nx, Nz; public double[] H; }

    /// <summary>Контрольна ділянка: порт web/js/slice-world.js. Розстановку читає з slice.txt, який пише tools/export.mjs.</summary>
    public sealed class SliceWorld
    {
        public double PondX, PondZ, PondR, PondNow, HouseX, HouseY, HouseZ, HouseS, HouseA, SpawnX, SpawnZ, HereX, HereY, HereZ;
        public readonly List<double[]> Path = new List<double[]>(), Path2 = new List<double[]>();
        public readonly List<Item> Models = new List<Item>(), Trees = new List<Item>(), Bushes = new List<Item>(), Lanterns = new List<Item>();
        public readonly List<Solid> Solids = new List<Solid>();
        public readonly List<Draft> Drafts = new List<Draft>();
        readonly Dictionary<string, Heights> heights = new Dictionary<string, Heights>();
        readonly List<(Item m, Heights g, double c, double w, double r)> tops = new List<(Item, Heights, double, double, double)>();

        public static SliceWorld Parse(string text)
        {
            var W = new SliceWorld();
            foreach (var line in text.Split('\n'))
            {
                var t = line.Split(new[] { ' ', '\r' }, StringSplitOptions.RemoveEmptyEntries); if (t.Length == 0) continue;
                double N(int i) => double.Parse(t[i], NumberStyles.Float, CultureInfo.InvariantCulture);
                Item It(int i) => new Item { Kind = t[i], X = N(i + 1), Y = N(i + 2), Z = N(i + 3), S = N(i + 4), A = N(i + 5) };
                switch (t[0])
                {
                    case "pond": W.PondX = N(1); W.PondZ = N(2); W.PondR = N(3); W.PondNow = N(4); break;
                    case "house": W.HouseX = N(1); W.HouseY = N(2); W.HouseZ = N(3); W.HouseS = N(4); W.HouseA = N(5); break;
                    case "spawn": W.SpawnX = N(1); W.SpawnZ = N(2); break;
                    case "here": W.HereX = N(1); W.HereY = N(2); W.HereZ = N(3); break;
                    case "path": W.Path.Add(new[] { N(1), N(2) }); break;
                    case "path2": W.Path2.Add(new[] { N(1), N(2) }); break;
                    case "model": W.Models.Add(It(1)); break;
                    case "tree": W.Trees.Add(It(1)); break;
                    case "bush": W.Bushes.Add(It(1)); break;
                    case "lantern": W.Lanterns.Add(It(1)); break;
                    case "solid": W.Solids.Add(new Solid { X = N(1), Z = N(2), R = N(3), Y0 = N(4), Top = N(5) }); break;
                    case "draft": W.Drafts.Add(new Draft { X = N(1), Z = N(2), R = N(3), Top = N(4), Y0 = N(5) }); break;
                    case "heights":
                        var g = new Heights { X0 = N(2), Z0 = N(3), Step = N(4), Nx = (int)N(5), Nz = (int)N(6), H = new double[t.Length - 7] };
                        for (int i = 7; i < t.Length; i++) g.H[i - 7] = t[i] == "_" ? double.NaN : N(i);
                        W.heights[t[1]] = g; break;
                }
            }
            foreach (var m in W.Models)
            {
                var g = W.heights[m.Kind]; double far = Math.Max(Math.Max(Math.Abs(g.X0), Math.Abs(g.Z0)), Math.Max(Math.Abs(g.X0 + g.Nx * g.Step), Math.Abs(g.Z0 + g.Nz * g.Step)));
                W.tops.Add((m, g, Math.Cos(m.A), Math.Sin(m.A), m.S * far * 1.42));
            }
            return W;
        }
        static double Seg(List<double[]> P, double x, double z)
        {
            double b = 99;
            for (int i = 1; i < P.Count; i++) { double ax = P[i - 1][0], az = P[i - 1][1], dx = P[i][0] - ax, dz = P[i][1] - az, t = M.Clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); b = Math.Min(b, M.Hypot(x - ax - dx * t, z - az - dz * t)); }
            return b;
        }
        public double PathD(double x, double z) => Math.Min(Seg(Path, x, z), Seg(Path2, x, z));
        public static double Edge(double a) => 33 + 3 * Math.Sin(a * 3 + 1) + 1.6 * Math.Sin(a * 7);
        public double PondD(double x, double z) => M.Hypot(x - PondX, z - PondZ) + (M.Noise(x * 0.35 + 40, z * 0.35 + 9) - 0.5) * 2.4 - PondR;
        public double TerrainRaw(double x, double z)
        {
            double h = (M.Fbm(x * 0.07 + 11, z * 0.07 + 5) - 0.42) * 3.2;
            h = M.Lerp(h, 0.15 + (M.Noise(x * 0.2, z * 0.2) - 0.5) * 0.3, M.Smooth(3.4, 0.8, PathD(x, z)));
            h = M.Lerp(h, 0.45, M.Smooth(5, 2.6, M.Hypot(x - HouseX, z - HouseZ)));
            h += 1.5 * Math.Exp(-((x + 9.5) * (x + 9.5) + (z - 6.5) * (z - 6.5)) / 14) + 1.6 * M.Smooth(-12, -20, z) * M.Smooth(2, -6, x);
            double p = PondD(x, z); h = M.Lerp(h, 0.05, M.Smooth(4.5, 1.2, p)); h = M.Lerp(h, -2.0, M.Smooth(1.3, -4.4, p));
            return h - 2.5 * M.Smooth(4, 0, Edge(Math.Atan2(z, x)) - M.Hypot(x, z));
        }
        public double Terrain(double x, double z) => M.Hypot(x, z) > Edge(Math.Atan2(z, x)) - 0.4 ? double.NegativeInfinity : TerrainRaw(x, z);
        static double TopOf(in (Item m, Heights g, double c, double w, double r) q, double x, double z)
        {
            double dx = x - q.m.X, dz = z - q.m.Z; if (Math.Abs(dx) > q.r || Math.Abs(dz) > q.r) return double.NegativeInfinity;
            var g = q.g; double u = ((dx * q.c - dz * q.w) / q.m.S - g.X0) / g.Step, v = ((dx * q.w + dz * q.c) / q.m.S - g.Z0) / g.Step; int i = (int)Math.Floor(u), j = (int)Math.Floor(v);
            if (i < 0 || j < 0 || i >= g.Nx - 1 || j >= g.Nz - 1) return double.NegativeInfinity;
            double h = 0, k = 0, fu = u - i, fv = v - j;
            for (int b = 0; b < 2; b++) for (int a = 0; a < 2; a++) { double y = g.H[(j + b) * g.Nx + i + a], t = (a == 1 ? fu : 1 - fu) * (b == 1 ? fv : 1 - fv); if (!double.IsNaN(y)) { h += y * t; k += t; } }
            return k < 0.5 ? double.NegativeInfinity : q.m.Y + h / k / 100 * q.m.S;
        }
        /// <summary>Найвища поверхня, на яку можна стати з висоти y.</summary>
        public (double h, Surf kind) GroundAt(double x, double z, double y = 999)
        {
            double h = Terrain(x, z); var kind = Surf.Grass;
            foreach (var q in tops) { double t = TopOf(q, x, z); if (t <= y + 0.6 && t > h) { h = t; kind = q.m.Kind == "island" ? Surf.Grass : q.m.Kind == "cliff" ? Surf.Moss : Surf.Rock; } }
            return (h, kind);
        }
        /// <summary>Те саме, але з поверхнею води.</summary>
        public (double h, Surf kind) Surface(double x, double z, double y)
        {
            var g = GroundAt(x, z, y); double f = PondNow - 0.62;
            return M.Hypot(x - PondX, z - PondZ) < PondR + 4 && y < 3 && f > g.h ? (f, Surf.Water) : g;
        }
        public Surf SurfaceAt(double x, double z, double y, Surf kind)
        {
            if (kind == Surf.Moss) return Surf.Grass; if (kind != Surf.Grass) return kind; if (y > Terrain(x, z) + 0.5) return Surf.Grass;
            if (PondD(x, z) < 1) return Surf.Sand; return PathD(x, z) < 1 ? Surf.Path : Surf.Grass;
        }
    }
}
