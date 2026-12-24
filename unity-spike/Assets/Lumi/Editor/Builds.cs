using System;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEditor.Build;
using UnityEditor.Build.Reporting;
using UnityEngine;
namespace Lumi.EditorTools
{
    /// <summary>Збірки з командного рядка: -executeMethod Lumi.EditorTools.Builds.Web | Ios | Android | Mac. Розмір пише у Builds/size.json.</summary>
    public static class Builds
    {
        [MenuItem("LUMI/Build Web")] public static void Web() { PlayerSettings.WebGL.compressionFormat = WebGLCompressionFormat.Brotli; PlayerSettings.WebGL.decompressionFallback = true; PlayerSettings.WebGL.dataCaching = true; Make(BuildTarget.WebGL, NamedBuildTarget.WebGL, "Web"); }
        [MenuItem("LUMI/Build iOS")] public static void Ios() { PlayerSettings.iOS.targetOSVersionString = "15.0"; PlayerSettings.insecureHttpOption = InsecureHttpOption.AlwaysAllowed; Make(BuildTarget.iOS, NamedBuildTarget.iOS, "iOS"); }
        [MenuItem("LUMI/Build Android")] public static void Android() { PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64; PlayerSettings.insecureHttpOption = InsecureHttpOption.AlwaysAllowed; Make(BuildTarget.Android, NamedBuildTarget.Android, "lumi.apk"); }
        [MenuItem("LUMI/Build Mac")] public static void Mac() => Make(BuildTarget.StandaloneOSX, NamedBuildTarget.Standalone, "LUMI.app");
        static void Make(BuildTarget t, NamedBuildTarget n, string path)
        {
            PlayerSettings.companyName = "LUMI"; PlayerSettings.productName = "LUMI Unity spike"; PlayerSettings.SetApplicationIdentifier(n, "com.example.lumispike"); PlayerSettings.SetManagedStrippingLevel(n, ManagedStrippingLevel.High); PlayerSettings.defaultInterfaceOrientation = UIOrientation.AutoRotation;
            PlayerSettings.SetScriptingDefineSymbols(n, Environment.GetEnvironmentVariable("LUMI_BENCH") == "1" ? "LUMI_BENCH" : ""); SliceBuilder.Build(); string o = "Builds/" + path; Directory.CreateDirectory("Builds");
            var r = BuildPipeline.BuildPlayer(new BuildPlayerOptions { scenes = new[] { SliceBuilder.ScenePath }, target = t, locationPathName = o, options = BuildOptions.None }); long disk = Directory.Exists(o) ? new DirectoryInfo(o).EnumerateFiles("*", SearchOption.AllDirectories).Sum(f => f.Length) : File.Exists(o) ? new FileInfo(o).Length : 0;
            File.AppendAllText("Builds/size.json", $"{{\"target\":\"{t}\",\"result\":\"{r.summary.result}\",\"bytes\":{disk},\"seconds\":{(int)r.summary.totalTime.TotalSeconds},\"unity\":\"{Application.unityVersion}\"}}\n"); if (r.summary.result != BuildResult.Succeeded) throw new Exception("Збірка не вдалася: " + r.summary.totalErrors);
        }
    }
}
