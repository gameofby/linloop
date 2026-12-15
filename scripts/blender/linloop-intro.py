#!/usr/bin/env python3
"""Build and render a short motion-graphics introduction for Linloop."""

from __future__ import annotations

import math
import sys
from pathlib import Path

import bpy


ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = ROOT / "build" / "intro"
BLEND_PATH = OUT_DIR / "linloop-intro.blend"
VIDEO_PATH = OUT_DIR / "linloop-intro.mp4"
PREVIEW_DIR = OUT_DIR / "previews"
ICON_PATH = ROOT / "build" / "icon.png"

FPS = 30
FRAME_END = 660

bpy.ops.wm.read_factory_settings(use_empty=True)

FONT_BODY = bpy.data.fonts.load("/System/Library/Fonts/SFNS.ttf")
FONT_HEAD = bpy.data.fonts.load("/System/Library/Fonts/Avenir Next.ttc")
FONT_MONO = bpy.data.fonts.load("/System/Library/Fonts/SFNSMono.ttf")
FONT_ZH = bpy.data.fonts.load("/System/Library/Fonts/Hiragino Sans GB.ttc")
FONT_ZH_HEAD = bpy.data.fonts.load("/System/Library/Fonts/STHeiti Medium.ttc")

PALETTE = {
    "bg": "#FFFEFA",
    "paper": "#FFFFFF",
    "ink": "#272727",
    "muted": "#737373",
    "olive": "#615D49",
    "line": "#DFD6C4",
    "tan": "#EFE9DC",
    "tan_active": "#E4DAC7",
    "soft_olive": "#EEF0E6",
    "error": "#BE614D",
    "wash": "#F7F2E8",
}


def srgb_channel(value: float) -> float:
    return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4


def color_rgba(hex_color: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    value = hex_color.lstrip("#")
    red, green, blue = (int(value[index : index + 2], 16) / 255.0 for index in (0, 2, 4))
    return (srgb_channel(red), srgb_channel(green), srgb_channel(blue), alpha)


def set_linear_interpolation(enabled: bool) -> None:
    bpy.context.preferences.edit.keyframe_new_interpolation_type = "LINEAR" if enabled else "BEZIER"


def new_collection() -> bpy.types.Collection:
    collection = bpy.data.collections.new("Linloop Intro")
    bpy.context.scene.collection.children.link(collection)
    return collection


COLLECTION = new_collection()


def link_object(obj: bpy.types.Object) -> bpy.types.Object:
    COLLECTION.objects.link(obj)
    return obj


def new_empty(name: str, location=(0.0, 0.0, 0.0)) -> bpy.types.Object:
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_size = 0.1
    obj.location = location
    return link_object(obj)


def parent_keep_world(obj: bpy.types.Object, parent: bpy.types.Object) -> None:
    world_matrix = obj.matrix_world.copy()
    obj.parent = parent
    obj.matrix_world = world_matrix


def make_emission_material(name: str, hex_color: str, alpha: float = 1.0) -> bpy.types.Material:
    material = bpy.data.materials.new(name)
    material["base_alpha"] = alpha
    material.use_nodes = True
    material.surface_render_method = "BLENDED"
    material.use_transparency_overlap = True
    material.show_transparent_back = False
    nodes = material.node_tree.nodes
    links = material.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.0, 0.0, 0.0, 1.0)
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = 1.0
    bsdf.inputs["Specular IOR Level"].default_value = 0.0
    bsdf.inputs["Emission Color"].default_value = color_rgba(hex_color)
    bsdf.inputs["Emission Strength"].default_value = 1.0
    bsdf.inputs["Alpha"].default_value = alpha
    return material


def make_icon_material() -> bpy.types.Material:
    material = bpy.data.materials.new("Icon material")
    material.use_nodes = True
    material.surface_render_method = "BLENDED"
    material.use_transparency_overlap = True
    material.show_transparent_back = False
    nodes = material.node_tree.nodes
    links = material.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.0, 0.0, 0.0, 1.0)
    bsdf.inputs["Roughness"].default_value = 1.0
    bsdf.inputs["Specular IOR Level"].default_value = 0.0
    bsdf.inputs["Emission Strength"].default_value = 1.0

    texture = nodes.new("ShaderNodeTexImage")
    texture.image = bpy.data.images.load(str(ICON_PATH), check_existing=True)
    texture.interpolation = "Linear"
    texture.extension = "CLIP"
    links.new(texture.outputs["Color"], bsdf.inputs["Emission Color"])

    fade = nodes.new("ShaderNodeValue")
    fade.name = "Fade"
    fade.label = "Fade"
    fade.outputs[0].default_value = 1.0
    multiply = nodes.new("ShaderNodeMath")
    multiply.operation = "MULTIPLY"
    links.new(texture.outputs["Alpha"], multiply.inputs[0])
    links.new(fade.outputs[0], multiply.inputs[1])
    links.new(multiply.outputs[0], bsdf.inputs["Alpha"])
    return material


def rounded_rect_mesh(name: str, width: float, height: float, radius: float, segments: int = 10):
    radius = min(radius, width / 2.0, height / 2.0)
    vertices = []
    if radius <= 0.0001:
        vertices = [
            (-width / 2.0, 0.0, -height / 2.0),
            (width / 2.0, 0.0, -height / 2.0),
            (width / 2.0, 0.0, height / 2.0),
            (-width / 2.0, 0.0, height / 2.0),
        ]
    else:
        corners = (
            (width / 2.0 - radius, height / 2.0 - radius, 0.0),
            (-width / 2.0 + radius, height / 2.0 - radius, 90.0),
            (-width / 2.0 + radius, -height / 2.0 + radius, 180.0),
            (width / 2.0 - radius, -height / 2.0 + radius, 270.0),
        )
        for corner_x, corner_z, start_angle in corners:
            for index in range(segments + 1):
                angle = math.radians(start_angle + 90.0 * index / segments)
                vertices.append(
                    (
                        corner_x + radius * math.cos(angle),
                        0.0,
                        corner_z + radius * math.sin(angle),
                    )
                )

    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], [list(range(len(vertices)))])
    mesh.update()
    return mesh


def add_rrect(
    name: str,
    width: float,
    height: float,
    radius: float,
    x: float,
    z: float,
    hex_color: str,
    *,
    y: float = 0.0,
    alpha: float = 1.0,
    rotation_y: float = 0.0,
) -> bpy.types.Object:
    mesh = rounded_rect_mesh(name, width, height, radius)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = (x, y, z)
    obj.rotation_euler[1] = rotation_y
    obj.data.materials.append(make_emission_material(f"{name} material", hex_color, alpha))
    return link_object(obj)


def add_text(
    name: str,
    body: str,
    size: float,
    x: float,
    z: float,
    hex_color: str,
    *,
    font: bpy.types.Font = FONT_BODY,
    align: str = "CENTER",
    tracking: float = 1.0,
    y: float = -0.3,
    alpha: float = 1.0,
) -> bpy.types.Object:
    curve = bpy.data.curves.new(name, "FONT")
    curve.body = body
    curve.font = font
    curve.size = size
    curve.align_x = align
    curve.align_y = "CENTER"
    curve.space_character = tracking
    curve.resolution_u = 12
    obj = bpy.data.objects.new(name, curve)
    obj.location = (x, y, z)
    obj.rotation_euler[0] = math.radians(90.0)
    obj.data.materials.append(make_emission_material(f"{name} material", hex_color, alpha))
    return link_object(obj)


def add_icon_plane(name: str, size: float, x: float, z: float, y: float = -0.35) -> bpy.types.Object:
    half = size / 2.0
    vertices = [
        (-half, 0.0, -half),
        (half, 0.0, -half),
        (half, 0.0, half),
        (-half, 0.0, half),
    ]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], [(0, 1, 2, 3)])
    uv_layer = mesh.uv_layers.new(name="UVMap")
    for loop_index, coordinate in enumerate(((0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0))):
        uv_layer.data[loop_index].uv = coordinate
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = (x, y, z)
    obj.data.materials.append(make_icon_material())
    return link_object(obj)


def measure_text(body: str, size: float, font: bpy.types.Font, tracking: float = 1.0) -> float:
    curve = bpy.data.curves.new("_measure", "FONT")
    curve.body = body
    curve.font = font
    curve.size = size
    curve.space_character = tracking
    obj = bpy.data.objects.new("_measure", curve)
    COLLECTION.objects.link(obj)
    bpy.context.view_layer.update()
    width = float(obj.dimensions.x)
    bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.curves.remove(curve)
    return width


def add_shadow(
    name: str,
    width: float,
    height: float,
    radius: float,
    x: float,
    z: float,
    y: float,
    layers: int = 5,
) -> list[bpy.types.Object]:
    objects = []
    for index in range(layers):
        grow = 0.035 + index * 0.045
        alpha = 0.026 - index * 0.0036
        obj = add_rrect(
            f"{name} shadow {index}",
            width + grow,
            height + grow,
            radius + grow * 0.3,
            x + 0.028 + index * 0.005,
            z - 0.060 - index * 0.006,
            PALETTE["ink"],
            y=y + 0.08 + index * 0.012,
            alpha=max(alpha, 0.006),
        )
        objects.append(obj)
    return objects


def add_card(
    name: str,
    x: float,
    z: float,
    width: float,
    height: float,
    radius: float = 0.26,
    *,
    y: float = 0.0,
    shadow: bool = True,
    border: bool = True,
) -> list[bpy.types.Object]:
    objects = []
    if shadow:
        objects.extend(add_shadow(f"{name} shadow", width, height, radius, x, z, y))
    if border:
        objects.append(
            add_rrect(
                f"{name} border",
                width + 0.022,
                height + 0.022,
                radius + 0.011,
                x,
                z,
                PALETTE["line"],
                y=y + 0.014,
            )
        )
    objects.append(add_rrect(f"{name} fill", width, height, radius, x, z, PALETTE["paper"], y=y))
    return objects


def add_badge(
    name: str,
    label: str,
    x: float,
    z: float,
    width: float,
    *,
    y: float = -0.08,
    fill: str = "tan",
    font: bpy.types.Font = FONT_MONO,
) -> list[bpy.types.Object]:
    return [
        add_rrect(f"{name} fill", width, 0.34, 0.17, x, z, PALETTE[fill], y=y),
        add_text(
            f"{name} label",
            label,
            0.112,
            x,
            z + 0.002,
            PALETTE["olive"],
            font=font,
            tracking=1.1,
            y=y - 0.22,
        ),
    ]


def add_check(name: str, x: float, z: float, y: float = -0.26) -> list[bpy.types.Object]:
    circle = add_rrect(f"{name} circle", 0.42, 0.42, 0.21, x, z, PALETTE["soft_olive"], y=y)
    short = add_rrect(f"{name} short", 0.15, 0.045, 0.022, x - 0.070, z - 0.008, PALETTE["olive"], y=y - 0.02)
    short.rotation_euler[1] = math.radians(44.0)
    long = add_rrect(f"{name} long", 0.25, 0.045, 0.022, x + 0.052, z + 0.006, PALETTE["olive"], y=y - 0.02)
    long.rotation_euler[1] = math.radians(-36.0)
    return [circle, short, long]


def alpha_socket(obj: bpy.types.Object):
    material = obj.data.materials[0]
    fade = material.node_tree.nodes.get("Fade")
    if fade is not None:
        return fade.outputs[0]
    return material.node_tree.nodes.get("Principled BSDF").inputs["Alpha"]


def key_alpha(obj: bpy.types.Object, keys: list[tuple[int, float]]) -> None:
    set_linear_interpolation(False)
    socket = alpha_socket(obj)
    base_alpha = float(obj.data.materials[0].get("base_alpha", 1.0))
    for frame, alpha in keys:
        socket.default_value = alpha * base_alpha
        socket.keyframe_insert("default_value", frame=frame)


def key_object(obj: bpy.types.Object, path: str, keys: list[tuple[int, float]], index: int = -1, linear: bool = False) -> None:
    set_linear_interpolation(linear)
    for frame, value in keys:
        current = getattr(obj, path)
        if index >= 0:
            current[index] = value
        else:
            setattr(obj, path, value)
        obj.keyframe_insert(data_path=path, frame=frame, index=index)
    set_linear_interpolation(False)


def parent_all(objects: list[bpy.types.Object], parent: bpy.types.Object) -> None:
    bpy.context.view_layer.update()
    for obj in objects:
        parent_keep_world(obj, parent)
    bpy.context.view_layer.update()


def schedule(in_start: int, in_end: int, out_start: int | None = None, out_end: int | None = None):
    keys = [(in_start, 0.0), (in_end, 1.0)]
    if out_start is not None and out_end is not None:
        keys.extend([(out_start, 1.0), (out_end, 0.0)])
    return keys


def fade_objects(objects: list[bpy.types.Object], keys: list[tuple[int, float]]) -> None:
    for obj in objects:
        key_alpha(obj, keys)


def animate_group_root(root: bpy.types.Object, in_start: int, in_end: int, out_start: int, out_end: int, distance: float = 0.12) -> None:
    key_object(root, "location", [(in_start, -distance), (in_end, 0.0), (out_start, 0.0), (out_end, distance)], index=2)


def setup_scene() -> bpy.types.Scene:
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = 16
    scene.render.resolution_x = 1920
    scene.render.resolution_y = 1080
    scene.render.resolution_percentage = 100
    scene.render.fps = FPS
    scene.frame_start = 1
    scene.frame_end = FRAME_END
    scene.render.image_settings.media_type = "VIDEO"
    scene.render.image_settings.file_format = "FFMPEG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.ffmpeg.format = "MPEG4"
    scene.render.ffmpeg.codec = "H264"
    scene.render.ffmpeg.constant_rate_factor = "HIGH"
    scene.render.ffmpeg.ffmpeg_preset = "GOOD"
    scene.render.ffmpeg.gopsize = 30
    scene.render.filepath = str(VIDEO_PATH)
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    scene.view_settings.exposure = 0.0
    scene.view_settings.gamma = 1.0

    world = bpy.data.worlds.new("Linloop World")
    world.use_nodes = True
    background = world.node_tree.nodes.get("Background")
    background.inputs["Color"].default_value = color_rgba(PALETTE["bg"])
    background.inputs["Strength"].default_value = 1.0
    scene.world = world

    camera_data = bpy.data.cameras.new("Camera")
    camera_data.type = "ORTHO"
    camera_data.ortho_scale = 6.0 * 16.0 / 9.0
    camera = bpy.data.objects.new("Camera", camera_data)
    camera.location = (0.0, -10.0, 0.0)
    camera.rotation_euler = (math.radians(90.0), 0.0, 0.0)
    scene.collection.objects.link(camera)
    scene.camera = camera
    return scene


def build_background() -> None:
    add_rrect("Background paper", 14.0, 9.0, 0.01, 0.0, 0.0, PALETTE["bg"], y=3.0)
    add_rrect("Top wash", 5.8, 5.8, 2.9, 5.1, 2.8, PALETTE["wash"], y=2.7)
    add_rrect("Bottom wash", 4.8, 4.8, 2.4, -5.15, -3.0, PALETTE["wash"], y=2.7)
    add_rrect("Accent seed", 0.16, 0.16, 0.08, 4.72, -2.32, PALETTE["tan_active"], y=2.6)


def build_brand_scene() -> None:
    group = new_empty("GROUP brand")
    icon_size = 1.45
    gap = 0.32
    wordmark_size = 1.22
    wordmark_width = measure_text("linloop", wordmark_size, FONT_HEAD, 0.96)
    total_width = icon_size + gap + wordmark_width
    start = -total_width / 2.0
    icon_x = start + icon_size / 2.0
    wordmark_x = start + icon_size + gap
    icon = add_icon_plane("Brand icon", icon_size, icon_x, 0.08)
    wordmark = add_text("Brand wordmark", "linloop", wordmark_size, wordmark_x, 0.08, PALETTE["ink"], font=FONT_HEAD, align="LEFT", tracking=0.96)
    kicker = add_text("Brand kicker", "产品介绍", 0.16, 0.0, 1.42, PALETTE["olive"], font=FONT_ZH, tracking=1.12)
    tagline = add_text("Brand tagline", "让英语与法语写作，更准确，也更自然。", 0.285, 0.0, -1.36, PALETTE["muted"], font=FONT_ZH)
    line = add_rrect("Brand line", 0.72, 0.025, 0.012, 0.0, -1.83, PALETTE["line"], y=-0.25)

    root_icon = new_empty("Brand icon root", (icon_x, 0.0, 0.08))
    parent_all([icon], root_icon)
    all_objects = [icon, wordmark, kicker, tagline, line, root_icon]
    parent_all(all_objects, group)
    animate_group_root(group, 1, 34, 66, 80, 0.16)

    key_object(root_icon, "scale", [(5, 0.78), (33, 1.0)], index=0)
    key_object(root_icon, "scale", [(5, 0.78), (33, 1.0)], index=2)
    key_object(root_icon, "rotation_euler", [(5, math.radians(-8.0)), (33, 0.0)], index=1)
    key_object(wordmark, "location", [(9, wordmark_x - 0.21), (34, wordmark_x)], index=0)

    key_alpha(icon, schedule(5, 28, 66, 80))
    key_alpha(wordmark, schedule(9, 33, 66, 80))
    key_alpha(kicker, schedule(20, 36, 67, 80))
    key_alpha(tagline, schedule(27, 44, 67, 80))
    key_alpha(line, schedule(38, 50, 68, 80))


def build_input_scene() -> None:
    group = new_empty("GROUP input")
    card_root = new_empty("Input card root", (0.0, 0.0, -0.20))

    kicker = add_text("Input kicker", "英语 · 法语", 0.16, 0.0, 2.72, PALETTE["olive"], font=FONT_ZH, tracking=1.12)
    headline = add_text("Input headline", "自然输入", 0.64, 0.0, 2.18, PALETTE["ink"], font=FONT_ZH_HEAD)

    card_left = -4.35
    card_top = 1.325
    card_bottom = -1.725
    card_objects = add_card("Input card", 0.0, -0.20, 8.7, 3.05, 0.28)
    card_objects.append(
        add_text("Draft label", "草稿", 0.15, card_left + 0.43, card_top - 0.34, PALETTE["muted"], font=FONT_ZH, align="LEFT", tracking=1.12, y=-0.26)
    )
    card_objects.extend(add_badge("Language badge", "英语", 3.38, card_top - 0.34, 1.46, font=FONT_ZH))

    sentence = "I have went to the station yesterday."
    sentence_size = 0.35
    sentence_x = card_left + 0.46
    sentence_z = 0.18
    sentence_width = measure_text(sentence, sentence_size, FONT_BODY)
    sentence_obj = add_text(
        "Draft sentence",
        sentence,
        sentence_size,
        sentence_x,
        sentence_z,
        PALETTE["ink"],
        align="LEFT",
        y=-0.32,
    )
    card_objects.append(sentence_obj)

    prefix_width = measure_text("I ", sentence_size, FONT_BODY)
    phrase_width = measure_text("have went", sentence_size, FONT_BODY)
    underline = add_rrect(
        "Draft underline",
        phrase_width,
        0.036,
        0.018,
        sentence_x + prefix_width + phrase_width / 2.0,
        sentence_z - 0.31,
        PALETTE["error"],
        y=-0.22,
    )

    divider = add_rrect("Input divider", 7.86, 0.012, 0.006, 0.0, -0.76, PALETTE["line"], y=-0.08)
    helper_text = add_text(
        "Input helper",
        "停顿片刻，查看两条清晰结果。",
        0.225,
        card_left + 0.46,
        -1.22,
        PALETTE["muted"],
        font=FONT_ZH,
        align="LEFT",
        y=-0.28,
    )
    hint_dot = add_rrect("Input dot", 0.10, 0.10, 0.05, 3.86, -1.22, PALETTE["tan_active"], y=-0.20)
    card_objects.extend([underline, divider, helper_text, hint_dot])

    mask_width = sentence_width + 0.14
    mask_right = sentence_x + sentence_width + 0.06
    mask_center_start = mask_right - mask_width / 2.0
    mask = add_rrect("Typing mask", mask_width, 0.56, 0.02, mask_center_start, sentence_z, PALETTE["paper"], y=-0.38)
    cursor = add_rrect("Text cursor", 0.036, 0.49, 0.018, sentence_x, sentence_z, PALETTE["ink"], y=-0.44)

    parent_all(card_objects + [mask, cursor], card_root)
    parent_all([kicker, headline, card_root], group)

    animate_group_root(group, 82, 100, 190, 202, 0.12)
    key_object(card_root, "location", [(82, -0.46), (112, -0.20)], index=2)
    key_object(card_root, "rotation_euler", [(82, math.radians(-1.6)), (112, 0.0)], index=1)
    key_object(card_root, "scale", [(82, 0.965), (112, 1.0)], index=0)
    key_object(card_root, "scale", [(82, 0.965), (112, 1.0)], index=2)

    key_object(mask, "location", [(108, mask_center_start), (164, mask_right)], index=0, linear=True)
    key_object(mask, "scale", [(108, 1.0), (164, 0.0001)], index=0, linear=True)
    key_object(cursor, "location", [(108, sentence_x), (164, sentence_x + sentence_width)], index=0, linear=True)

    base = schedule(82, 100, 190, 202)
    fade_objects([kicker, headline, *card_objects, mask], base)
    cursor_keys = [
        (82, 0.0),
        (108, 0.0),
        (110, 1.0),
        (119, 0.0),
        (127, 1.0),
        (136, 0.0),
        (144, 1.0),
        (153, 0.0),
        (161, 1.0),
        (168, 0.0),
        (171, 1.0),
        (178, 0.0),
        (202, 0.0),
    ]
    key_alpha(cursor, cursor_keys)
    key_alpha(underline, [(82, 0.0), (162, 0.0), (171, 1.0), (190, 1.0), (202, 0.0)])


def build_results_scene() -> None:
    group = new_empty("GROUP results")
    kicker = add_text("Results kicker", "语法 · 优化表达", 0.16, 0.0, 2.72, PALETTE["olive"], font=FONT_ZH, tracking=1.12)
    headline = add_text("Results headline", "一次停顿，两条清晰结果", 0.58, 0.0, 2.18, PALETTE["ink"], font=FONT_ZH_HEAD)

    card_width = 8.7
    card_height = 1.56
    card_left = -card_width / 2.0

    def make_result_card(label: str, sentence: str, badge: str, center_z: float, name: str, label_width: float):
        root = new_empty(f"{name} root", (0.0, 0.0, center_z))
        objects = add_card(name, 0.0, center_z, card_width, card_height, 0.26)
        objects.extend(add_check(f"{name} check", card_left + 0.52, center_z))
        objects.append(
            add_text(
                f"{name} label",
                label,
                0.15,
                card_left + 1.05,
                center_z + 0.43,
                PALETTE["muted"],
                font=FONT_ZH,
                align="LEFT",
                tracking=1.2,
                y=-0.26,
            )
        )
        objects.extend(add_badge(f"{name} badge", badge, 3.27, center_z + 0.43, label_width, font=FONT_ZH))
        objects.append(
            add_text(
                f"{name} sentence",
                sentence,
                0.33,
                card_left + 1.05,
                center_z - 0.18,
                PALETTE["ink"],
                align="LEFT",
                y=-0.32,
            )
        )
        parent_all(objects, root)
        return root, objects

    card1_root, card1_objects = make_result_card("语法", "I went to the station yesterday.", "已纠正", 0.68, "Grammar card", 1.38)
    card2_root, card2_objects = make_result_card("优化表达", "Yesterday, I went to the station.", "更自然", -1.10, "Refine card", 1.38)
    parent_all([kicker, headline, card1_root, card2_root], group)

    animate_group_root(group, 203, 219, 306, 319, 0.12)
    key_object(card1_root, "location", [(205, -0.05), (228, 0.0)], index=0)
    key_object(card1_root, "location", [(205, 0.34), (228, 0.68)], index=2)
    key_object(card1_root, "rotation_euler", [(205, math.radians(-2.2)), (228, 0.0)], index=1)
    key_object(card1_root, "scale", [(205, 0.96), (228, 1.0)], index=0)
    key_object(card1_root, "scale", [(205, 0.96), (228, 1.0)], index=2)
    key_object(card2_root, "location", [(221, 0.05), (245, 0.0)], index=0)
    key_object(card2_root, "location", [(221, -1.50), (245, -1.10)], index=2)
    key_object(card2_root, "rotation_euler", [(221, math.radians(2.2)), (245, 0.0)], index=1)
    key_object(card2_root, "scale", [(221, 0.96), (245, 1.0)], index=0)
    key_object(card2_root, "scale", [(221, 0.96), (245, 1.0)], index=2)

    fade_objects([kicker, headline], schedule(203, 217, 306, 319))
    fade_objects(card1_objects, schedule(205, 223, 306, 319))
    fade_objects(card2_objects, schedule(221, 239, 306, 319))


def build_language_scene() -> None:
    group = new_empty("GROUP language")
    selector_root = new_empty("Language selector root", (0.0, 0.0, 0.28))

    kicker = add_text("Language kicker", "自动识别语言", 0.16, 0.0, 2.68, PALETTE["olive"], font=FONT_ZH, tracking=1.12)
    headline = add_text("Language headline", "英语或法语，直接写", 0.60, 0.0, 2.13, PALETTE["ink"], font=FONT_ZH_HEAD)

    selector_objects = add_card("Language selector", 0.0, 0.28, 5.7, 1.30, 0.65)
    active_pill = add_rrect("Active language", 2.38, 0.92, 0.46, -1.37, 0.28, PALETTE["tan_active"], y=-0.06)
    english = add_text("English label", "English", 0.34, -1.37, 0.28, PALETTE["ink"], font=FONT_BODY, y=-0.31)
    french = add_text("French label", "Français", 0.34, 1.37, 0.28, PALETTE["ink"], font=FONT_BODY, y=-0.31)
    selector_objects.extend([active_pill, english, french])

    orbit_left = add_rrect("EN orbit", 1.08, 1.08, 0.54, -4.22, 0.28, PALETTE["wash"], y=0.12)
    orbit_right = add_rrect("FR orbit", 1.08, 1.08, 0.54, 4.22, 0.28, PALETTE["wash"], y=0.12)
    orbit_en = add_text("EN orbit label", "EN", 0.20, -4.22, 0.28, PALETTE["olive"], font=FONT_MONO, tracking=1.12)
    orbit_fr = add_text("FR orbit label", "FR", 0.20, 4.22, 0.28, PALETTE["olive"], font=FONT_MONO, tracking=1.12)
    subtitle = add_text(
        "Language subtitle",
        "Linloop 会根据你的输入自动识别语言。",
        0.275,
        0.0,
        -0.88,
        PALETTE["muted"],
        font=FONT_ZH,
    )

    parent_all(selector_objects, selector_root)
    parent_all([kicker, headline, selector_root, orbit_left, orbit_right, orbit_en, orbit_fr, subtitle], group)
    animate_group_root(group, 320, 336, 410, 423, 0.12)

    key_object(selector_root, "location", [(320, -0.02), (346, 0.28)], index=2)
    key_object(selector_root, "scale", [(320, 0.96), (346, 1.0)], index=0)
    key_object(selector_root, "scale", [(320, 0.96), (346, 1.0)], index=2)
    key_object(active_pill, "location", [(352, -1.37), (372, 1.37)], index=0)
    key_object(active_pill, "scale", [(352, 1.0), (362, 0.94), (372, 1.0)], index=0)

    fade_objects([kicker, headline], schedule(320, 336, 410, 423))
    fade_objects(selector_objects, schedule(322, 338, 410, 423))
    fade_objects([orbit_left, orbit_right, orbit_en, orbit_fr], schedule(330, 346, 410, 423))
    fade_objects([subtitle], schedule(338, 354, 410, 423))


def build_local_scene() -> None:
    group = new_empty("GROUP local")
    kicker = add_text("Local kicker", "你的 Mac 上运行本地 AI", 0.16, 0.0, 2.72, PALETTE["olive"], font=FONT_ZH, tracking=1.08)
    headline = add_text("Local headline", "本地模型，更少干扰", 0.59, 0.0, 2.18, PALETTE["ink"], font=FONT_ZH_HEAD)
    subtitle = add_text("Local subtitle", "语法与优化表达在你的 Mac 上运行。", 0.265, 0.0, 1.57, PALETTE["muted"], font=FONT_ZH)

    def make_feature_card(number: str, title: str, detail: str, center_x: float, name: str):
        root = new_empty(f"{name} root", (center_x, 0.0, -0.34))
        objects = add_card(name, center_x, -0.34, 4.18, 1.96, 0.27)
        objects.append(
            add_text(f"{name} number", number, 0.14, center_x - 1.62, 0.44, PALETTE["olive"], font=FONT_MONO, align="LEFT", tracking=1.12, y=-0.26)
        )
        objects.append(
            add_text(f"{name} title", title, 0.42, center_x, -0.12, PALETTE["ink"], font=FONT_ZH_HEAD, y=-0.31)
        )
        objects.append(
            add_text(f"{name} detail", detail, 0.235, center_x, -0.59, PALETTE["muted"], font=FONT_ZH, y=-0.28)
        )
        objects.append(add_rrect(f"{name} rule", 0.62, 0.028, 0.014, center_x, -0.96, PALETTE["line"], y=-0.20))
        parent_all(objects, root)
        return root, objects

    card1_root, card1_objects = make_feature_card("01", "语法", "清晰纠错", -2.22, "Grammar feature")
    card2_root, card2_objects = make_feature_card("02", "优化表达", "自然改写", 2.22, "Refine feature")
    pill = add_rrect("Ollama pill", 2.58, 0.44, 0.22, 0.0, -1.94, PALETTE["tan"], y=-0.04)
    pill_text = add_text("Ollama pill text", "由 OLLAMA 驱动", 0.125, 0.0, -1.94, PALETTE["olive"], font=FONT_ZH, tracking=1.06, y=-0.28)

    parent_all([kicker, headline, subtitle, card1_root, card2_root, pill, pill_text], group)
    animate_group_root(group, 424, 440, 504, 517, 0.12)

    key_object(card1_root, "location", [(436, -0.72), (460, -0.34)], index=2)
    key_object(card1_root, "location", [(436, -2.34), (460, -2.22)], index=0)
    key_object(card1_root, "rotation_euler", [(436, math.radians(-2.0)), (460, 0.0)], index=1)
    key_object(card1_root, "scale", [(436, 0.95), (460, 1.0)], index=0)
    key_object(card1_root, "scale", [(436, 0.95), (460, 1.0)], index=2)
    key_object(card2_root, "location", [(450, -0.72), (474, -0.34)], index=2)
    key_object(card2_root, "location", [(450, 2.34), (474, 2.22)], index=0)
    key_object(card2_root, "rotation_euler", [(450, math.radians(2.0)), (474, 0.0)], index=1)
    key_object(card2_root, "scale", [(450, 0.95), (474, 1.0)], index=0)
    key_object(card2_root, "scale", [(450, 0.95), (474, 1.0)], index=2)

    fade_objects([kicker, headline], schedule(424, 440, 504, 517))
    fade_objects([subtitle], schedule(432, 448, 504, 517))
    fade_objects(card1_objects, schedule(436, 454, 504, 517))
    fade_objects(card2_objects, schedule(450, 468, 504, 517))
    fade_objects([pill, pill_text], schedule(462, 478, 504, 517))


def build_end_scene() -> list[bpy.types.Object]:
    group = new_empty("GROUP end")
    icon_size = 1.58
    gap = 0.34
    wordmark_size = 1.34
    wordmark_width = measure_text("linloop", wordmark_size, FONT_HEAD, 0.96)
    total_width = icon_size + gap + wordmark_width
    start = -total_width / 2.0
    icon_x = start + icon_size / 2.0
    wordmark_x = start + icon_size + gap
    brand_z = 0.38

    icon_root = new_empty("End icon root", (icon_x, 0.0, brand_z))
    icon_shadow_objects = add_shadow("End icon shadow", icon_size * 0.92, icon_size * 0.92, 0.28, icon_x, brand_z, -0.25, layers=4)
    icon = add_icon_plane("End icon", icon_size, icon_x, brand_z, y=-0.34)
    parent_all(icon_shadow_objects + [icon], icon_root)

    kicker = add_text("End kicker", "LINLOOP · MAC 版", 0.16, 0.0, 1.56, PALETTE["olive"], font=FONT_ZH, tracking=1.12)
    wordmark = add_text("End wordmark", "linloop", wordmark_size, wordmark_x, brand_z, PALETTE["ink"], font=FONT_HEAD, align="LEFT", tracking=0.96)
    tagline = add_text("End tagline", "更自信地写作", 0.46, 0.0, -0.88, PALETTE["ink"], font=FONT_ZH_HEAD)
    line = add_rrect("End line", 0.86, 0.025, 0.012, 0.0, -1.42, PALETTE["line"], y=-0.25)
    footer = add_text(
        "End footer",
        "macOS 14+   ·   英语 + 法语   ·   语法 + 优化表达",
        0.19,
        0.0,
        -1.78,
        PALETTE["muted"],
        font=FONT_ZH,
        tracking=1.0,
    )

    parent_all([icon_root, kicker, wordmark, tagline, line, footer], group)
    key_object(icon_root, "scale", [(520, 0.78), (548, 1.0)], index=0)
    key_object(icon_root, "scale", [(520, 0.78), (548, 1.0)], index=2)
    key_object(icon_root, "rotation_euler", [(520, math.radians(-7.0)), (548, 0.0)], index=1)
    key_object(wordmark, "location", [(526, wordmark_x + 0.22), (552, wordmark_x)], index=0)

    key_alpha(kicker, schedule(532, 549))
    key_alpha(icon, schedule(520, 544))
    fade_objects(icon_shadow_objects, schedule(520, 546))
    key_alpha(wordmark, schedule(526, 551))
    key_alpha(tagline, schedule(538, 556))
    key_alpha(line, schedule(545, 561))
    key_alpha(footer, schedule(550, 566))
    return [group, icon_root]


def build_scene() -> bpy.types.Scene:
    scene = setup_scene()
    build_background()
    build_brand_scene()
    build_input_scene()
    build_results_scene()
    build_language_scene()
    build_local_scene()
    build_end_scene()
    scene.frame_set(1)
    return scene


def render_previews(scene: bpy.types.Scene, frames: list[int]) -> None:
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    scene.render.image_settings.media_type = "IMAGE"
    scene.render.image_settings.file_format = "PNG"
    scene.render.resolution_percentage = 50
    for frame in frames:
        scene.frame_set(frame)
        scene.render.filepath = str(PREVIEW_DIR / f"frame-{frame:04d}.png")
        bpy.ops.render.render(write_still=True)


def render_video(scene: bpy.types.Scene) -> None:
    scene.render.resolution_percentage = 100
    scene.render.image_settings.media_type = "VIDEO"
    scene.render.image_settings.file_format = "FFMPEG"
    scene.render.filepath = str(VIDEO_PATH)
    bpy.ops.render.render(animation=True)


def main() -> None:
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    scene = build_scene()
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND_PATH))
    print(f"Saved {BLEND_PATH}")

    preview_frames = [64, 74, 180, 196, 246, 314, 376, 418, 492, 511, 526, 650]
    if "--preview" in args:
        render_previews(scene, preview_frames)
        print(f"Saved previews to {PREVIEW_DIR}")
    if "--render" in args:
        render_video(scene)
        print(f"Saved video to {VIDEO_PATH}")


if __name__ == "__main__":
    main()
