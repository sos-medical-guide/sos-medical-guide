#!/usr/bin/env python3
"""用 Python 标准库生成简易医疗十字图标 PNG，不依赖任何第三方库。"""

import struct
import zlib
from pathlib import Path

OUT_DIR = Path(__file__).resolve().parent.parent / "icons"


def make_chunk(tag, payload):
    body = tag + payload
    return struct.pack(">I", len(payload)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)


def rounded(x, y, size, radius):
    far = size - radius - 1
    if x < radius and y < radius:
        return (x - radius) ** 2 + (y - radius) ** 2 <= radius ** 2
    if x > far and y < radius:
        return (x - far) ** 2 + (y - radius) ** 2 <= radius ** 2
    if x < radius and y > far:
        return (x - radius) ** 2 + (y - far) ** 2 <= radius ** 2
    if x > far and y > far:
        return (x - far) ** 2 + (y - far) ** 2 <= radius ** 2
    return True


def draw(size):
    background = (0xB0, 0x2A, 0x1C, 0xFF)
    white = (0xFF, 0xFF, 0xFF, 0xFF)
    clear = (0, 0, 0, 0)
    radius = size // 5
    bar = size // 8
    arm = size * 3 // 10
    mid = size // 2
    rows = []
    for y in range(size):
        line = bytearray(b"\x00")
        for x in range(size):
            if not rounded(x, y, size, radius):
                pixel = clear
            elif (abs(x - mid) <= arm and abs(y - mid) <= bar) or (
                abs(y - mid) <= arm and abs(x - mid) <= bar
            ):
                pixel = white
            else:
                pixel = background
            line.extend(pixel)
        rows.append(bytes(line))
    return b"".join(rows)


def write_png(size, path):
    raw = draw(size)
    header = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    data = b"\x89PNG\r\n\x1a\n"
    data += make_chunk(b"IHDR", header)
    data += make_chunk(b"IDAT", zlib.compress(raw, 9))
    data += make_chunk(b"IEND", b"")
    path.write_bytes(data)


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    write_png(192, OUT_DIR / "icon-192.png")
    write_png(512, OUT_DIR / "icon-512.png")
    print("已生成图标：", OUT_DIR)


if __name__ == "__main__":
    main()
