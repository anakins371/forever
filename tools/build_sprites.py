#!/usr/bin/env python3
"""Builds the game's character sprites from the hand-made art sheets in tools/art-src/.

Pipeline: cut each figure out of its sheet (flood fill from the border over the flat
background), drop the painted ground shadow, scale every sheet so the characters share
one height, quantize to a per-character palette and pack everything into
assets/img/chars.png + src/data/chars.json (frame boxes + foot anchors).

Every character comes from its own sheet (the townsfolk share one composite sheet cut
panel by panel); Gui and the townsfolk stand CAST_H tall. Run:  python3 -I tools/build_sprites.py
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
CAST_H = 98       # standing height in HD pixels (2 HD px = 1 game pixel) of Gui and the townsfolk
G = CAST_H / 997  # Gui sheets: standing reference frame is 997 px tall
VIG = 112 / 909   # the Vigia stands a head taller than Gui
CO = 'coadjuvantes.png'
CO_BG, CO_OPT = (17, 19, 26), {'small': True, 'shadow': (12, 13, 18), 'stol': 3}
SHEETS = {
    # second batch of sheets (scale = target height / source height of the standing frame)
    'gui_prop': ('gui_pedido.jpg', (17, 17, 20), 7, CAST_H / 1021),
    'fe_walk2': ('fe_andando2.jpg', (36, 39, 44), 10, 93 / 986),
    'fe_react': ('fe_reacao.jpg', (35, 37, 42), 10, 93 / 494),
    'thug': ('capanga.jpg', (35, 40, 44), 10, 100 / 896, {'shadow': (22, 27, 31), 'stol': 5}),
    'capture': ('captura.jpg', (36, 40, 46), 10, 100 / 875, {'shadow': (22, 27, 31), 'stol': 5}),
    # third batch: every sheet scaled from its own standing reference frame
    'gui_idle': ('gui_parado.jpg', (22, 21, 26), 6, G, {'shadow': (15, 14, 20), 'stol': 4}),
    'gui_run2': ('gui_correndo.jpg', (17, 16, 21), 6, G, {'shadow': (11, 10, 15), 'stol': 4}),
    'gui_talk': ('gui_conversando.jpg', (19, 18, 23), 6, G, {'shadow': (13, 12, 17), 'stol': 4}),
    'gui_scare': ('gui_susto.jpg', (22, 21, 27), 6, G, {'shadow': (15, 14, 20), 'stol': 4}),
    'fe_back2': ('fe_costas.jpg', (37, 39, 44), 8, 93 / 609, {'shadow': (25, 27, 31), 'stol': 5}),
    'vig_guard': ('vigia_guarda.jpg', (29, 39, 41), 6, VIG, {'shadow': (20, 28, 31), 'stol': 4}),
    'vig_walk': ('vigia_andando.jpg', (29, 41, 41), 6, VIG, {'shadow': (20, 30, 31), 'stol': 4}),
    'vig_hit': ('vigia_socando.jpg', (29, 40, 42), 6, VIG, {'shadow': (20, 29, 31), 'stol': 4}),
    # fourth batch: Gui walking / picking something up (same generator scale; walk frame ≈ 96% of standing)
    'gui_walk3': ('gui_andando3.jpg', (22, 21, 26), 6, G, {'shadow': (15, 14, 20), 'stol': 4}),
    'gui_pick': ('gui_pegando.jpg', (22, 21, 26), 6, G, {'shadow': (15, 14, 20), 'stol': 4}),
    # townsfolk: one panel each of the composite sheet (the popcorn cart and the gate frame are left out)
    'tonho': (CO, CO_BG, 8, None, dict(CO_OPT, box=(236, 95, 600, 325), ref=0)),
    'arnaldo': (CO, CO_BG, 8, None, dict(CO_OPT, box=(784, 95, 1210, 325), ref=0)),
    'jovem': (CO, CO_BG, 8, None, dict(CO_OPT, box=(16, 420, 590, 640), ref=3)),
    'musico': (CO, CO_BG, 8, None, dict(CO_OPT, box=(788, 420, 1340, 640), ref=1)),
    'senhora': (CO, CO_BG, 8, None, dict(CO_OPT, box=(16, 725, 440, 962), ref=0)),
    'moca': (CO, CO_BG, 8, None, dict(CO_OPT, box=(628, 725, 896, 962), ref=0)),
    'garota': (CO, CO_BG, 8, None, dict(CO_OPT, box=(1092, 725, 1358, 962), ref=0)),
}
# townsfolk portraits: panel crops of the composite sheet (kept with their dark panel background)
CO_PORTRAITS = {'vendedor': (614, 86, 756, 322), 'idoso': (1374, 80, 1518, 322), 'jovem': (606, 410, 756, 640),
                'musico': (1358, 410, 1516, 640), 'senhora': (452, 722, 598, 962), 'moca': (918, 722, 1062, 962), 'garota': (1374, 722, 1518, 962)}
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
    if 'box' in opt:  # one panel of a composite sheet
        x0, y0, x1, y1 = opt['box']; a = a[y0:y1, x0:x1]
    k = 1 if 'small' in opt else 4   # morphology radius (small figures have thin outlines)
    d = np.abs(a - np.array(bg)).max(2)
    cand = d <= tol
    if 'shadow' in opt:
        # dark figures (boots ~ shadow): treat the painted ground shadow as background too;
        # the closed black outline keeps the flood out of the clothes
        cand |= np.abs(a - np.array(opt['shadow'])).max(2) <= opt.get('stol', 5)
    # erode before the flood so the fill can't leak through thin gaps in the outline into
    # clothes that happen to match the background colour, then grow back
    er = ndimage.binary_erosion(cand, iterations=k, border_value=1)
    lab, _ = ndimage.label(er)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bgm = ndimage.binary_dilation(np.isin(lab, list(border)), iterations=k) & cand
    fg = ~bgm
    fg = ndimage.binary_opening(fg, iterations=1 if 'small' in opt else 2)
    lab2, _ = ndimage.label(fg)
    figs = []
    for i, sl in enumerate(ndimage.find_objects(lab2)):
        h, w = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        m = lab2[sl] == i + 1
        if (h > 60 and m.sum() > 900) if 'small' in opt else (h > 120 and m.sum() > 4000):
            figs.append((sl[1].start, sl[0].start, sl[1].stop, sl[0].stop, i + 1))
    figs.sort(key=(lambda b: (b[1] // 400, b[0])) if 'rows' in opt else None)  # portrait sheets: rows, then left to right
    raw = []
    for x0, y0, x1, y1, li in figs:
        m = lab2[y0:y1, x0:x1] == li
        c = 1 if 'small' in opt else 4
        m = ndimage.binary_fill_holes(ndimage.binary_closing(m, iterations=c, border_value=0)) & ndimage.binary_dilation(m, iterations=min(3, c))
        rgb = a[y0:y1, x0:x1].copy()
        if 'shadow' not in opt and 'noshadow' not in opt:
            m = drop_shadow(rgb, m, name)
        raw.append((rgb, m))
    if 'ref' in opt:  # scale so the reference (standing) frame is exactly CAST_H tall
        rm = raw[opt['ref']][1]; ys = np.nonzero(rm.any(1))[0]
        scale = CAST_H / (ys.max() - ys.min() + 1)
    return [downscale(rgb, m, scale) for rgb, m in raw]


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
    gp = cut_sheet('gui_prop'); fw = cut_sheet('fe_walk2'); fr = cut_sheet('fe_react')
    gi = cut_sheet('gui_idle'); gr = cut_sheet('gui_run2'); gt = cut_sheet('gui_talk'); gs = cut_sheet('gui_scare')
    gw = cut_sheet('gui_walk3'); gk = cut_sheet('gui_pick'); fb = cut_sheet('fe_back2')
    vg = cut_sheet('vig_guard'); vw = cut_sheet('vig_walk'); vh = cut_sheet('vig_hit')
    gui = {
        # (the third idle frame has a cut-out gap in the trousers, so the breathing loop uses two)
        'front': [gi[0]], 'idle': gi[:2], 'walk': gw[:4], 'run': gr[1:5], 'talk': gt[:5],
        'scared': [gs[0]], 'defeated': [gs[1]], 'pick': gk[:3],   # pick: reach, kneel & grab, rise holding it
        'propose': gp[:5],  # 0 standing with the ring box, 1-4 kneeling (closed, opening, open, smiling)
    }
    fe = {'side': [fw[0]], 'back': [fb[0]], 'walk': fw[1:5], 'react': fr[:5]}
    vigia = {'guard': vg[:4], 'walk': vw[1:5], 'punch': vh[:2], 'hurt': [vh[2]], 'fury': [vh[3]], 'defeated': [vw[0]]}
    return gui, fe, vigia


def townsfolk():
    """Sprite ids used by the game → frames from the composite townsfolk sheet."""
    t = {k: cut_sheet(k) for k in ('tonho', 'arnaldo', 'jovem', 'musico', 'senhora', 'moca', 'garota')}
    return {
        'vendedor': {'idle': t['tonho'][:2], 'talk': t['tonho'][2:4]},
        'idoso': {'idle': t['arnaldo'][:2], 'talk': t['arnaldo'][2:4]},
        'jovem': {'idle': [t['jovem'][3]], 'run': t['jovem'][:3]},
        'musico': {'idle': t['musico'][:4]},
        'senhora': {'idle': t['senhora'][:4]},
        'moca': {'idle': t['moca'][:3]},
        'garota': {'idle': t['garota'][:3]},
    }


def townsfolk_portraits():
    a = np.array(Image.open(os.path.join(SRC, CO)).convert('RGB'))
    out = {}
    for k, (x0, y0, x1, y1) in CO_PORTRAITS.items():
        crop = a[y0 + 3:y1 - 3, x0 + 3:x1 - 3]
        h, w = crop.shape[:2]; kk = PORTRAIT_H / h
        im = Image.fromarray(crop, 'RGB').resize((max(1, round(w * kk)), PORTRAIT_H), Image.BOX)
        out[k] = np.dstack([np.array(im), np.full((PORTRAIT_H, im.width), 255, np.uint8)])
    return out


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



def build_cast(gui, fe, vigia, folk, thug=None, capture=None):
    cast = {'gui': gui, 'fe': fe, 'vigia': vigia}
    if thug: cast['thug'] = thug
    if capture: cast['captura'] = capture
    cast.update(folk)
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
    gui, fe, vigia = base_frames()
    thug, capture = gang_frames()
    gui = quantize_set(gui, 80)
    fe = quantize_set(fe, 72)
    vigia = quantize_set(vigia, 64)
    folk = {k: quantize_set(v, 48) for k, v in townsfolk().items()}
    thug = quantize_set(thug, 40)
    capture = quantize_set(capture, 72)
    drawn = drawn_portraits()
    drawn.update(townsfolk_portraits())
    dk = list(drawn); dq = quantize([drawn[k] for k in dk], 96); drawn = dict(zip(dk, dq))
    cast = build_cast(gui, fe, vigia, folk, thug, capture)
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
