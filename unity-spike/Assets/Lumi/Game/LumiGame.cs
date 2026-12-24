using Lumi.Core;
using UnityEngine;
using static Lumi.Game.Space3;
namespace Lumi.Game
{
    /// <summary>Кадр гри: крок руху 1/60 с, інтерполяція, камера, поза, звук.</summary>
    public sealed class LumiGame : MonoBehaviour
    {
        public Camera Cam; public HeroRig Hero; public LumiInput Input; public LumiSound Sound; public ParticleSystem Dust;
        public SliceWorld W { get; private set; } public Player P { get; private set; }
        /// <summary>Маршрут для заміру замість гравця.</summary>
        public System.Func<Player, float, Command> Drive;
        float acc, time, yaw = Mathf.PI, pitch = .2f, dist = 6.4f, d = 6; Vector3 prev, look; bool cut = true;

        void Awake() { W = SliceWorld.Parse(Resources.Load<TextAsset>("slice").text); ResetPlayer(); }
        public void ResetPlayer() { P = new Player(W) { Beats = 2, MaxBeats = 2 }; prev = V(P.X, P.Y, P.Z); acc = time = 0; yaw = (float)P.Yaw; cut = true; Input.Clear(); }

        void Update()
        {
            float dt = Mathf.Min(Time.deltaTime, .1f); acc += dt; time += dt;
            while (acc >= Player.Step - 1e-6) { prev = V(P.X, P.Y, P.Z); Step(); acc -= (float)Player.Step; }
            var now = V(P.X, P.Y, P.Z); var at = (now - prev).sqrMagnitude < 9 ? Vector3.Lerp(prev, now, acc / (float)Player.Step) : now;
            int steps = Hero.Pose(P, at, dt); for (int i = 0; i < steps; i++) Sound.Footstep(P.Surf); Sound.Frame(P, W); Follow(at, dt); Shader.SetGlobalVector("_LumiHero", at);
        }
        void Step()
        {
            var c = Drive != null ? Drive(P, time) : Read(); P.Tick(c);
            foreach (var e in P.Events) { Sound.Play(e, P); if (e == Ev.Flap || e == Ev.Land || e == Ev.Splash) { Dust.transform.position = V(P.X, P.Y + .1, P.Z); Dust.Emit(e == Ev.Splash ? 30 : 14); } }
        }
        Command Read()
        {
            var a = Input.Acts; var (mx, my, jump) = a.Read(); double s = System.Math.Sin(yaw), k = System.Math.Cos(yaw), fw = -my;
            return new Command { X = s * fw - k * mx, Z = k * fw + s * mx, Jump = jump, Hold = a.Held(Act.Jump), Sprint = a.Held(Act.Sprint), Dive = a.Held(Act.Dive) };
        }
        void Follow(Vector3 at, float dt)
        {
            yaw += Input.Look.x; pitch = Mathf.Clamp(pitch - Input.Look.y, -.45f, 1.25f); dist = Mathf.Clamp(dist + Input.Zoom, 3.2f, 13); Input.Look = Vector2.zero; Input.Zoom = 0; Input.Drag -= dt;
            float sp = (float)M.Hypot(P.Vx, P.Vz), fly = P.Gliding ? 1 : 0; if (Input.Drag <= 0 && sp > 2) { float q = (float)M.Wrap(P.Yaw - yaw); if (Mathf.Abs(q) < 2.5f) yaw += q * (1 - Mathf.Exp(-dt * (fly > 0 ? 1.6f : .55f + sp * .04f))); pitch = Damp(pitch, fly > 0 ? .27f : .2f, .7f, dt); }
            var goal = at + Vector3.up * 1.3f; look = cut ? goal : new Vector3(Damp(look.x, goal.x, 11, dt), Damp(look.y, goal.y, P.Grounded ? 7 : 10, dt), Damp(look.z, goal.z, 11, dt));
            var dir = V(-Mathf.Sin(yaw) * Mathf.Cos(pitch), Mathf.Sin(pitch), -Mathf.Cos(yaw) * Mathf.Cos(pitch)); float want = dist * (1 + .32f * fly), free = want;
            for (float r = 1; r <= want; r += .35f) { var q = look + dir * r; if (q.y < W.GroundAt(-q.x, q.z, q.y + 1.5).h + .35 || Inside(q)) { free = Mathf.Max(1.4f, r - .45f); break; } }
            d = cut ? free : Damp(d, free, free < d ? 14 : 2.6f, dt); var pos = look + dir * d; float g = (float)W.GroundAt(-pos.x, pos.z, pos.y + 1.5).h + .35f; if (pos.y < g) pos.y = g; cut = false;
            Cam.transform.SetPositionAndRotation(pos, Quaternion.LookRotation(look - pos) * Quaternion.Euler(0, 0, (float)P.Bank * 9 * fly)); Cam.fieldOfView = Damp(Cam.fieldOfView, 50 + 7 * Mathf.SmoothStep(0, 1, Mathf.InverseLerp(9, 20, sp)) + 3 * fly, 2.5f, dt);
        }
        bool Inside(Vector3 q) { foreach (var s in W.Solids) if (s.R > .6 && q.y < s.Top && q.y > s.Y0 && M.Hypot(-q.x - s.X, q.z - s.Z) < s.R + .25) return true; return false; }
    }
}
