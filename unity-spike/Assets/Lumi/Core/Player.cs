using System;
using System.Collections.Generic;
namespace Lumi.Core
{
    /// <summary>Наказ гравця на один крок: напрямок у світі й дії. Звідки вони — клавіатура, дотик чи геймпад — контролер не знає.</summary>
    public struct Command { public double X, Z; public bool Jump, Hold, Sprint, Dive; }
    public enum Ev { Crouch, Jump, Flap, Bump, Bounce, Land, Splash, Caught }

    /// <summary>Рух і політ: порт web/js/player.js і flight.js без змін у числах. Крок 1/60 с.</summary>
    public sealed class Player
    {
        public const double Step = 1.0 / 60;
        public double X, Y, Z, Vx, Vy, Vz, Yaw = Math.PI, Bank, Roll, Air, Coyote, Buffer, AirT, GroundT, FlapT = 9, LandT = 9, LandV, Recover, Prep, TiltX, TiltZ, Ax, Az, Above, SafeX, SafeY, SafeZ;
        public bool Grounded = true, Gliding, WasGliding, Diving, Swimming, Sliding, InDraft;
        public int Beats, MaxBeats; public Surf Surf = Surf.Grass;
        public readonly List<Ev> Events = new List<Ev>();
        readonly SliceWorld W;
        public Player(SliceWorld w) { W = w; X = w.SpawnX; Z = w.SpawnZ; Y = w.GroundAt(X, Z).h; SafeX = X; SafeY = Y; SafeZ = Z; }

        void Leap() { Vy = Cfg.Jump; Grounded = false; Coyote = 0; AirT = 0; Prep = 0; Events.Add(Ev.Jump); }
        public void Tick(in Command c, double dt = Step)
        {
            Events.Clear(); double mag = Math.Min(1, M.Hypot(c.X, c.Z)), ox0 = Vx, oz0 = Vz; bool has = mag > 0.08;
            Buffer = c.Jump ? Cfg.Buffer : Buffer - dt; Coyote = Grounded && !Sliding ? Cfg.Coyote : Coyote - dt; FlapT += dt; LandT += dt; Recover = Math.Max(0, Recover - dt);
            if (Prep > 0) { Prep -= dt; if (Prep <= 0) Leap(); }
            else if (Buffer > 0)
            {
                if (Coyote > 0) { Buffer = 0; if (Grounded) { Prep = Cfg.Prep; Events.Add(Ev.Crouch); } else Leap(); }
                else if (c.Jump && Beats > 0) { Beats--; Vy = Math.Max(Vy, 0) * 0.25 + Cfg.Flap; FlapT = 0; Buffer = 0; Air += Cfg.FlapForward; Vx += Math.Sin(Yaw) * Cfg.FlapForward; Vz += Math.Cos(Yaw) * Cfg.FlapForward; Events.Add(Ev.Flap); }
            }
            WasGliding = Gliding; Gliding = !Grounded && c.Hold && Vy < 1.5 && AirT > 0.18 || (WasGliding && !Grounded && c.Hold);
            double floor = W.Surface(X, Z, Y).h; Above = double.IsInfinity(floor) ? 40 : Y - floor;
            double want = has ? Math.Atan2(c.X, c.Z) : Yaw;
            if (Gliding) Glide(c, dt, has, want); else Run(c, dt, has, want, mag);
            Bank = M.Damp(Bank, -Roll, 14, dt);
            if (!Grounded && !Gliding) Vy -= Cfg.Gravity * dt * (Vy > 0 && c.Hold ? 0.78 : 1);
            Vy = Math.Max(Vy, -Cfg.MaxFall); InDraft = false;
            foreach (var u in W.Drafts)
            {
                if (M.Hypot(X - u.X, Z - u.Z) > u.R || Y > u.Top + 1 || Y < u.Y0 - 2) continue;
                InDraft = true; if (Grounded && !c.Hold) continue;
                Grounded = false; Prep = 0; AirT = Math.Max(AirT, 0.2); Vy = M.Damp(Vy, Cfg.Updraft * M.Clamp((u.Top - Y) / 5, 0.02, 1), 5, dt); Beats = MaxBeats;
            }
            double dx = Vx * dt, dz = Vz * dt;
            if (!TryMove(dx, dz)) { bool a = TryMove(dx, 0), b = TryMove(0, dz); if (!a) Vx *= 0.5; if (!b) Vz *= 0.5; }
            foreach (var s in W.Solids)
            {
                if (Y > s.Top || Y < s.Y0) continue; double ox = X - s.X, oz = Z - s.Z, d = M.Hypot(ox, oz), min = s.R + 0.42; if (d >= min) continue;
                double q = d == 0 ? 1 : d, nx = ox / q, nz = oz / q, into = Vx * nx + Vz * nz; X = s.X + nx * min; Z = s.Z + nz * min;
                if (into < 0) { Vx -= nx * into; Vz -= nz * into; if (Gliding) Air = Math.Max(5, Air + into * 0.5); if (into < -5) Events.Add(Ev.Bump); }
            }
            Y += Vy * dt; Land(dt);
            Ax = M.Damp(Ax, (Vx - ox0) / dt, 12, dt); Az = M.Damp(Az, (Vz - oz0) / dt, 12, dt);
            if (Y < Cfg.VoidY) { X = SafeX; Y = SafeY + 9; Z = SafeZ; Vx = 0; Vy = -1; Vz = 0; Grounded = Gliding = false; Prep = 0; AirT = 1; Beats = MaxBeats; Events.Add(Ev.Caught); }
        }
        void Run(in Command c, double dt, bool has, double want, double mag)
        {
            double sp = M.Hypot(Vx, Vz), dyaw = has ? M.Wrap(want - Yaw) * (1 - Math.Exp(-Cfg.Turn * (1 - 0.38 * M.Clamp(sp / Cfg.Sprint)) * (Grounded ? 1 : 0.55) * dt)) : 0;
            Yaw = M.Wrap(Yaw + dyaw); Roll = M.Damp(Roll, M.Clamp(dyaw / dt * sp * 0.011, -0.34, 0.34), 9, dt); Diving = false; if (Sliding) return;
            var s = Cfg.Surface(Grounded ? Surf : Surf.Grass); double grade = Grounded ? TiltX * Math.Sin(want) + TiltZ * Math.Cos(want) : 0;
            double hill = M.Clamp(1 - (grade > 0 ? grade * Cfg.Uphill : grade * Cfg.Downhill), 0.6, 1.18), tired = Recover > 0 ? Cfg.LandSlow : 1;
            double v = (c.Sprint ? Cfg.Sprint : Cfg.Run) * mag * s.speed * hill * tired, tx = has ? Math.Sin(want) * v : 0, tz = has ? Math.Cos(want) * v : 0;
            double dx = tx - Vx, dz = tz - Vz, d = M.Hypot(dx, dz); bool slow = tx * Vx + tz * Vz < sp * sp * 0.6;
            double lim = Grounded ? (slow ? Cfg.Brake : Cfg.Accel) * s.grip : has ? Cfg.AirAccel : 3, a = Math.Min(d * Cfg.Response, lim) * dt, k = d > 1e-5 ? Math.Min(1, a / d) : 0; Vx += dx * k; Vz += dz * k;
        }
        /// <summary>Енергетична модель польоту: піке розганяє, вирівнювання повертає частину висоти.</summary>
        void Glide(in Command c, double dt, bool has, double want)
        {
            if (!WasGliding) Air = M.Clamp(M.Hypot(Vx, Vz) + Math.Max(0, -Vy) * 0.22, 5, Cfg.MaxAir);
            double off = has ? M.Wrap(want - Yaw) : 0; Roll = M.Damp(Roll, M.Clamp(off * 1.15, -Cfg.Bank, Cfg.Bank), Cfg.Roll, dt);
            double turn = Cfg.Gravity * Math.Tan(Roll) / Math.Max(Air, 9) * Cfg.Steer * (InDraft ? 1.8 : 1); Yaw = M.Wrap(Yaw + (Math.Abs(off) < Math.Abs(turn * dt) && off * turn > 0 ? off : turn * dt));
            bool dive = c.Dive && !InDraft; double trim = InDraft ? 6.5 : has ? Cfg.Trim : Cfg.Slow, sink = Cfg.Sink * M.Lerp(Cfg.Low, Cfg.High, M.Smooth(1.5, 16, Above)) * (1 + 0.3 * Roll * Roll) * (has ? 1 : 1.05), vy = -sink; Diving = dive;
            if (dive) { vy = -Cfg.Dive; if (Vy < -sink) Air += Cfg.Gravity * (-Vy - sink) / Math.Max(Air, 6) * Cfg.Keep * dt; }
            else if (Air > trim + 0.3 && has) { double d = Math.Min(Cfg.Decel, (Air - trim) * 3); vy = -sink * 0.4 + Air * d / Cfg.Gravity * Cfg.Keep; Air -= d * dt; }
            else Air = M.Damp(Air, trim, InDraft ? 3 : 1.6, dt);
            if (Above < Cfg.Ground && !dive) vy *= M.Lerp(0.55, 1, M.Clamp(Above / Cfg.Ground));
            Air = Math.Min(Air, Cfg.MaxAir); Vx = M.Damp(Vx, Math.Sin(Yaw) * Air, 6, dt); Vz = M.Damp(Vz, Math.Cos(Yaw) * Air, 6, dt);
            if (dive) Vy = M.Damp(Vy, vy, 2.4, dt); else if (Vy > vy + 0.5 && vy <= 0) Vy = Math.Max(vy, Vy - Cfg.Gravity * 0.8 * dt); else Vy = M.Damp(Vy, vy, 8, dt);
        }
        bool TryMove(double dx, double dz)
        {
            double nx = X + dx, nz = Z + dz, rise = W.Surface(nx, nz, Y).h - Y, run = M.Hypot(dx, dz);
            if (rise > 0.03 && rise > run * Cfg.MaxSlope && rise > (Grounded ? 0.03 : -1)) return false; X = nx; Z = nz; return true;
        }
        void Land(double dt)
        {
            var g = W.Surface(X, Z, Y + (Grounded ? 0.3 : 0.05) + Math.Max(0, -Vy * dt));
            if (Grounded) { if (g.h < Y - Cfg.StepUp) { Grounded = false; AirT = 0; Vy = 0; } else { Y = g.h; Vy = 0; } }
            else if (Vy <= 0 && Y <= g.h)
            {
                double v = -Vy; Y = g.h; LandV = v;
                if (g.kind == Surf.Cap) { Vy = Cfg.Bounce; Beats = MaxBeats; AirT = 0; Gliding = false; Events.Add(Ev.Bounce); }
                else { Grounded = true; Vy = 0; LandT = 0; GroundT = 0; if (g.kind != Surf.Water) Recover = M.Clamp((v - Cfg.LandFrom) * 0.022, 0, Cfg.LandMax); double keep = 1 - Recover; Vx *= keep; Vz *= keep; if (v > 3) Events.Add(g.kind == Surf.Water ? Ev.Splash : Ev.Land); }
            }
            Swimming = Grounded && g.kind == Surf.Water; Sliding = false;
            if (!Grounded) { AirT += dt; TiltX = M.Damp(TiltX, 0, 5, dt); TiltZ = M.Damp(TiltZ, 0, 5, dt); return; }
            Surf = W.SurfaceAt(X, Z, Y, g.kind); double tx = 0, tz = 0;
            if (g.kind == Surf.Grass)
            {
                const double e = 0.35; double hx = W.GroundAt(X + e, Z, Y + 1).h - W.GroundAt(X - e, Z, Y + 1).h, hz = W.GroundAt(X, Z + e, Y + 1).h - W.GroundAt(X, Z - e, Y + 1).h, q = M.Hypot(hx, hz), s = q / (2 * e);
                if (!double.IsNaN(s) && !double.IsInfinity(s)) { tx = M.Clamp(hx / (2 * e), -1.6, 1.6); tz = M.Clamp(hz / (2 * e), -1.6, 1.6); if (s > Cfg.MaxSlope + 0.2) { Sliding = true; Vx = M.Damp(Vx, -hx / q * 7, 12, dt); Vz = M.Damp(Vz, -hz / q * 7, 12, dt); Coyote = 0; Prep = 0; } }
            }
            TiltX = M.Damp(TiltX, tx, 12, dt); TiltZ = M.Damp(TiltZ, tz, 12, dt); GroundT += dt; AirT = 0; Gliding = false; if (GroundT > Cfg.RechargeDelay && !Sliding) Beats = MaxBeats;
            if (g.kind == Surf.Grass && !Sliding) { double r = M.Hypot(Vx, Vz) * 0.25 + 1; if (!double.IsInfinity(W.GroundAt(X + Math.Sin(Yaw) * r, Z + Math.Cos(Yaw) * r, Y + 2).h)) { SafeX = X; SafeY = Y; SafeZ = Z; } }
        }
    }
}
