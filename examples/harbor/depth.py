"""Bake Marlow's visible surfaces in front of the vertical plane through his palm."""

import json
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from spritekiln import backend, pipeline
from spritekiln.render import camera_rays


def occlusion(spec, env, yaw, pose):
    env = dict(env, yaw=float(yaw), dir=pipeline.specmod.direction_name(yaw))
    buf, _, bones, cam = pipeline.render_buffers(spec, env, yaw)
    palm = pipeline.socket_points(spec, env, bones)["palm"]
    point = pipeline.rot_y(np.radians(yaw)) @ palm
    if not np.allclose(cam.project(point), pose, atol=0.02):
        raise ValueError("Hand disagrees with the baked motion pack")

    # Compare world Z, not ray distance: at this camera pitch each row starts
    # at a different depth. Empty samples must never occlude the lantern.
    n, k = cam.size, cam.ss
    origins = camera_rays(cam)[:, 2].reshape(n, k, n, k).mean(axis=(1, 3))
    z = np.where(buf.gid >= 0, origins + cam.D[2] * buf.depth, -np.inf)
    # The ink outline has no geometry. Borrow the nearest adjacent surface
    # only there; refresh.mjs clips these candidates to the final sprite alpha.
    padded = np.pad(z, 1, constant_values=-np.inf)
    neighbors = np.lib.stride_tricks.sliding_window_view(padded, (3, 3))
    front = np.where(buf.gid >= 0, z, neighbors.max(axis=(2, 3))) > point[2]
    x, y = (int(v + 0.5) for v in pose)
    return [sum(1 << c for c in range(9)
                if 0 <= x+c-4 < n and 0 <= y+r+1 < n and front[y+r+1, x+c-4])
            for r in range(11)]


backend.use("numpy")
rig = Path(__file__).resolve().parents[1] / "marlow/sources/rigs/Marlow.yaml"
spec = pipeline.get_spec(str(rig))
masks = {}
with TemporaryDirectory() as temp:
    spec["_dir"] = temp
    for clip, poses in json.load(sys.stdin).items():
        action, direction = clip.split("_")
        yaw = dict(spec["directions"])[direction]
        frames = pipeline.frames_of(spec, action, yaw)
        masks[clip] = [occlusion(spec, env, yaw, pose)
                       for (env, _, _), pose in zip(frames, poses, strict=True)]
json.dump(masks, sys.stdout)
