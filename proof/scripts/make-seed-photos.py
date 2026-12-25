"""Generates the example photos in assets/seed/ for the prototype's seed posts and dev test photos:
defocused, photo-like sport scenes drawn with Pillow (no real people, no licences).
Usage: python3 scripts/make-seed-photos.py assets/seed   (needs Pillow and numpy)"""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
W, H = 720, 960


def lerp(a, b, t):
    return np.asarray(a, float) * (1 - t) + np.asarray(b, float) * t


def gradient(stops, h=H, w=W):
    """stops: [(pos 0..1, (r,g,b)), ...] top to bottom."""
    ys = np.linspace(0, 1, h)
    out = np.zeros((h, 3))
    for (p0, c0), (p1, c1) in zip(stops, stops[1:]):
        m = (ys >= p0) & (ys <= p1)
        t = (ys[m] - p0) / max(p1 - p0, 1e-6)
        t = t * t * (3 - 2 * t)
        out[m] = lerp(c0, c1, t[:, None])
    return np.repeat(out[:, None, :], w, axis=1)


def layer(draw_fn, blur=0, w=W, h=H):
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(im))
    if blur:
        im = im.filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(im, float) / 255
    return a[..., :3] * 255, a[..., 3:4]


def over(base, lay):
    rgb, a = lay
    return base * (1 - a) + rgb * a


def add(base, lay, k=1.0):
    rgb, a = lay
    return base + rgb * a * k


def bokeh(rng, n, box, colors, rmin, rmax, blur, alpha=(90, 200), w=W, h=H):
    x0, y0, x1, y1 = box

    def fn(d):
        for _ in range(n):
            r = rng.uniform(rmin, rmax)
            x, y = rng.uniform(x0, x1), rng.uniform(y0, y1)
            c = colors[rng.integers(len(colors))]
            d.ellipse([x - r, y - r, x + r, y + r], fill=(*c, int(rng.uniform(*alpha))))
    return layer(fn, blur, w, h)


def finish(img, blur, grain, rng, vignette=0.55):
    im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(im, float)
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.sqrt(((xx - w / 2) / (w / 2)) ** 2 + ((yy - h / 2) / (h / 2)) ** 2) / math.sqrt(2)
    a *= (1 - vignette * d ** 2.2)[..., None]
    a += rng.normal(0, grain, a.shape[:2])[..., None]
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def persp_lines(d, vx, vy, xs_bottom, color, width, h=H, y_top=None):
    for xb in xs_bottom:
        d.line([(vx, vy if y_top is None else y_top(xb)), (xb, h + 40)], fill=color, width=width)


def run(variant):
    rng = np.random.default_rng(11 + variant)
    hz = 0.42 if variant == 0 else 0.5
    sky = [(0, (16, 18, 40)), (hz * 0.7, (60, 40, 70)), (hz, (235, 120, 60)), (hz + 0.001, (120, 40, 30)), (1, (70, 22, 18))]
    if variant == 1:
        sky = [(0, (30, 40, 70)), (hz * 0.8, (120, 110, 130)), (hz, (250, 170, 90)), (hz + 0.001, (140, 50, 35)), (1, (80, 25, 20))]
    img = gradient(sky)
    vy = H * hz
    vx = W * (0.55 if variant == 0 else 0.4)
    # tartan track, lane lines converge at the horizon
    img = over(img, layer(lambda d: d.polygon([(vx - 30, vy), (vx + 30, vy), (W * 1.6, H), (-W * 0.6, H)], fill=(170, 55, 40, 255)), 2))
    img = over(img, layer(lambda d: persp_lines(d, vx, vy, np.linspace(-W * 0.5, W * 1.5, 9), (235, 225, 215, 230), 6), 2))
    # stand / tree line silhouette
    def trees(d):
        pts = [(0, vy)]
        for x in range(0, W + 20, 20):
            pts.append((x, vy - rng.uniform(10, 45)))
        pts.append((W, vy))
        d.polygon(pts, fill=(25, 20, 30, 255))
    img = over(img, layer(trees, 3))
    img = add(img, bokeh(rng, 26, (0, vy - 120, W, vy + 10), [(255, 190, 110), (255, 150, 80), (255, 230, 180)], 8, 26, 4), 0.9)
    img = add(img, bokeh(rng, 7, (0, 0, W, vy * 0.8), [(255, 170, 90), (255, 220, 160)], 35, 80, 10, (40, 90)), 0.6)
    return finish(img, 3.2, 7, rng)


def ride(variant):
    rng = np.random.default_rng(21 + variant)
    hz = 0.46 if variant == 0 else 0.4
    img = gradient([(0, (10, 22, 48)), (hz * 0.75, (40, 90, 150)), (hz, (150, 200, 235)), (hz + 0.001, (30, 40, 50)), (1, (18, 22, 28))])
    vy, vx = H * hz, W * (0.5 if variant == 0 else 0.62)
    def hills(d):
        for k, shade in enumerate([(30, 50, 75, 255), (20, 32, 48, 255)]):
            pts = [(-10, vy + 5)]
            for x in np.linspace(-10, W + 10, 14):
                pts.append((x, vy - (40 - k * 18) - 30 * math.sin(x / (120 + k * 60) + variant + k)))
            pts.append((W + 10, vy + 5))
            d.polygon(pts, fill=shade)
    img = over(img, layer(hills, 2))
    img = over(img, layer(lambda d: d.polygon([(vx - 8, vy), (vx + 8, vy), (W * 0.98 + (vx - W / 2), H), (W * 0.02 + (vx - W / 2) - W * 0.25, H)], fill=(52, 56, 62, 255)), 1))
    def dashes(d):
        for i in range(14):
            t0, t1 = (i / 14) ** 1.8, ((i + 0.5) / 14) ** 1.8
            y0, y1 = vy + (H - vy) * t0, vy + (H - vy) * t1
            x0 = vx + (W * 0.38 - vx) * t0 * 0.2
            x1 = vx + (W * 0.38 - vx) * t1 * 0.2
            w0, w1 = 1 + 10 * t0, 1 + 10 * t1
            d.polygon([(x0 - w0, y0), (x0 + w0, y0), (x1 + w1, y1), (x1 - w1, y1)], fill=(240, 230, 190, 235))
    img = over(img, layer(dashes, 1.5))
    img = over(img, layer(lambda d: persp_lines(d, vx, vy, [W * 0.98 + (vx - W / 2) - 18], (220, 220, 220, 200), 5), 1.5))
    img = add(img, bokeh(rng, 14, (vx - 140, vy - 20, vx + 140, vy + 12), [(255, 70, 60), (255, 240, 220), (255, 200, 120)], 4, 10, 2), 1.0)
    img = add(img, bokeh(rng, 8, (0, 0, W, vy * 0.9), [(120, 180, 255), (200, 230, 255)], 30, 70, 12, (30, 80)), 0.6)
    return finish(img, 2.8, 7, rng)


def gym(variant):
    rng = np.random.default_rng(31 + variant)
    img = gradient([(0, (22, 16, 30)), (0.45, (48, 34, 58)), (0.62, (30, 24, 34)), (1, (14, 12, 16))])
    # rows of ceiling lights in perspective
    def lights(d):
        for row in range(5):
            y = 40 + row * 46 * (1 + row * 0.25)
            n = 3 + row
            for i in range(n):
                x = W / 2 + (i - (n - 1) / 2) * (110 + row * 30)
                r = 10 + row * 5
                d.rounded_rectangle([x - r * 2.2, y - r * 0.5, x + r * 2.2, y + r * 0.5], radius=r * 0.5, fill=(255, 225, 180, 235))
    img = add(img, layer(lights, 6), 1.0)
    img = add(img, bokeh(rng, 10, (0, 0, W, H * 0.5), [(255, 200, 150), (200, 150, 255)], 40, 90, 14, (30, 70)), 0.5)
    # mirror wall glow and floor
    img = over(img, layer(lambda d: d.rectangle([0, H * 0.66, W, H], fill=(20, 18, 22, 255)), 3))
    # barbell on a rack, close to the camera
    yb = H * (0.6 if variant == 0 else 0.66)
    def bar(d):
        d.rectangle([-20, yb - 7, W + 20, yb + 7], fill=(150, 150, 160, 255))
        d.rectangle([-20, yb - 7, W + 20, yb - 3], fill=(225, 225, 235, 255))
        for side in (0, 1):
            for k, (w_, h_) in enumerate([(46, 300), (40, 250), (30, 190)]):
                x = (35 + k * 48) if side == 0 else (W - 35 - k * 48 - w_)
                d.rounded_rectangle([x, yb - h_ / 2, x + w_, yb + h_ / 2], radius=10, fill=(26, 24, 28, 255))
                d.rounded_rectangle([x + 4, yb - h_ / 2 + 4, x + 12, yb + h_ / 2 - 4], radius=4, fill=(70, 66, 76, 255))
    img = over(img, layer(bar, 2.5 if variant == 0 else 5))
    if variant == 1:
        img = img[:, ::-1]
    return finish(img, 2.0, 8, rng, 0.6)


def team(variant):
    rng = np.random.default_rng(41 + variant)
    hz = 0.38 if variant == 0 else 0.33
    img = gradient([(0, (6, 10, 18)), (hz * 0.8, (18, 28, 40)), (hz, (40, 60, 70)), (hz + 0.001, (40, 110, 55)), (1, (20, 70, 30))])
    vy, vx = H * hz, W * (0.5 if variant == 0 else 0.35)
    # mowing stripes
    def stripes(d):
        n = 10
        for i in range(n):
            t0, t1 = (i / n) ** 1.7, ((i + 1) / n) ** 1.7
            y0, y1 = vy + (H - vy) * t0, vy + (H - vy) * t1
            if i % 2 == 0:
                d.rectangle([0, y0, W, y1], fill=(255, 255, 255, 18))
    img = over(img, layer(stripes, 1))
    def lines(d):
        c = (235, 240, 235, 220)
        d.line([(0, vy + 30), (W, vy + 30)], fill=c, width=3)  # far sideline
        cy, ry, rx = vy + (H - vy) * 0.45, (H - vy) * 0.16, W * 0.42
        d.line([(vx + 20, vy + 30), (vx + 260 - (vx - W / 2), H + 20)], fill=c, width=6)  # halfway line
        d.ellipse([W * 0.5 - rx + (vx - W / 2) * 0.3, cy - ry, W * 0.5 + rx + (vx - W / 2) * 0.3, cy + ry], outline=c, width=6)
        gx = W * (0.18 if variant == 0 else 0.7)  # far goal
        d.rectangle([gx, vy + 2, gx + 70, vy + 30], outline=(245, 245, 245, 230), width=3)
    img = over(img, layer(lines, 2))
    # floodlights
    for fx in ((0.12, 0.88) if variant == 0 else (0.75,)):
        def panel(d, fx=fx):
            cx, cy = W * fx, H * 0.075
            d.line([(cx, cy), (cx, vy)], fill=(40, 46, 54, 255), width=6)
            for r in range(3):
                for c in range(5):
                    x, y = cx - 56 + c * 28, cy - 24 + r * 22
                    d.ellipse([x - 9, y - 7, x + 9, y + 7], fill=(255, 255, 245, 255))
        img = over(img, layer(panel, 1.5))
        img = add(img, layer(lambda d: d.ellipse([W * fx - 170, -90, W * fx + 170, H * 0.3], fill=(200, 220, 255, 60)), 40), 0.8)
    img = add(img, bokeh(rng, 12, (0, vy - 40, W, vy + 10), [(255, 220, 160), (255, 255, 255)], 3, 7, 1.5), 0.8)
    return finish(img, 2.6, 7, rng)


def front(scene):
    w, h = 360, 480
    im = scene.crop((W * 0.15, H * 0.2, W * 0.85, H * 0.2 + (W * 0.7) * 4 / 3)).resize((w, h))
    im = im.filter(ImageFilter.GaussianBlur(14))
    a = np.asarray(im, float) * 0.62
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


for name, fn in (('run', run), ('ride', ride), ('gym', gym), ('team', team)):
    scenes = [fn(v) for v in (0, 1)]
    for v, im in enumerate(scenes):
        im.save(os.path.join(OUT, f'{name}-{v}.jpg'), quality=78, optimize=True, progressive=True)
    front(scenes[1]).save(os.path.join(OUT, f'{name}-front.jpg'), quality=78, optimize=True, progressive=True)
print('ok')
