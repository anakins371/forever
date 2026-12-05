#!/usr/bin/env python3
"""Builds the game's character sprites from the hand-made art sheets in tools/art-src/.

Pipeline: cut each figure out of its sheet (flood fill from the border over the flat
background), drop the painted ground shadow, scale every sheet so the characters share
one height, quantize to a per-character palette and pack everything into
assets/img/chars.png + src/data/chars.json (frame boxes + foot anchors).

Supporting cast (NPCs, gang, the Vigia) are derived from the same art: recoloured
clothes/hair/skin plus hand-drawn headgear, masks and builds, so the whole cast shares
the style of the sheets. Run:  python3 -I tools/build_sprites.py
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'tools', 'art-src')
OUT_PNG = os.path.join(ROOT, 'assets', 'img', 'chars.png')
OUT_JSON = os.path.join(ROOT, 'src', 'data', 'chars.js')
PREVIEW = len(sys.argv) > 1 and sys.argv[1] == '--preview'

# sheet: file, background colour, tolerance, scale (HD pixels per source pixel)
GUI_H = 100.0      # Gui standing height in HD pixels (2 HD px = 1 game pixel)
FE_H = 95.0
VIG = 112 / 909   # the Vigia stands a head taller than Gui
SHEETS = {
    # old art kept only to derive the townsfolk (moradores)
    'gui_run': ('gui_parado_correndo.png', (11, 11, 13), 7, GUI_H / 450),
    'fe_views': ('fe_vistas.jpg', (33, 34, 40), 12, FE_H / 445 * 1.33),
    # second batch of sheets (scale = target height / source height of the standing frame)
    'gui_walk2': ('gui_andando.jpg', (20, 19, 24), 7, 101 / 1020),
    'gui_prop': ('gui_pedido.jpg', (17, 17, 20), 7, 101 / 1021),
    'fe_walk2': ('fe_andando2.jpg', (36, 39, 44), 10, 93 / 986),
    'fe_react': ('fe_reacao.jpg', (35, 37, 42), 10, 93 / 494),
    'thug': ('capanga.jpg', (35, 40, 44), 10, 100 / 896, {'shadow': (22, 27, 31), 'stol': 5}),
    'capture': ('captura.jpg', (36, 40, 46), 10, 100 / 875, {'shadow': (22, 27, 31), 'stol': 5}),
    # third batch: every sheet scaled from its own standing reference frame
    'gui_idle': ('gui_parado.jpg', (22, 21, 26), 6, 101 / 997, {'shadow': (15, 14, 20), 'stol': 4}),
    'gui_run2': ('gui_correndo.jpg', (17, 16, 21), 6, 101 / 997, {'shadow': (11, 10, 15), 'stol': 4}),
    'gui_talk': ('gui_conversando.jpg', (19, 18, 23), 6, 101 / 997, {'shadow': (13, 12, 17), 'stol': 4}),
    'gui_scare': ('gui_susto.jpg', (22, 21, 27), 6, 101 / 997, {'shadow': (15, 14, 20), 'stol': 4}),
    'fe_back2': ('fe_costas.jpg', (37, 39, 44), 8, 93 / 609, {'shadow': (25, 27, 31), 'stol': 5}),
    'vig_guard': ('vigia_guarda.jpg', (29, 39, 41), 6, VIG, {'shadow': (20, 28, 31), 'stol': 4}),
    'vig_walk': ('vigia_andando.jpg', (29, 41, 41), 6, VIG, {'shadow': (20, 30, 31), 'stol': 4}),
    'vig_hit': ('vigia_socando.jpg', (29, 40, 42), 6, VIG, {'shadow': (20, 29, 31), 'stol': 4}),
}
# drawn dialogue portraits: file, background, tolerance, names left→right / top→bottom
PORTRAITS = {
    'gui': ('gui_retratos.jpg', (33, 47, 50), 6, ['gui', 'gui_feliz', 'gui_bravo', 'gui_triste', 'gui_serio']),
    'vigia': ('vigia_retratos.jpg', (29, 43, 43), 6, ['vigia', 'vigia_raiva']),
}
PORTRAIT_H = 62


def cut_sheet(name):
    f, bg, tol, scale, *opt = SHEETS[name]
    opt = opt[0] if opt else {}
    a = np.array(Image.open(os.path.join(SRC, f)).convert('RGB')).astype(int)
    d = np.abs(a - np.array(bg)).max(2)
    cand = d <= tol
    if 'shadow' in opt:
        # dark figures (boots ~ shadow): treat the painted ground shadow as background too;
        # the closed black outline keeps the flood out of the clothes
        cand |= np.abs(a - np.array(opt['shadow'])).max(2) <= opt.get('stol', 5)
    # erode before the flood so the fill can't leak through thin gaps in the outline into
    # clothes that happen to match the background colour, then grow back
    er = ndimage.binary_erosion(cand, iterations=4, border_value=1)
    lab, _ = ndimage.label(er)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bgm = ndimage.binary_dilation(np.isin(lab, list(border)), iterations=4) & cand
    fg = ~bgm
    fg = ndimage.binary_opening(fg, iterations=2)
    lab2, _ = ndimage.label(fg)
    figs = []
    for i, sl in enumerate(ndimage.find_objects(lab2)):
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        m = lab2[sl] == i + 1
        if h > 120 and m.sum() > 4000:
            figs.append((sl[1].start, sl[0].start, sl[1].stop, sl[0].stop, i + 1))
    figs.sort(key=(lambda b: (b[1] // 400, b[0])) if 'rows' in opt else None)  # portrait sheets: rows, then left to right
    out = []
    for x0, y0, x1, y1, li in figs:
        m = lab2[y0:y1, x0:x1] == li
        m = ndimage.binary_fill_holes(ndimage.binary_closing(m, iterations=4, border_value=0)) & ndimage.binary_dilation(m, iterations=3)
        rgb = a[y0:y1, x0:x1].copy()
        if 'shadow' not in opt and 'noshadow' not in opt:
            m = drop_shadow(rgb, m, name)
        out.append(downscale(rgb, m, scale))
    return out


def drop_shadow(rgb, m, name):
    """Remove the painted ground shadow: below the shoe soles, keep only outline near the shoes."""
    lum = rgb.max(2)
    bright = (lum > 95) & m
    rows = np.nonzero(bright.any(1))[0]
    if not len(rows):
        return m
    sole = rows.max()
    h = m.shape[0]
    ol = 9
    m = m.copy()
    m[min(h, sole + ol):] = False
    band0 = max(0, sole - 26)
    near = ndimage.binary_dilation(bright[band0:], iterations=ol)
    upper = m[:band0]
    # in the band, the shadow is any pixel that isn't close to a shoe and isn't connected
    # to the body from above (legs come down into the band)
    band = m[band0:]
    legs = np.zeros_like(band)
    legs[0] = band[0]
    body = ndimage.binary_propagation(legs, mask=band & ~(lum[band0:] < 45) | (band & near))
    shadow_col = (lum[band0:] < 45) & ~near
    keep = band & (near | (body & ~shadow_col))
    m[band0:] = keep
    return m


def downscale(rgb, m, scale):
    h, w = m.shape
    W, H = max(1, round(w * scale)), max(1, round(h * scale))
    rgba = np.dstack([rgb * m[..., None], m * 255]).astype(np.uint8)
    im = Image.fromarray(rgba, 'RGBA')
    # premultiplied box filter keeps the outline dark instead of haloing into the background
    small = np.array(im.resize((W, H), Image.BOX)).astype(float)
    al = small[..., 3:4] / 255.0
    col = np.where(al > 0, small[..., :3] / np.maximum(al, 1e-3), 0)
    # gentle sharpen of the colour ramp: snap mid-tones toward the local dominant colours later (palette)
    alpha = (al[..., 0] > 0.5).astype(np.uint8) * 255
    return np.dstack([np.clip(col, 0, 255), alpha]).astype(np.uint8)


def quantize(frames, n):
    """One palette per character so every frame shares the exact same colours."""
    opaque = np.concatenate([f[f[..., 3] > 0][:, :3] for f in frames])
    strip = Image.fromarray(opaque.reshape(1, -1, 3).astype(np.uint8), 'RGB')
    pal_img = strip.quantize(colors=n, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    out = []
    for f in frames:
        rgb = Image.fromarray(f[..., :3], 'RGB').quantize(palette=pal_img, dither=Image.Dither.NONE).convert('RGB')
        q = np.dstack([np.array(rgb), f[..., 3]])
        q[q[..., 3] == 0] = 0
        out.append(q.astype(np.uint8))
    return out


def trim(f):
    ys, xs = np.nonzero(f[..., 3])
    return f[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def anchor(f, mode='head'):
    """Foot anchor: x = centre of the head (stable between frames), y = lowest opaque row."""
    h, w = f.shape[:2]
    a = f[..., 3] > 0
    lab, n = ndimage.label(a)
    if n > 1:  # ignore detached sparkles/hearts
        a = lab == (int(np.argmax(ndimage.sum(a, lab, range(1, n + 1)))) + 1)
    top = a[: max(4, int(h * 0.3))]
    xs = np.nonzero(top.any(0))[0]
    ax = (xs.min() + xs.max() + 1) / 2 if len(xs) else w / 2
    return int(round(ax)), h


# ---------------------------------------------------------------- base frames
def base_frames():
    """Returns (gui, fe, vigia, legacy). legacy holds the old Gui/Fê art, used only to derive townsfolk."""
    run = cut_sheet('gui_run'); fv = cut_sheet('fe_views')
    gw = cut_sheet('gui_walk2'); gp = cut_sheet('gui_prop'); fw = cut_sheet('fe_walk2'); fr = cut_sheet('fe_react')
    gi = cut_sheet('gui_idle'); gr = cut_sheet('gui_run2'); gt = cut_sheet('gui_talk'); gs = cut_sheet('gui_scare')
    fb = cut_sheet('fe_back2')
    vg = cut_sheet('vig_guard'); vw = cut_sheet('vig_walk'); vh = cut_sheet('vig_hit')
    gui = {
        # (the third idle frame has a cut-out gap in the trousers, so the breathing loop uses two)
        'front': [gi[0]], 'idle': gi[:2], 'walk': gw[1:5], 'run': gr[1:5], 'talk': gt[:5],
        'scared': [gs[0]], 'defeated': [gs[1]],
        'propose': gp[:5],  # 0 standing with the ring box, 1-4 kneeling (closed, opening, open, smiling)
    }
    fe = {'side': [fw[0]], 'back': [fb[0]], 'walk': fw[1:5], 'react': fr[:5]}
    vigia = {'guard': vg[:4], 'walk': vw[1:5], 'punch': vh[:2], 'hurt': [vh[2]], 'fury': [vh[3]], 'defeated': [vw[0]]}
    legacy = {'gui': {'front': [gw[0]], 'run': run[1:5]}, 'fe_front': fv[0]}
    return gui, fe, vigia, legacy


def drawn_portraits():
    out = {}
    for key, (f, bg, tol, names) in PORTRAITS.items():
        SHEETS['_p'] = (f, bg, tol, 1, {'noshadow': True, 'rows': True})
        figs = cut_sheet('_p')
        assert len(figs) == len(names), (f, len(figs))
        for name, fig in zip(names, figs):
            h, w = fig.shape[:2]
            k = PORTRAIT_H / h
            im = Image.fromarray(fig, 'RGBA')
            small = np.array(im.resize((max(1, round(w * k)), PORTRAIT_H), Image.BOX))
            small[..., 3] = np.where(small[..., 3] > 127, 255, 0)
            out[name] = small
        del SHEETS['_p']
    return out


def gang_frames():
    t = cut_sheet('thug'); c = cut_sheet('capture')
    return {'front': [t[0]], 'walk': t[1:4]}, {'grab': c[:3]}


def quantize_set(anims, n):
    keys = [(k, i) for k in anims for i in range(len(anims[k]))]
    flat = [trim(anims[k][i]) for k, i in keys]
    q = quantize(flat, n)
    out = {}
    for (k, i), f in zip(keys, q):
        out.setdefault(k, []).append(f)
    return out



# ---------------------------------------------------------------- supporting cast
def lum(f):
    return f[..., :3].astype(int).max(2)


def ramp(lo, mid, hi):
    """3-stop colour ramp, sampled by source luminance 0..1."""
    lo, mid, hi = (np.array(c, float) for c in (lo, mid, hi))
    def f(t):
        t = np.clip(t, 0, 1)[..., None]
        return np.where(t < 0.5, lo + (mid - lo) * (t / 0.5), mid + (hi - mid) * ((t - 0.5) / 0.5))
    return f


def classes_gui(f):
    """Masks for a Gui-based frame: outline, skin, hair, shoes, clothes."""
    a = f[..., 3] > 0
    r, g, b = (f[..., i].astype(int) for i in range(3))
    L = lum(f)
    h = f.shape[0]
    yy = np.arange(h)[:, None] * np.ones(f.shape[1])[None]
    outline = a & (L < 9)
    skin = a & (r > 95) & (r - b > 45)
    shoes = a & ~skin & (L > 55) & (yy > h * 0.7)
    warm = (r - b >= 6) & (L < 75)
    hair = a & warm & ~outline & ~skin & (yy < h * 0.5)
    # hair = connected to the top of the figure
    lab, _ = ndimage.label(hair)
    keep = np.zeros_like(hair)
    for i in range(1, lab.max() + 1):
        m = lab == i
        ys = np.nonzero(m)[0]
        if ys.min() < h * 0.22 or m.sum() > 60:
            keep |= m
    hair = keep
    cl = dict(a=a, outline=outline, skin=skin, hair=hair, shoes=shoes)
    # refine with the face: everything in the head (above the chin) that isn't skin or
    # outline is hair, except the eyes/mouth inside the face box
    (x0, y0, x1, y1), face = head_box(f, cl)
    fy, fx = np.nonzero(face)
    head = np.zeros_like(a)
    if len(fy):
        chin = fy.max()
        head[: chin + 1, max(0, x0 - 2): x1 + 3] = True
        inner = np.zeros_like(a); inner[fy.min():chin + 1, fx.min():fx.max() + 1] = True
        cl['eyes'] = a & inner & ~skin
        hair = head & a & ~skin & ~outline & ~inner
        hair |= keep
    else:
        cl['eyes'] = np.zeros_like(a)
    cl['hair'] = hair
    cl['clothes'] = a & ~outline & ~skin & ~shoes & ~hair & ~head
    return cl


def head_box(f, cl):
    ys, xs = np.nonzero(cl['hair'])
    if not len(ys):
        ys, xs = np.nonzero(cl['a'][: f.shape[0] // 3])
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    # face = skin inside the hair columns, below the hair top, above 48% height
    sk = cl['skin'].copy(); sk[int(f.shape[0] * 0.5):] = False
    sk[:, :max(0, x0 - 2)] = False; sk[:, x1 + 3:] = False
    lab, n = ndimage.label(sk)
    face = np.zeros_like(sk)
    if n:
        sizes = ndimage.sum(sk, lab, range(1, n + 1))
        face = lab == (int(np.argmax(sizes)) + 1)
    return (x0, y0, x1, y1), face


def recolor(f, cl, mask, rmp, lo=None, hi=None):
    L = lum(f)[mask].astype(float)
    lo = L.min() if lo is None else lo
    hi = max(lo + 1, L.max() if hi is None else hi)
    f[mask, :3] = rmp((L - lo) / (hi - lo)).astype(np.uint8)


SKIN = {
    'light': ramp((96, 60, 50), (200, 146, 118), (232, 190, 165)),
    'tan': ramp((80, 48, 36), (172, 116, 84), (210, 160, 124)),
    'brown': ramp((52, 30, 24), (128, 82, 58), (172, 122, 92)),
    'dark': ramp((34, 20, 18), (92, 58, 42), (138, 96, 74)),
}


def ellipse_mask(shape, cx, cy, rx, ry):
    yy, xx = np.mgrid[:shape[0], :shape[1]]
    return ((xx + 0.5 - cx) / rx) ** 2 + ((yy + 0.5 - cy) / ry) ** 2 <= 1


def paint(f, m, col, shade=None):
    """Fill mask with a colour, darker toward the bottom/back for volume, then outline it."""
    col = np.array(col, float)
    ys, xs = np.nonzero(m)
    if not len(ys):
        return
    y0, y1 = ys.min(), ys.max()
    t = (np.arange(f.shape[0]) - y0) / max(1, y1 - y0)
    k = 1.15 - 0.45 * t
    out = np.clip(col[None, :] * k[:, None], 0, 255)
    rows = np.nonzero(m.any(1))[0]
    for y in rows:
        f[y, m[y], :3] = out[y].astype(np.uint8)
        f[y, m[y], 3] = 255
    # highlight band on top
    top = m & ~np.roll(m, 1, 0)
    f[top & (np.roll(m, -1, 0)), :3] = np.clip(col * 1.45, 0, 255).astype(np.uint8)
    ol = ndimage.binary_dilation(m, iterations=1) & ~m
    f[ol, :3] = (6, 4, 6); f[ol, 3] = 255


def pad(f, n=6):
    return np.pad(f, ((n, 0), (n, n), (0, 0)))


def add_hood(f, cl, col, facing):
    (x0, y0, x1, y1), face = head_box(f, cl)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2 + 1
    hood = ellipse_mask(f.shape, cx - (1.5 * facing), cy, (x1 - x0) / 2 + 2, (y1 - y0) / 2 + 2)
    fy = np.nonzero(face.any(1))[0]
    fx = np.nonzero(face.any(0))[0]
    opening = np.zeros_like(hood)
    if len(fy):
        opening = ndimage.binary_dilation(face, iterations=1) & (np.arange(f.shape[0])[:, None] > fy.min() - 1)
        # shadowed brow under the hood
        brow = face & (np.arange(f.shape[0])[:, None] <= fy.min() + 1)
        f[brow, :3] = (f[brow, :3] * 0.45).astype(np.uint8)
    paint(f, hood & ~opening, col)


def add_beanie(f, cl, col, stripe=None):
    (x0, y0, x1, y1), face = head_box(f, cl)
    cx = (x0 + x1) / 2
    h = (y1 - y0) * 0.55
    m = ellipse_mask(f.shape, cx, y0 + h * 0.95, (x1 - x0) / 2 + 1, h)
    m &= np.arange(f.shape[0])[:, None] < y0 + h * 1.05
    paint(f, m, col)
    if stripe is not None:
        yb = int(y0 + h * 0.75)
        band = m & (np.abs(np.arange(f.shape[0])[:, None] - yb) <= 1)
        f[band, :3] = stripe


def add_cap(f, cl, col, facing):
    (x0, y0, x1, y1), face = head_box(f, cl)
    cx = (x0 + x1) / 2
    h = (y1 - y0) * 0.42
    m = ellipse_mask(f.shape, cx, y0 + h + 1, (x1 - x0) / 2 - 1, h + 1)
    m &= np.arange(f.shape[0])[:, None] < y0 + h + 2
    paint(f, m, col)
    by = int(y0 + h + 1)
    if facing == 0:
        brim = np.zeros(f.shape[:2], bool); brim[by:by + 2, int(x0) + 1:int(x1)] = True
    else:
        brim = np.zeros(f.shape[:2], bool)
        if facing > 0:
            brim[by:by + 2, int(cx):min(f.shape[1], int(x1) + 6)] = True
        else:
            brim[by:by + 2, max(0, int(x0) - 6):int(cx)] = True
    paint(f, brim, tuple(int(c * 0.8) for c in col))


def add_mask(f, cl, col):
    (x0, y0, x1, y1), face = head_box(f, cl)
    ys = np.nonzero(face.any(1))[0]
    if not len(ys):
        return
    mid = ys.min() + (ys.max() - ys.min()) * 0.55
    m = ndimage.binary_dilation(face, iterations=1) & (np.arange(f.shape[0])[:, None] >= mid)
    paint(f, m, col)


def add_beard(f, cl, col):
    (x0, y0, x1, y1), face = head_box(f, cl)
    ys = np.nonzero(face.any(1))[0]
    if not len(ys):
        return
    m = face & (np.arange(f.shape[0])[:, None] >= ys.max() - 2)
    f[m, :3] = col


def add_glasses(f, cl, col=(18, 16, 22)):
    (x0, y0, x1, y1), face = head_box(f, cl)
    ys, xs = np.nonzero(face)
    if not len(ys):
        return
    ey = int(ys.min() + (ys.max() - ys.min()) * 0.38)
    fx0, fx1 = xs.min(), xs.max()
    m = np.zeros(f.shape[:2], bool)
    m[ey:ey + 1, fx0:fx1 + 1] = True
    m &= face
    f[m, :3] = col
    for gx in (fx0 + (fx1 - fx0) * 0.25, fx0 + (fx1 - fx0) * 0.72):
        r = ellipse_mask(f.shape, gx, ey + 1, 2.2, 1.8) & face
        f[r & ~ellipse_mask(f.shape, gx, ey + 1, 1.2, 0.9), :3] = col


def scale_frame(f, sx, sy):
    h, w = f.shape[:2]
    im = Image.fromarray(f, 'RGBA').resize((max(1, round(w * sx)), max(1, round(h * sy))), Image.NEAREST)
    return np.array(im)


def facing_of(anim):
    return 0 if anim in ('front',) else 1


def make_male(base, spec, anims):
    out = {}
    for anim in anims:
        out[anim] = []
        for f0 in base[anim]:
            f = pad(f0.copy())
            cl = classes_gui(f)
            if 'skin' in spec:
                recolor(f, cl, cl['skin'], SKIN[spec['skin']])
            if 'hair' in spec:
                recolor(f, cl, cl['hair'], ramp(*spec['hair']))
            if 'clothes' in spec:
                recolor(f, cl, cl['clothes'], ramp(*spec['clothes']), lo=8, hi=60)
            if 'shoes' in spec:
                recolor(f, cl, cl['shoes'], ramp(*spec['shoes']))
            fc = facing_of(anim)
            for acc in spec.get('acc', []):
                kind, *args = acc
                if kind == 'hood': add_hood(f, cl, args[0], fc)
                elif kind == 'beanie': add_beanie(f, cl, *args)
                elif kind == 'cap': add_cap(f, cl, args[0], fc)
                elif kind == 'mask': add_mask(f, cl, args[0])
                elif kind == 'beard': add_beard(f, cl, args[0])
                elif kind == 'glasses': add_glasses(f, cl)
            if 'scale' in spec:
                f = scale_frame(f, *spec['scale'])
            out[anim].append(trim(f))
    return out


FE_FACE = (15, 24, 34, 39)      # x0, y0, x1, y1 in the trimmed front frame (HD px)
FE_HANDS = [(9, 56, 19, 66), (31, 56, 41, 66), (15, 53, 35, 59)]


def make_female(fe_front, spec):
    f = fe_front.copy()
    r, g, b = (f[..., i].astype(int) for i in range(3))
    L = lum(f); a = f[..., 3] > 0
    h, w = L.shape
    yy, xx = np.mgrid[:h, :w]
    region = a & (yy < 58) & (L > 45)
    x0, y0, x1, y1 = FE_FACE
    region &= ~((xx >= x0) & (xx <= x1) & (yy >= y0) & (yy <= y1))
    for (hx0, hy0, hx1, hy1) in FE_HANDS:
        region &= ~((xx >= hx0) & (xx <= hx1) & (yy >= hy0) & (yy <= hy1))
    hair = region
    skin = a & ~hair & (r > 120) & (r - b > 45)
    clothes = a & ~hair & ~skin & (L >= 9) & (L < 60) & (yy > 36)
    if 'hair' in spec:
        recolor(f, None, hair, ramp(*spec['hair']))
    if 'skin' in spec:
        recolor(f, None, skin, SKIN[spec['skin']])
    if 'clothes' in spec:
        recolor(f, None, clothes, ramp(*spec['clothes']), lo=8, hi=60)
    if 'scale' in spec:
        f = scale_frame(f, *spec['scale'])
    return {'front': [trim(f)]}


MALE = {
    # townsfolk (standing)
    'idoso': dict(anims=['front'], skin='light', hair=((60, 60, 66), (150, 150, 158), (214, 214, 220)), clothes=((22, 16, 10), (110, 88, 60), (170, 146, 110)), acc=[('glasses',)], scale=(1.0, 0.95)),
    'vendedor': dict(anims=['front'], skin='brown', clothes=((10, 18, 30), (40, 70, 110), (90, 130, 170)), acc=[('cap', (170, 40, 44)), ('beard', (30, 22, 18))]),
    'musico': dict(anims=['front'], skin='dark', clothes=((8, 16, 12), (36, 70, 54), (80, 120, 96)), acc=[('beanie', (120, 80, 40))]),
    'jovem': dict(anims=['front', 'run'], skin='light', hair=((60, 40, 14), (176, 132, 58), (232, 196, 112)), clothes=((12, 16, 30), (52, 70, 120), (110, 132, 180))),
}
FEMALE = {
    'moca': dict(hair=((14, 8, 8), (44, 26, 22), (92, 58, 44)), clothes=((22, 6, 14), (96, 30, 54), (160, 70, 96)), skin='brown'),
    'senhora': dict(hair=((70, 68, 76), (160, 158, 168), (224, 222, 230)), clothes=((18, 12, 26), (70, 50, 100), (130, 104, 160)), skin='light', scale=(1.04, 0.96)),
    'garota': dict(hair=((40, 8, 8), (150, 40, 34), (220, 100, 70)), clothes=((8, 14, 20), (30, 60, 80), (70, 110, 130)), skin='light'),
}


def build_cast(gui, fe, vigia, legacy, thug=None, capture=None):
    cast = {'gui': gui, 'fe': fe, 'vigia': vigia}
    if thug: cast['thug'] = thug
    if capture: cast['captura'] = capture
    for k, spec in MALE.items():
        cast[k] = make_male(legacy['gui'], spec, spec['anims'])
    for k, spec in FEMALE.items():
        cast[k] = make_female(legacy['fe_front'], spec)
    return cast


# ---------------------------------------------------------------- portraits + atlas
def portrait(f):
    """Head-and-shoulders crop of a front frame (shown upscaled in the dialogue box)."""
    a = f[..., 3] > 0
    h = f.shape[0]
    crop = f[: int(h * 0.62)]
    ys, xs = np.nonzero(crop[..., 3])
    return crop[ys.min():, xs.min(): xs.max() + 1]


def pack(items, width=1024):
    """Shelf packer. items: list of (key, array). Returns atlas array and {key: (x,y,w,h)}."""
    items = sorted(items, key=lambda kv: -kv[1].shape[0])
    x = y = shelf = 0
    pos = {}
    for k, f in items:
        h, w = f.shape[:2]
        if x + w + 1 > width:
            x = 0; y += shelf + 1; shelf = 0
        pos[k] = (x, y, w, h)
        x += w + 1; shelf = max(shelf, h)
    H = y + shelf + 1
    H = 1 << (H - 1).bit_length()
    atlas = np.zeros((H, width, 4), np.uint8)
    for k, f in items:
        x0, y0, w, h = pos[k]
        atlas[y0:y0 + h, x0:x0 + w] = f
    return atlas, pos


def build_atlas(cast, drawn):
    items, meta = [], {}
    for cid, anims in cast.items():
        for anim, frames in anims.items():
            for n, f in enumerate(frames):
                items.append(((cid, anim, n), f))
    ports = {}
    for cid, anims in cast.items():
        if 'front' in anims:
            ports[cid] = portrait(anims['front'][0])
    ports['fe'] = portrait(cast['fe']['side'][0])
    ports['fe_feliz'] = portrait(cast['fe']['react'][3])
    ports.update(drawn)
    for k, f in ports.items():
        items.append((('portrait', k, 0), f))
    atlas, pos = pack(items)
    chars = {}
    for (cid, anim, n), f in items:
        x, y, w, h = pos[(cid, anim, n)]
        if cid == 'portrait':
            chars.setdefault('_portraits', {})[anim] = [x, y, w, h]
            continue
        ax, ay = anchor(f)
        chars.setdefault(cid, {}).setdefault(anim, [None] * len(cast[cid][anim]))[n] = [x, y, w, h, ax, ay]
    return atlas, chars

if __name__ == '__main__':
    gui, fe, vigia, legacy = base_frames()
    thug, capture = gang_frames()
    gui = quantize_set(gui, 80)
    fe = quantize_set(fe, 72)
    vigia = quantize_set(vigia, 64)
    legacy = {'gui': quantize_set(legacy['gui'], 80), 'fe_front': quantize([trim(legacy['fe_front'])], 72)[0]}
    thug = quantize_set(thug, 40)
    capture = quantize_set(capture, 72)
    drawn = drawn_portraits()
    dk = list(drawn); dq = quantize([drawn[k] for k in dk], 96); drawn = dict(zip(dk, dq))
    cast = build_cast(gui, fe, vigia, legacy, thug, capture)
    atlas, chars = build_atlas(cast, drawn)
    Image.fromarray(atlas, 'RGBA').save(OUT_PNG, optimize=True)
    with open(OUT_JSON, 'w') as fh:
        fh.write('// Generated by tools/build_sprites.py — frame boxes [x, y, w, h, footX, footY] in assets/img/chars.png (HD pixels).\nexport default ' + json.dumps({'hd': 2, 'chars': chars}, separators=(',', ':')) + ';\n')
    print('atlas', atlas.shape, os.path.getsize(OUT_PNG), 'bytes;', sum(len(v) for c in chars.values() for v in c.values()), 'frames')
    if PREVIEW:
        frames = [f for c in cast.values() for k in c for f in c[k][:1]]
        H = max(f.shape[0] for f in frames) + 4
        W = sum(f.shape[1] + 4 for f in frames)
        c = Image.new('RGBA', (W, H), (52, 70, 60, 255))
        x = 0
        for f in frames:
            c.alpha_composite(Image.fromarray(f, 'RGBA'), (x, H - f.shape[0] - 2)); x += f.shape[1] + 4
        c = c.resize((c.width * 3, c.height * 3), Image.NEAREST)
        c.save(os.path.join(os.environ.get('PREVIEW_DIR', '/tmp'), 'sprites_preview.png'))
        print('preview', c.size)
