using System.IO;
using Lumi.Core;
using NUnit.Framework;
public class CoreTests
{
    static string Read(string p) => File.ReadAllText("Assets/Lumi/" + p);
    [Test] public void MovementMatchesBrowserVersion() { var (worst, report) = Parity.Check(Read("Resources/slice.txt"), Read("Tests/trace.txt")); TestContext.WriteLine(report); Assert.Less(worst, 1e-3, report); }
    [Test] public void TapShorterThanFrameIsNotLost() { var a = new Actions(); a.Press(Act.Jump, "touch:1"); a.Release(Act.Jump, "touch:1"); Assert.IsTrue(a.Read().jump); Assert.IsFalse(a.Read().jump); Assert.IsFalse(a.Held(Act.Jump)); }
    [Test] public void ClearReleasesEverything() { var a = new Actions(); a.Press(Act.Jump, "key:Space"); a.Press(Act.Dive, "touch:2"); a.Axis("touch:1", 1, 0); a.Clear(); var r = a.Read(); Assert.IsTrue(r.x == 0 && !r.jump && !a.Held(Act.Jump) && !a.Held(Act.Dive)); }
    [Test] public void NoMoreFlapsThanWings() { var p = new Player(SliceWorld.Parse(Read("Resources/slice.txt"))) { Beats = 2, MaxBeats = 2 }; int n = 0; for (int i = 0; i < 90; i++) { p.Tick(new Command { Z = 1, Hold = true, Jump = i % 6 == 0 }); if (p.Events.Contains(Ev.Flap)) n++; } Assert.AreEqual(2, n); }
}
