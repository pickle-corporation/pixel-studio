"""Bake a character into a local, portable Pixel Studio motion pack."""

import json
import math
import os
import re
from pathlib import Path

import numpy as np
import spritekiln
import yaml
from PIL import Image
from spritekiln import backend, pipeline, qa


def require(ok, message):
    if not ok:
        raise ValueError(message)


def masks(spec, env, yaw, owner, outline, rgba):
    # Recover the winning surface of each ray, including subpixel occlusions.
    env = dict(env, yaw=float(yaw), dir=pipeline.specmod.direction_name(yaw))
    buf, groups, _, _ = pipeline.render_buffers(spec, env, yaw)
    lookup = [owner[g.name.split(":")[0]] for g in groups]
    lookup.append(outline)
    ids = np.array(lookup, dtype=np.uint8)[np.where(buf.gid >= 0, buf.gid, -1)]
    ids[rgba[:, :, 3] == 0] = 0
    return ids


def render(config, raw, outfit, target):
    rig = config["rig"]
    dropped = {
        part
        for layer in rig["layers"]
        if layer["id"] in outfit["remove"]
        for part in layer["parts"]
    }
    model = dict(raw, parts={k: v for k, v in raw["parts"].items() if k not in dropped})
    model["palette"] = "colors.yaml"
    spec_path = target / (outfit["id"] + ".yaml")
    spec_path.write_text(yaml.safe_dump(model, sort_keys=False), encoding="utf8")
    jobs = max(1, min(int(os.environ.get("PIXEL_JOBS", "4")), 8))
    spec, actions, directions, rendered = pipeline.render_all(
        str(spec_path), jobs=jobs, anims=[a["id"] for a in rig["actions"]]
    )
    require(len(directions) == 8, "Eight independent directions required")
    report = qa.check(spec, actions, directions, rendered)
    require(not report["errors"], str(report["errors"]))
    size, columns = spec["size"], rig["columns"]
    rows = math.ceil(len(rendered) / columns)
    require(size * size * rows * columns <= 33554432, "Atlas exceeds the PNG limit")
    sheet = np.zeros((size * rows, size * columns, 4), dtype=np.uint8)
    mask = np.zeros_like(sheet)
    layers = {
        part: i for i, layer in enumerate(rig["layers"], 1) for part in layer["parts"]
    }
    outline = next(
        i for i, layer in enumerate(rig["layers"], 1) if layer["id"] == "outline"
    )
    camera = pipeline.Camera.from_spec(spec)
    pivot = [round(float(x), 2) for x in camera.project([0.0, 0.0, 0.0])]
    ground = math.sin(math.radians(spec["camera"]["pitch"]))
    index, clips = 0, []
    rename = {v: k for k, v in rig["markers"].items()}
    for action in rig["actions"]:
        name = action["id"]
        for d, yaw in directions:
            poses = pipeline.frames_of(spec, name, yaw)
            frames = []
            for i, (env, _, _) in enumerate(poses):
                frame = rendered[name, d, i]
                x, y = index % columns * size, index // columns * size
                index += 1
                sheet[y : y + size, x : x + size] = frame.img
                mask[y : y + size, x : x + size, 0] = masks(
                    spec, env, yaw, layers, outline, frame.img
                )
                mask[y : y + size, x : x + size, 3] = frame.img[:, :, 3]
                pts, depth = {}, {}
                for key, pos in frame.sockets.items():
                    if pos is None:
                        continue
                    label = rename.get(key, key)
                    pts[label] = [round(pos[j] + pivot[j], 3) for j in (0, 1)]
                    depth[label] = pos[2]
                travel = action.get("stride", 0) * i / len(poses)
                root = [
                    round(travel * math.sin(math.radians(yaw)), 6),
                    round(travel * ground * math.cos(math.radians(yaw)), 6),
                ]
                contacts = [
                    k for k, times in action.get("contacts", {}).items() if i in times
                ]
                frames.append(
                    {
                        "x": x,
                        "y": y,
                        "ms": int(frame.ms),
                        "pivot": pivot,
                        "points": pts,
                        "depth": depth,
                        "events": frame.events,
                        "contacts": contacts,
                        "root": root,
                    }
                )
            clips.append(
                {
                    "id": name + "_" + d,
                    "action": name,
                    "direction": d,
                    "loop": action["loop"],
                    "frames": frames,
                }
            )
    key = outfit["id"]
    Image.fromarray(sheet).save(target / (key + ".png"))
    Image.fromarray(mask).save(target / (key + "-parts.png"))
    print(
        key, len(rendered), "frames,", len(report["warnings"]), "warnings", flush=True
    )
    return clips, report["warnings"]


def main():
    require(spritekiln.__version__ == "0.4.0", "Expected SpriteKiln 0.4.0")
    backend.use("numpy")
    target = Path.cwd()
    cfg = json.loads((target / "character.json").read_text(encoding="utf8"))
    raw = yaml.safe_load((target / "model.yaml").read_text(encoding="utf8"))
    require(re.fullmatch(r"[A-Za-z0-9_-]+", raw["name"]), "Invalid rig name")
    require(
        raw["size"] == cfg["size"][0] and raw["kind"] == "character",
        "Wrong rig dimensions or kind",
    )
    require(
        not raw.get("extends")
        and all(k.get("kit") in ("head", "hair") for k in raw.get("use", [])),
        "Use a standalone rig with built-in head and hair kits",
    )
    motion = {
        "engine": "spritekiln",
        "version": spritekiln.__version__,
        "backend": backend.name(),
        "warnings": {},
    }
    for outfit in cfg["rig"]["outfits"]:
        clips, warnings = render(cfg, raw, outfit, target)
        if "clips" in motion:
            require(motion["clips"] == clips, "Equipment changed the rig motion")
        else:
            motion["clips"] = clips
        motion["warnings"][outfit["id"]] = warnings
    (target / "motion.json").write_text(
        json.dumps(motion, separators=(",", ":"), ensure_ascii=False) + "\n",
        encoding="utf8",
    )


if __name__ == "__main__":
    main()
