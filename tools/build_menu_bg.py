#!/usr/bin/env python3
"""Title background: the menu art with its painted buttons smoothed away, so the game can
draw live buttons (enabled/disabled, focus glow) in the same spots. Run: python3 -I tools/build_menu_bg.py"""
import os
import numpy as np
from PIL import Image, ImageFilter
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
im = Image.open(os.path.join(ROOT, 'tools', 'art-src', 'menu.png')).convert('RGB')
box = (160, 436, 626, 812)
reg = im.crop(box)
soft = reg.filter(ImageFilter.MedianFilter(21)).filter(ImageFilter.GaussianBlur(7))
soft = Image.fromarray((np.array(soft).astype(float) * 0.8).astype(np.uint8))
w, h = reg.size
yy, xx = np.mgrid[:h, :w]
edge = np.minimum.reduce([xx, w - 1 - xx, yy, h - 1 - yy]).astype(float)
a = np.clip(edge / 14.0, 0, 1)[..., None]
out = (np.array(soft) * a + np.array(reg) * (1 - a)).astype(np.uint8)
im.paste(Image.fromarray(out), box[:2])
im.save(os.path.join(ROOT, 'assets', 'img', 'menu_bg.webp'), quality=86, method=6)
im.crop((100, 380, 700, 860)).save(os.environ.get('PREVIEW', '/tmp/menu_crop.png'))
print('ok')
