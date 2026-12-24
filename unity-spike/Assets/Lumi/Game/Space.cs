using UnityEngine;
namespace Lumi.Game
{
    /// <summary>Ядро рахує у правій системі координат браузера, Unity має ліву. Уся різниця живе лише тут.</summary>
    public static class Space3
    {
        public static Vector3 V(double x, double y, double z) => new Vector3(-(float)x, (float)y, (float)z);
        public static Quaternion Yaw(double a) => Quaternion.Euler(0, -(float)a * Mathf.Rad2Deg, 0);
        /// <summary>Поворот кістки в кутах three.js (порядок XYZ, радіани).</summary>
        public static Quaternion Rot(float x, float y = 0, float z = 0) => Quaternion.AngleAxis(x * Mathf.Rad2Deg, Vector3.right) * Quaternion.AngleAxis(-y * Mathf.Rad2Deg, Vector3.up) * Quaternion.AngleAxis(-z * Mathf.Rad2Deg, Vector3.forward);
        public static float Damp(float a, float b, float k, float dt) => Mathf.Lerp(a, b, 1 - Mathf.Exp(-k * dt));
    }
}
