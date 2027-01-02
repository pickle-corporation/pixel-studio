#!/usr/bin/env python3
"""Extract time-indexed visual evidence from an authorized local video."""
import argparse
from bisect import bisect_left, bisect_right
from dataclasses import dataclass
from fractions import Fraction
import json
import math
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory

from contact_sheet import make_contact_sheet

EXTENSIONS = {".mp4", ".mov", ".m4v", ".webm", ".mkv", ".avi", ".mpeg", ".mpg", ".ts"}
MAX_FRAMES = 120
PTS = re.compile(r"\bn:\s*0\s+pts:\s*(-?\d+)\s+pts_time:")

def run(command, timeout):
    result = subprocess.run(command, capture_output=True, text=True, timeout=timeout)
    if result.returncode:
        raise RuntimeError(f"{Path(command[0]).name} failed: {result.stderr[-1800:]}")
    return result

@dataclass
class Timeline:
    pts: list
    keyframes: list
    tick: Fraction
    duration: float
    file_start: float

    def seconds(self, pts):
        return float((pts - self.pts[0]) * self.tick)

    def seek(self, pts):
        index = bisect_right(self.keyframes, pts) - 1
        if index < 0 or self.keyframes[index] == self.pts[0]:
            return 0
        return float(self.keyframes[index] * self.tick) - self.file_start - 0.000001

def video_timeline(source, stream, file_start):
    tick = Fraction(stream["time_base"])
    packets = run([
        "ffprobe", "-v", "error", "-protocol_whitelist", "file,pipe",
        "-select_streams", "V:0", "-show_entries", "packet=pts,duration,flags",
        "-of", "csv=p=0", str(source),
    ], 90).stdout
    lengths = {}
    keyframes = []
    for row in packets.splitlines():
        fields = row.split(",")
        if len(fields) >= 3 and fields[0] != "N/A" and "D" not in fields[2]:
            lengths[int(fields[0])] = int(fields[1]) if fields[1].isdigit() else 0
            if "K" in fields[2]:
                keyframes.append(int(fields[0]))
    if not lengths:
        raise ValueError("No video presentation timestamps found.")
    pts = sorted(lengths)
    origin = pts[0]
    last = pts[-1] - origin
    duration = int(stream.get("duration_ts") or 0)
    if duration <= last:
        tail = lengths[pts[-1]] or (pts[-1] - pts[-2] if len(pts) > 1 else 1)
        duration = last + tail
    return Timeline(pts, sorted(keyframes), tick, float(duration * tick), file_start)

def select_frames(timeline, start, end, times, count):
    seconds = [timeline.seconds(p) for p in timeline.pts]
    lo = bisect_left(seconds, start)
    hi = bisect_left(seconds, end)
    if lo == hi:
        raise ValueError(f"No video frame starts in [{start}, {end}) seconds.")
    if count is not None:
        count = min(count, hi - lo)
        times = [start + (end - start) * (i + 0.5) / count for i in range(count)]
    selected = {}
    for i, target in enumerate(times):
        index = bisect_left(seconds, target, lo, hi)
        if index == hi or (index > lo and target - seconds[index - 1] <= seconds[index] - target):
            index -= 1
        if count is not None:
            # Leave one distinct frame for each remaining sample.
            index = min(index, hi - (count - i))
            lo = index + 1
        selected.setdefault(timeline.pts[index], []).append(target)
    return selected

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("video", type=Path)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--start", type=float)
    parser.add_argument("--end", type=float)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--count", type=int)
    modes.add_argument("--step", type=float)
    modes.add_argument("--at", type=float, action="append")
    parser.add_argument("--max-width", type=int)
    args = parser.parse_args()
    source = args.video.resolve(strict=True)
    if not source.is_file() or source.suffix.lower() not in EXTENSIONS:
        raise ValueError("Provide a regular, supported local video file.")
    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(tool):
            raise RuntimeError(f"Missing dependency: {tool}. No automatic installation.")
    info = json.loads(run([
        "ffprobe", "-v", "error", "-protocol_whitelist", "file,pipe",
        "-select_streams", "V:0", "-show_streams", "-show_format",
        "-of", "json", str(source),
    ], 30).stdout)
    streams = info.get("streams", [])
    if not streams:
        raise ValueError("No real video stream found.")
    stream = streams[0]
    file_start = float(info.get("format", {}).get("start_time", 0))
    timeline = video_timeline(source, stream, file_start)
    duration = timeline.duration
    if args.max_width is not None and not 64 <= args.max_width <= 8192:
        raise ValueError("--max-width must be between 64 and 8192.")
    start = 0.0 if args.start is None else args.start
    end = duration if args.end is None else args.end
    if not (math.isfinite(start) and math.isfinite(end) and 0 <= start < end <= duration):
        raise ValueError("Require 0 <= start < end <= source duration.")
    count = None
    times = []
    if args.at is not None:
        if args.start is not None or args.end is not None:
            raise ValueError("--at cannot be combined with --start or --end.")
        times = sorted(set(args.at))
    elif args.step is not None:
        if not math.isfinite(args.step) or args.step <= 0:
            raise ValueError("--step must be finite and positive.")
        ratio = (end - start) / args.step
        if not math.isfinite(ratio) or ratio > MAX_FRAMES:
            raise ValueError("Too many frames; choose a shorter range or larger step.")
        times = [start + i * args.step for i in range(math.ceil(ratio))
                 if start + i * args.step < end]
    else:
        count = 12 if args.count is None else args.count
        if not 1 <= count <= MAX_FRAMES:
            raise ValueError("Require 1 to 120 frames.")
    if count is None and (not 1 <= len(times) <= MAX_FRAMES or
                          not all(math.isfinite(t) and 0 <= t < duration for t in times)):
        raise ValueError("Require 1 to 120 valid timestamps within the source.")
    selected = select_frames(timeline, start, end, times, count)
    out = args.out.absolute()
    if out.exists() or out.is_symlink():
        raise ValueError(f"Output directory already exists: {out}")
    out.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=out.parent) as tmp:
        stage = Path(tmp) / "evidence"
        stage.mkdir()
        write_output(stage, source, stream, timeline, selected, args.max_width)
        stage.rename(out)
    print(f"Extracted {len(selected)} frames: {out / 'manifest.json'}")

def write_output(out, source, stream, timeline, selected, max_width):
    frames = []
    for idx, (pts, targets) in enumerate(selected.items(), 1):
        name = f"frame-{idx:03}.png"
        actual = timeline.seconds(pts)
        seek = timeline.seek(pts)
        filters = f"select='eq(pts,{pts})',showinfo"
        if max_width:
            filters += f",scale=w='min(iw,{max_width})':h=-1:flags=neighbor"
        result = run([
            "ffmpeg", "-hide_banner", "-nostdin", "-loglevel", "info", "-n",
            "-protocol_whitelist", "file,pipe", "-copyts",
            *(["-ss", f"{seek:.9f}"] if seek > 0 else []),
            "-i", str(source), "-map", "0:V:0", "-an", "-sn", "-dn",
            "-vf", filters, "-frames:v", "1", "-threads", "1", str(out / name),
        ], 90)
        match = PTS.search(result.stderr)
        if not match or int(match[1]) != pts or not (out / name).stat().st_size:
            raise RuntimeError(f"No verified video frame at {actual:.9f}s.")
        frames.append({
            "file": name, "requested_seconds": targets[0],
            "requested_times_seconds": targets, "source_pts": pts, "actual_seconds": actual,
            "decoded_relative_pts_seconds": actual - targets[0],
            "estimated_source_seconds": actual,
        })
    manifest = {
        "contact_sheet": make_contact_sheet(out, frames),
        "source": str(source), "source_bytes": source.stat().st_size,
        "duration_seconds": timeline.duration,
        "video": {key: stream.get(key) for key in ("index", "codec_name", "width", "height", "avg_frame_rate", "time_base", "start_time")},
        "max_width": max_width, "origin_pts": timeline.pts[0],
        "timestamp_basis": "Decoded frame PTS relative to first video PTS, in seconds",
        "frames": frames,
    }
    (out / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")

if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, RuntimeError, subprocess.TimeoutExpired) as exc:
        print(f"Observe: {exc}", file=sys.stderr)
        sys.exit(1)
