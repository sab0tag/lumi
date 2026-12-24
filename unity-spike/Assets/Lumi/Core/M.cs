using System;
namespace Lumi.Core
{
    /// <summary>Та сама математика, що у web/js/world.js. double, щоб рух збігався з браузерним.</summary>
    public static class M
    {
        public static double Clamp(double v, double a = 0, double b = 1) => Math.Min(b, Math.Max(a, v));
        public static double Lerp(double a, double b, double t) => a + (b - a) * t;
        public static double Smooth(double a, double b, double v) { double t = Clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }
        public static double Damp(double a, double b, double k, double dt) => Lerp(a, b, 1 - Math.Exp(-k * dt));
        public static double Wrap(double a) => Math.Atan2(Math.Sin(a), Math.Cos(a));
        public static double Hypot(double x, double z) => Math.Sqrt(x * x + z * z);
        static double Hash(double x, double y) { double s = Math.Sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.Floor(s); }
        public static double Noise(double x, double y)
        {
            double i = Math.Floor(x), j = Math.Floor(y), u = Smooth(0, 1, x - i), v = Smooth(0, 1, y - j);
            return Lerp(Lerp(Hash(i, j), Hash(i + 1, j), u), Lerp(Hash(i, j + 1), Hash(i + 1, j + 1), u), v);
        }
        public static double Fbm(double x, double y) => Noise(x, y) * 0.55 + Noise(x * 2.1 + 5, y * 2.1) * 0.3 + Noise(x * 4.3, y * 4.3 + 9) * 0.15;
    }

    /// <summary>Числа з web/js/config.js. Єдине місце для налаштування руху.</summary>
    public static class Cfg
    {
        public const double Run = 7.2, Sprint = 10.5, Turn = 9.5, Accel = 24, Brake = 30, Response = 7.5, AirAccel = 13, Gravity = 23, Jump = 9.4, MaxFall = 26, Coyote = 0.14, Buffer = 0.14, Prep = 0.07,
            LandFrom = 7.5, LandMax = 0.24, LandSlow = 0.4, Flap = 9.2, FlapForward = 3.5, RechargeDelay = 0.25, Updraft = 12, Bounce = 17, StepUp = 0.6, MaxSlope = 1.7, Uphill = 0.42, Downhill = 0.22, VoidY = -30;
        public const double Sink = 2.1, Trim = 12.5, Slow = 7.5, MaxAir = 21, Dive = 11.5, Low = 0.72, High = 1.12, Ground = 2.6, Bank = 0.92, Roll = 4.5, Steer = 1.5, Keep = 0.78, Decel = 7;
        public static (double speed, double grip) Surface(Surf s) => s switch { Surf.Path => (1.07, 1.12), Surf.Sand => (0.84, 0.7), Surf.Rock => (0.96, 1.05), Surf.Water => (0.62, 0.34), _ => (1, 1) };
    }
    public enum Surf { Grass, Path, Sand, Rock, Water, Cap, Moss }
}
