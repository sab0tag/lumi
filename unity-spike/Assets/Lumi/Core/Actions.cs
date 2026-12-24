using System.Collections.Generic;
namespace Lumi.Core
{
    public enum Act { Jump, Sprint, Dive }
    /// <summary>Шар дій: порт класу Actions з web/js/input.js. Джерело — рядок: key:Space, touch:5, pad:0.</summary>
    public sealed class Actions
    {
        readonly HashSet<string>[] on = { new HashSet<string>(), new HashSet<string>(), new HashSet<string>() };
        readonly Dictionary<string, (double x, double y)> axes = new Dictionary<string, (double, double)>(); bool edge;
        public void Press(Act a, string src) { if (on[(int)a].Add(src) && a == Act.Jump) edge = true; }
        public void Release(Act a, string src) => on[(int)a].Remove(src);
        public void Axis(string src, double x, double y) { if (x != 0 || y != 0) axes[src] = (x, y); else axes.Remove(src); }
        public bool Held(Act a) => on[(int)a].Count > 0;
        /// <summary>Меню, згортання, втрата фокуса: нічого не лишається затиснутим.</summary>
        public void Clear() { foreach (var s in on) s.Clear(); axes.Clear(); edge = false; }
        /// <summary>Стан на один крок; натиск видається рівно раз. x — праворуч, y — назад, як у браузері.</summary>
        public (double x, double y, bool jump) Read() { double x = 0, y = 0; foreach (var v in axes.Values) { x += v.x; y += v.y; } bool j = edge; edge = false; return (x, y, j); }
    }
}
