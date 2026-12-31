"""Run the SpriteKiln CPU renderer with a rigid two-piece articulated model."""

import json
import sys
import numpy as np
from spritekiln import render, sdf, pixelize, fast

m = json.load(sys.stdin)
unit = 32


def convert(pt):
    return np.array([pt[0], pt[2], pt[1]], float) / unit


pivot = convert(m["hinge"])
cam = render.Camera(
    size=m["size"],
    scale=1 / unit,
    pitch=30,
    center=(0, (m["origin"][1] - m["size"] / 2) / np.cos(np.pi / 6) / unit, 0),
    supersample=2,
)
light = render.Light(
    dir=(-0.55, 1, 0.46), ambient=0.17, shadows=True, ao=True, rim_strength=0.20
)
materials = {}
for n, h in m["colors"].items():
    base = np.array(pixelize.hx(h))
    tones = [
        (0.53, [6, 4, 19]),
        (0.69, [4, 3, 14]),
        (0.88, [2, 1, 7]),
        (1, [0, 0, 0]),
        (1.13, [6, 3, 0]),
    ]
    colors = [
        "#" + bytes(np.clip(base * v + b, 0, 255).astype("uint8")).hex()
        for v, b in tones
    ]
    materials[n] = dict(
        colors=colors,
        outline=True,
        line_color="#19172e",
        emissive=False,
        band=None,
        bands=None,
        gamma=1,
        line_band=1,
    )
parts = m["parts"]


def build(angle):
    groups = []
    for i, b in enumerate(reversed(m["blocks"])):
        a, c = convert(b["lo"]), convert(b["hi"])
        R = sdf.rot_x(-np.radians(angle)) if b["part"] == m.get("moving") else np.eye(3)
        center = pivot + R @ ((a + c) * 0.5 - pivot)
        half = (c - a) * 0.5
        # Depth bias orders overlapping decorative inlays.
        primitive = sdf.box(
            center,
            half + (len(m["blocks"]) - i) * 0.000010,
            R,
            round_=min(0.010, half.min() * 0.52),
        )
        groups.append(sdf.Group(b["part"], b["color"], [primitive], line=False))
    return groups


def frame(groups, d):
    scene = render.Scene(groups, yaw=np.radians(45 * d))
    s = fast.render(scene, cam, light)
    gb = render.to_gbuffer(s, len(groups), cam)
    val = render.shade(gb, cam, light)
    img = pixelize.compose(
        gb.gid,
        val,
        gb.depth,
        groups,
        materials,
        ndh=render.facing(gb, cam, light),
        normal=gb.normal,
        cam=cam,
        light_dir=light.L,
    )
    ids = np.array([1 + parts.index(g.name) for g in groups] + [0], dtype=np.uint8)[
        gb.gid
    ]
    sys.stdout.buffer.write(img.tobytes() + ids.tobytes())


for opening in m["steps"]:
    groups = build(opening)
    for direction in range(8):
        frame(groups, direction)
