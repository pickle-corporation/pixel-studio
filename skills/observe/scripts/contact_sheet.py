"""Build a labeled overview from the extracted PNGs using stock FFmpeg."""
import math
import struct
import subprocess

# Five-bit rows keep labels portable on FFmpeg builds without drawtext or fonts.
GLYPHS = {
    "0": (14, 17, 19, 21, 25, 17, 14),
    "1": (4, 12, 4, 4, 4, 4, 14),
    "2": (14, 17, 1, 2, 4, 8, 31),
    "3": (30, 1, 1, 14, 1, 1, 30),
    "4": (2, 6, 10, 18, 31, 2, 2),
    "5": (31, 16, 16, 30, 1, 1, 30),
    "6": (14, 16, 16, 30, 17, 17, 14),
    "7": (31, 1, 2, 4, 8, 8, 8),
    "8": (14, 17, 17, 14, 17, 17, 14),
    "9": (14, 17, 17, 15, 1, 1, 14),
    ":": (0, 0, 4, 0, 4, 0, 0),
    ".": (0, 0, 0, 0, 0, 0, 4),
    "#": (10, 10, 31, 10, 31, 10, 10),
}
BAR = 32


def label(width, index, seconds):
    hours, remainder = divmod(round(seconds * 1000), 3600000)
    minutes, remainder = divmod(remainder, 60000)
    secs, millis = divmod(remainder, 1000)
    time = f"{hours:02}:{minutes:02}:{secs:02}.{millis:03}"
    strip = bytearray(bytes.fromhex("16212e") * width * BAR)
    for text, left, color in [(f"#{index:03}", 10, "62e1c4"),
                              (time, width - 10 - 12 * len(time), "f2f6fc")]:
        ink = bytes.fromhex(color) * 2
        for i, char in enumerate(text):
            for row, bits in enumerate(GLYPHS[char]):
                for col in range(5):
                    if bits & (16 >> col):
                        x = left + 12 * i + 2 * col
                        for y in (9 + 2 * row, 10 + 2 * row):
                            pos = 3 * (width * y + x)
                            strip[pos:pos + 6] = ink
    return strip


def make_contact_sheet(out, frames):
    with (out / frames[0]["file"]).open("rb") as png:
        png.seek(16)
        w, h = struct.unpack(">II", png.read(8))
    width = 256 if w < h else 320
    height = max(2, min(384, round(width * h / w)))
    count = len(frames)
    cols = min(4, math.ceil(math.sqrt(count)))
    rows = math.ceil(count / cols)
    labels = b"".join(label(width, i, frame["actual_seconds"])
                      for i, frame in enumerate(frames, 1))
    grid = (
        f"[0:v]scale={width}:{height}:force_original_aspect_ratio=decrease,"
        f"pad={width}:{height}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=rgb24[thumb];"
        f"[thumb][1:v]vstack=shortest=1,"
        f"tile={cols}x{rows}:nb_frames={count}:padding=8:margin=8:color=0x0b121a"
    )
    name = "contact-sheet.png"
    result = subprocess.run([
        "ffmpeg", "-v", "error", "-n", "-nostdin", "-protocol_whitelist", "file",
        "-framerate", "1", "-start_number", "1", "-i", "frame-%03d.png",
        "-f", "rawvideo", "-pixel_format", "rgb24", "-video_size", f"{width}x{BAR}",
        "-framerate", "1", "-i", "pipe:0", "-filter_complex", grid,
        "-frames:v", "1", "-update", "1", name,
    ], cwd=out, input=labels, stderr=subprocess.PIPE, timeout=120)
    if result.returncode or not (out / name).is_file():
        raise RuntimeError("Contact sheet failed. " + result.stderr[-1800:].decode(errors="replace"))
    return name
