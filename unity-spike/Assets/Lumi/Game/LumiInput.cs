using System.Collections.Generic;
using Lumi.Core;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.EnhancedTouch;
using UnityEngine.UI;
using Touch = UnityEngine.InputSystem.EnhancedTouch.Touch;
using TouchPhase = UnityEngine.InputSystem.TouchPhase;
namespace Lumi.Game
{
    /// <summary>Клавіатура, миша, дотик і геймпад повідомляють дії в Actions. Правил руху тут немає.</summary>
    public sealed class LumiInput : MonoBehaviour
    {
        public readonly Actions Acts = new Actions();
        public Vector2 Look; public float Zoom, Drag;
        RectTransform stick, knob, wing; Image wingImg; int joy = -1, cam = -1, hold = -1; Vector2 joy0, hold0; bool dive;
        static readonly Color Idle = new Color(1, .97f, 1, .85f), Blue = new Color(.56f, .82f, 1, .95f);

        void OnEnable() { EnhancedTouchSupport.Enable(); Build(); }
        void OnDisable() => EnhancedTouchSupport.Disable();
        void OnApplicationFocus(bool f) { if (!f) Clear(); }
        void OnApplicationPause(bool p) { if (p) Clear(); }
        public void Clear() { Acts.Clear(); joy = cam = hold = -1; dive = false; if (stick) stick.gameObject.SetActive(false); }

        void Build()
        {
            var c = new GameObject("HUD", typeof(Canvas), typeof(CanvasScaler)); c.transform.SetParent(transform); c.GetComponent<Canvas>().renderMode = RenderMode.ScreenSpaceOverlay;
            var s = c.GetComponent<CanvasScaler>(); s.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize; s.referenceResolution = new Vector2(844, 390); s.screenMatchMode = CanvasScaler.ScreenMatchMode.Shrink;
            stick = Disc(c.transform, 110, new Color(1, 1, 1, .2f)); knob = Disc(stick, 46, new Color(1, 1, 1, .75f)); stick.gameObject.SetActive(false);
            wing = Disc(c.transform, 92, Idle); wing.anchorMin = wing.anchorMax = new Vector2(1, 0); wing.anchoredPosition = new Vector2(-80, 80); wingImg = wing.GetComponent<Image>(); wing.gameObject.SetActive(Touchscreen.current != null);
        }
        static Sprite disc;
        static RectTransform Disc(Transform p, float size, Color c)
        {
            if (!disc) { const int n = 64; var t = new Texture2D(n, n, TextureFormat.RGBA32, false); for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) t.SetPixel(x, y, new Color(1, 1, 1, Mathf.Clamp01(n / 2f - Vector2.Distance(new Vector2(x + .5f, y + .5f), Vector2.one * n / 2f)))); t.Apply(); disc = Sprite.Create(t, new Rect(0, 0, n, n), Vector2.one / 2); }
            var g = new GameObject("disc", typeof(RectTransform), typeof(Image)); g.transform.SetParent(p, false); var i = g.GetComponent<Image>(); i.sprite = disc; i.color = c; i.raycastTarget = false; var r = (RectTransform)g.transform; r.sizeDelta = Vector2.one * size; return r;
        }
        void Update() { Keys(); Pad(); Mouse_(); Fingers(); }

        static readonly (Key k, Act[] a)[] Map = { (Key.Space, new[] { Act.Jump }), (Key.LeftShift, new[] { Act.Sprint, Act.Dive }), (Key.RightShift, new[] { Act.Sprint, Act.Dive }) };
        void Keys()
        {
            var k = Keyboard.current; if (k == null) return; float H(Key a, Key b) => k[a].isPressed || k[b].isPressed ? 1 : 0;
            Acts.Axis("key:move", H(Key.D, Key.RightArrow) - H(Key.A, Key.LeftArrow), H(Key.S, Key.DownArrow) - H(Key.W, Key.UpArrow));
            foreach (var (key, acts) in Map) foreach (var a in acts) { if (k[key].wasPressedThisFrame) Acts.Press(a, "key:" + key); if (k[key].wasReleasedThisFrame) Acts.Release(a, "key:" + key); }
        }
        void Pad()
        {
            var g = Gamepad.current; if (g == null) return; var m = g.leftStick.ReadValue(); Acts.Axis("pad:0", m.x, -m.y); Set(Act.Jump, "pad:0", g.buttonSouth.isPressed); Set(Act.Sprint, "pad:0", m.magnitude > .97f); Set(Act.Dive, "pad:0", g.rightTrigger.isPressed);
            var r = g.rightStick.ReadValue(); if (r.sqrMagnitude > .02f) { Look += new Vector2(-r.x, -r.y) * 2.6f * Time.deltaTime; Drag = 1; }
        }
        void Set(Act a, string s, bool v) { if (v) Acts.Press(a, s); else Acts.Release(a, s); }
        void Mouse_() { var m = Mouse.current; if (m == null) return; Zoom -= m.scroll.ReadValue().y * .4f; if (m.leftButton.isPressed && Touch.activeTouches.Count == 0) { var d = m.delta.ReadValue(); Look += new Vector2(-d.x, -d.y) * .0048f; if (d.sqrMagnitude > 0) Drag = 2.5f; } }

        /// <summary>Ліва частина — рух, кнопка — стрибок/політ/піке, решта — камера. Відстані в «пунктах», щоб чутливість не залежала від щільності екрана.</summary>
        void Fingers()
        {
            float pt = Mathf.Max(1, Screen.dpi / 163f); var live = new HashSet<int>();
            foreach (var t in Touch.activeTouches)
            {
                int id = t.touchId; string src = "touch:" + id; Vector2 q = t.screenPosition; bool end = t.phase == TouchPhase.Ended || t.phase == TouchPhase.Canceled; if (!end) live.Add(id);
                if (t.phase == TouchPhase.Began)
                {
                    if (wing.gameObject.activeSelf && RectTransformUtility.RectangleContainsScreenPoint(wing, q)) { hold = id; hold0 = q; Acts.Press(Act.Jump, src); }
                    else if (q.x < Screen.width * .45f && joy < 0) { joy = id; joy0 = q; stick.position = q; knob.localPosition = Vector3.zero; stick.gameObject.SetActive(true); }
                    else cam = id;
                }
                if (id == joy) { var v = (q - joy0) / (52 * pt); float m = v.magnitude; if (m > 1) v /= m; Acts.Axis(src, v.x, -v.y); Set(Act.Sprint, src, m > .97f); knob.localPosition = v * 30; }
                else if (id == hold) { float d = (hold0.y - q.y) / pt; if (d > 56) dive = true; else if (d < 36) dive = false; Set(Act.Dive, src, dive); wingImg.color = dive ? Blue : Idle; }
                else if (id == cam) { var d = t.delta / pt; Look += new Vector2(-d.x, -d.y) * .007f; Drag = 2.5f; }
                if (end) Lift(id);
            }
            foreach (int id in new[] { joy, hold, cam }) if (id >= 0 && !live.Contains(id)) Lift(id); // пальця вже немає, а подію кінця втрачено
        }
        void Lift(int id)
        {
            string s = "touch:" + id; Acts.Axis(s, 0, 0); Acts.Release(Act.Jump, s); Acts.Release(Act.Sprint, s); Acts.Release(Act.Dive, s);
            if (id == joy) { joy = -1; stick.gameObject.SetActive(false); } if (id == hold) { hold = -1; dive = false; wingImg.color = Idle; } if (id == cam) cam = -1;
        }
    }
}
