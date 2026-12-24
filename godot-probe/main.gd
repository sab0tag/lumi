# Проба Godot: чи імпортуються моделі LUMI, скільки важить веб-збірка, скільки пам'яті. Не гра: руху героя тут немає.
extends Node3D
var cam := Camera3D.new(); var t := 0.0; var ms: Array[float] = []; var sent := false
func _ready() -> void:
	var d: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data.json"))
	var m := StandardMaterial3D.new(); m.vertex_color_use_as_albedo = true; m.roughness = 0.9; m.rim_enabled = true; m.rim = 0.25
	ground(d, m)
	for i in d.items:
		var s: Node = load("res://models/%s.glb" % i[0]).instantiate(); var n: Node = s.find_child(i[1], true, false) if i[1] != "" else s
		if n == null: push_error("немає вузла " + i[1]); continue
		if n != s: n.get_parent().remove_child(n); n.owner = null
		add_child(n); n.position = Vector3(i[2], i[3], i[4]); n.rotation = Vector3(0, i[6], 0); n.scale = Vector3.ONE * i[5]
		for g in n.find_children("*", "MeshInstance3D", true, false) + ([n] if n is MeshInstance3D else []): g.material_override = m
	var w := MeshInstance3D.new(); var q := PlaneMesh.new(); q.size = Vector2.ONE * (d.pond.r * 2 + 5); w.mesh = q; var wm := StandardMaterial3D.new(); wm.albedo_color = Color(0.2, 0.55, 0.68, 0.8); wm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; wm.roughness = 0.08; w.material_override = wm; w.position = Vector3(d.pond.x, d.pond.y, d.pond.z); add_child(w)
	var sun := DirectionalLight3D.new(); sun.rotation_degrees = Vector3(-42, -38, 0); sun.shadow_enabled = true; sun.light_color = Color("ffe2b8"); sun.light_energy = 1.3; sun.directional_shadow_max_distance = 45; add_child(sun)
	var e := Environment.new(); e.background_mode = Environment.BG_SKY; var sky := Sky.new(); var sm := ProceduralSkyMaterial.new(); sm.sky_top_color = Color("7fb2ee"); sm.sky_horizon_color = Color("e9d2f2"); sm.ground_horizon_color = Color("e9d2f2"); sm.ground_bottom_color = Color("cdb9e6"); sky.sky_material = sm; e.sky = sky; e.ambient_light_source = Environment.AMBIENT_SOURCE_SKY; e.tonemap_mode = Environment.TONE_MAPPER_FILMIC; var we := WorldEnvironment.new(); we.environment = e; add_child(we); add_child(cam); cam.fov = 50; cam.make_current()
func ground(d: Dictionary, m: Material) -> void:
	var n: int = int(d.N); var r: float = d.R; var st := SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES)
	for j in n + 1: for i in n + 1:
		var h: Array = d.h[j * (n + 1) + i]; var c := Color("8da243"); c = c.lerp(Color("cdb48f"), smoothstep(1.15, 0.75, h[1])); c = c.lerp(Color("e3cf9f"), smoothstep(1.4, 0.6, h[2])); st.set_color(c.srgb_to_linear()); st.add_vertex(Vector3((i / float(n) * 2 - 1) * r, h[0] - max(0.0, 0.4 - h[3]) * 5, (j / float(n) * 2 - 1) * r))
	for j in n: for i in n:
		if d.h[j * (n + 1) + i][3] < -3: continue
		var k: int = j * (n + 1) + i; for v in [k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1]: st.add_index(v)
	st.generate_normals(); var g := MeshInstance3D.new(); g.mesh = st.commit(); g.material_override = m; add_child(g)
func _process(dt: float) -> void:
	t += dt; var a := 0.02 + sin(t * 0.1) * 0.25; cam.position = Vector3(0.4 + sin(a) * 14.4, 3.2, cos(a) * 14.4); cam.look_at(Vector3(0.4, 1.75, 0))
	if t > 3: ms.append(dt * 1000)
	if t > 11 and not sent:
		sent = true; ms.sort(); print("LUMI_GODOT ", JSON.stringify({"p50": ms[ms.size() / 2], "p95": ms[int(ms.size() * 0.95)], "n": ms.size(), "static_mb": Performance.get_monitor(Performance.MEMORY_STATIC) / 1048576.0, "video_mb": Performance.get_monitor(Performance.RENDER_VIDEO_MEM_USED) / 1048576.0, "tris": Performance.get_monitor(Performance.RENDER_TOTAL_PRIMITIVES_IN_FRAME), "calls": Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME), "gpu": RenderingServer.get_video_adapter_name()}))
