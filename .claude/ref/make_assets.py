# Turn the Gemini originals into web assets: four depth scenes and two cut-out swimmers.
import numpy as np
from PIL import Image
from scipy import ndimage

SRC = ".claude/ref/clean/"
OUT = "images/dhive/"

for name, out in (("reef", "dive-1"), ("whale", "dive-2"), ("jelly", "dive-3"), ("seabed", "dive-4")):
    im = Image.open(SRC + name + ".png").convert("RGB")
    w = 2048
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(OUT + out + ".webp", quality=84, method=6)


def cut(name, out, width):
    a = np.asarray(Image.open(".claude/ref/gemini/" + name + ".png").convert("RGB")).astype(np.float32)
    edge = np.concatenate([a[:40].reshape(-1, 3), a[-40:].reshape(-1, 3)])
    bg = np.median(edge, axis=0)
    # "how magenta is it": red and blue both well above green
    key = np.minimum(a[..., 0], a[..., 2]) - a[..., 1]
    bgk = min(bg[0], bg[2]) - bg[1]
    alpha = np.clip((bgk * 0.72 - key) / (bgk * 0.55), 0, 1)
    body = ndimage.binary_opening(alpha > 0.5, iterations=2)
    lab, n = ndimage.label(body)
    keep = 1 + np.argmax(ndimage.sum(body, lab, range(1, n + 1)))
    mask = ndimage.binary_dilation(lab == keep, iterations=4)
    alpha *= mask
    alpha = ndimage.gaussian_filter(np.minimum(alpha, ndimage.grey_erosion(alpha, size=3)), 0.8)
    # remove the pink spill around the outline
    spill = np.clip(np.minimum(a[..., 0], a[..., 2]) - a[..., 1], 0, None)
    near = ndimage.binary_dilation(alpha < 0.6, iterations=6)
    for c in (0, 2):
        a[..., c] = np.where(near, a[..., c] - spill * 0.92, a[..., c])
    rgba = np.dstack([np.clip(a, 0, 255), alpha * 255]).astype(np.uint8)
    im = Image.fromarray(rgba, "RGBA")
    im = im.crop(im.getchannel("A").point(lambda v: 255 if v > 12 else 0).getbbox())
    im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    im.save(OUT + out + ".webp", quality=90, method=6)
    return im


t = cut("turtle", "swim-turtle", 960)
f = cut("fish", "swim-fish", 320)
sheet = Image.new("RGB", (1400, 640), (8, 60, 100))
sheet.paste(t, (20, 20), t)
sheet.paste(f, (1040, 60), f)
sheet.paste(f.resize((120, round(f.height * 120 / f.width))), (1100, 300))
sheet.save(r"C:/Users/tejas/AppData/Local/Temp/claude/s/452028564125/scratchpad/cut.png")
print(t.size, f.size)
