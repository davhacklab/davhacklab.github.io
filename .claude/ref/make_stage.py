# The mascot's stage: take the sparkle off the Gemini original and export it for the web.
import numpy as np
from PIL import Image
from scipy import ndimage
im = Image.open(".claude/ref/gemini/stage.png").convert("RGB"); im = im.crop((0, 0, im.width, im.height - 8))
a = np.asarray(im).astype(np.float32); H, W = a.shape[:2]
cx, cy, r = int(W * .958), int(H * .926), int(W * .03)
src = a[cy - r:cy + r, cx - 4 * r:cx - 2 * r].copy()  # clean water beside it
dst = a[cy - r:cy + r, cx - r:cx + r]
yy, xx = np.mgrid[-r:r, -r:r]
m = np.clip((1 - np.hypot(xx, yy) / r) / .28, 0, 1)[..., None]
edge = lambda p: np.concatenate([p[:6].reshape(-1, 3), p[-6:].reshape(-1, 3), p[:, :6].reshape(-1, 3), p[:, -6:].reshape(-1, 3)]).mean(0)
src += edge(dst) - edge(src)
a[cy - r:cy + r, cx - r:cx + r] = dst * (1 - m) + src * m
out = Image.fromarray(np.clip(a + np.random.default_rng(1).normal(0, .8, a.shape), 0, 255).astype(np.uint8))
out.resize((2560, round(2560 * H / W)), Image.LANCZOS).save("images/dhive/stage-2560.webp", quality=88, method=6)
out.resize((1400, round(1400 * H / W)), Image.LANCZOS).save("images/dhive/stage-1400.webp", quality=84, method=6)
print(W, H)
out.resize((1400, round(1400 * H / W))).save("C:/Users/tejas/AppData/Local/Temp/claude/s/452028564125/scratchpad/stage.png")
