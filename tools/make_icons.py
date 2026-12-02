"""Genera los íconos PNG del juego por código (sin librerías externas)."""
import math, struct, zlib, sys, os

def smooth(e0, e1, x):
    t = min(1.0, max(0.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)

def sd_ellipse(px, py, cx, cy, rx, ry, rot=0.0):
    dx, dy = px - cx, py - cy
    c, s = math.cos(-rot), math.sin(-rot)
    x, y = dx * c - dy * s, dx * s + dy * c
    k = math.hypot(x / rx, y / ry)
    return (k - 1.0) * min(rx, ry)

def sd_poly(px, py, pts):
    d = 1e9
    inside = False
    n = len(pts)
    for i in range(n):
        ax, ay = pts[i]; bx, by = pts[(i + 1) % n]
        ex, ey = bx - ax, by - ay
        wx, wy = px - ax, py - ay
        t = max(0.0, min(1.0, (wx * ex + wy * ey) / (ex * ex + ey * ey)))
        d = min(d, math.hypot(wx - ex * t, wy - ey * t))
        if (ay > py) != (by > py) and px < (bx - ax) * (py - ay) / (by - ay) + ax:
            inside = not inside
    return -d if inside else d

def blend(col, src, a):
    return [col[i] * (1 - a) + src[i] * a for i in range(3)]

# machete en diagonal
def machete_pts():
    ang = -0.55
    c, s = math.cos(ang), math.sin(ang)
    raw = [(-0.10, -0.026), (0.26, -0.036), (0.33, -0.03), (0.35, 0.0), (0.31, 0.03), (-0.10, 0.024)]
    return [(0.5 + x * c - y * s, 0.67 + x * s + y * c) for x, y in raw], [(0.5 + x * c - y * s, 0.67 + x * s + y * c) for x, y in [(-0.27, -0.022), (-0.10, -0.022), (-0.10, 0.022), (-0.27, 0.022)]]

def render(S):
    blade, handle = machete_pts()
    px_ = 1.0 / S
    rows = []
    for j in range(S):
        row = bytearray([0])
        y = (j + 0.5) / S
        for i in range(S):
            x = (i + 0.5) / S
            d = math.hypot(x - 0.5, y - 0.45)
            t = min(1.0, d / 0.75)
            col = [28 * (1 - t) + 3 * t, 24 * (1 - t) + 4 * t, 22 * (1 - t) + 9 * t]
            # brillo cálido del farol
            g = 0.32 * math.exp(-((math.hypot(x - 0.5, y - 0.66) / 0.3) ** 2))
            col = [col[0] + 255 * g, col[1] + 150 * g, col[2] + 70 * g]
            # niebla tenue
            g2 = 0.08 * math.exp(-(((y - 0.8) / 0.12) ** 2))
            col = [col[k] + 170 * g2 for k in range(3)]
            # ojos rojos
            for ex, rot in ((0.355, 0.28), (0.645, -0.28)):
                de = math.hypot(x - ex, y - 0.3)
                gl = 0.75 * math.exp(-((de / 0.085) ** 2))
                col = [col[0] + 255 * gl, col[1] + 40 * gl, col[2] + 40 * gl]
                sd = sd_ellipse(x, y, ex, 0.3, 0.07, 0.026, rot)
                a = smooth(px_, -px_, sd)
                col = blend(col, (255, 225, 205), a)
            # sombrero: copa + ala
            sd = sd_ellipse(x, y, 0.5, 0.62, 0.16, 0.13)
            a = smooth(px_, -px_, sd) * (1.0 if y < 0.66 else 0.0)
            col = blend(col, (14, 11, 8), a)
            sd = sd_ellipse(x, y, 0.5, 0.67, 0.37, 0.105)
            a = smooth(px_, -px_, sd)
            col = blend(col, (16, 13, 9), a)
            rim = smooth(2.5 * px_, 0.5 * px_, abs(sd + 0.004))
            col = blend(col, (210, 190, 140), rim * 0.75)
            sd = sd_ellipse(x, y, 0.5, 0.67, 0.27, 0.07)
            line = smooth(2 * px_, 0.4 * px_, abs(sd)) * (1.0 if y > 0.67 else 0.0)
            col = blend(col, (210, 190, 140), line * 0.45)
            # machete
            sd = sd_poly(x, y, handle)
            col = blend(col, (60, 36, 22), smooth(px_, -px_, sd))
            sd = sd_poly(x, y, blade)
            a = smooth(px_, -px_, sd)
            col = blend(col, (196, 204, 212), a)
            col = blend(col, (255, 255, 255), a * smooth(-0.012, 0.0, sd) * 0.4)
            row += bytes(int(max(0, min(255, v))) for v in col)
        rows.append(bytes(row))
    raw = b''.join(rows)
    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', S, S, 8, 2, 0, 0, 0))
    png += chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    return png

if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    for S in (180, 192, 512):
        with open(os.path.join(out, f'icon-{S}.png'), 'wb') as f:
            f.write(render(S))
        print('ok', S)
