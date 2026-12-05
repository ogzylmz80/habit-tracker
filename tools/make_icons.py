"""Erzeugt die App-Icons (PNG) ohne externe Bibliotheken.

Aufruf: python3 tools/make_icons.py   (aus dem Ordner habit-tracker)
"""
import math
import os
import struct
import zlib

PAPER = (246, 241, 228)
INK = (31, 28, 24)
RED = (224, 49, 43)


def seg_dist(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


def blend(c1, c2, a):
    return tuple(round(c1[i] * (1 - a) + c2[i] * a) for i in range(3))


def render(size, scale):
    """scale: Anteil der Fläche, den das Motiv einnimmt (kleiner für maskable)."""
    s = size
    c = s / 2
    r = s * scale / 2
    # Zwei Striche eines X
    l1 = (c - r * 0.62, c - r * 0.68, c + r * 0.62, c + r * 0.68)
    l2 = (c + r * 0.60, c - r * 0.70, c - r * 0.58, c + r * 0.66)
    w = r * 0.13
    dot = (c + r * 0.78, c - r * 0.80, r * 0.17)
    rows = []
    for y in range(s):
        row = bytearray([0])
        for x in range(s):
            px, py = x + 0.5, y + 0.5
            col = PAPER
            d = min(seg_dist(px, py, *l1), seg_dist(px, py, *l2))
            a = max(0.0, min(1.0, w - d + 0.5))
            if a > 0:
                col = blend(col, INK, a)
            dd = math.hypot(px - dot[0], py - dot[1]) - dot[2]
            a = max(0.0, min(1.0, 0.5 - dd))
            if a > 0:
                col = blend(col, RED, a)
            row += bytes(col)
        rows.append(bytes(row))
    return b"".join(rows)


def png(size, raw):
    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    return (b"\x89PNG\r\n\x1a\n"
            + chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9))
            + chunk(b"IEND", b""))


def main():
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "icons")
    os.makedirs(out, exist_ok=True)
    for name, size, scale in [("icon-192.png", 192, 0.78), ("icon-512.png", 512, 0.78),
                              ("icon-maskable-512.png", 512, 0.58)]:
        with open(os.path.join(out, name), "wb") as f:
            f.write(png(size, render(size, scale)))
        print("geschrieben:", name)


if __name__ == "__main__":
    main()
