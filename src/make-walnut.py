"""Generates src/walnut.jpg: plain-sawn walnut, grain running top to bottom."""
import os
import numpy as np
from PIL import Image
W, H = 1100, 1700
rng = np.random.default_rng(11)
def noise(nx, ny):
    """Smooth value noise with nx by ny cells over the image, range about -1..1."""
    g = rng.uniform(-1, 1, (ny + 2, nx + 2))
    y = np.linspace(0, ny, H, endpoint=False); x = np.linspace(0, nx, W, endpoint=False)
    yi, xi = y.astype(int), x.astype(int); fy, fx = y - yi, x - xi
    fy = (fy*fy*(3-2*fy))[:, None]; fx = (fx*fx*(3-2*fx))[None]
    a, b = g[yi][:, xi], g[yi][:, xi+1]; c, d = g[yi+1][:, xi], g[yi+1][:, xi+1]
    return (a*(1-fx)+b*fx)*(1-fy) + (c*(1-fx)+d*fx)*fy
X, Y = np.meshgrid(np.linspace(-1, 1, W), np.linspace(0, 1, H))
# Growth rings: cones sliced lengthwise give the arched "cathedral" figure.
xw = X + .16*noise(2, 3) + .035*noise(5, 9) + .008*noise(30, 14) + .12
depth = .10 + .95*(Y + .07*noise(3, 4))
rings = np.sqrt((xw*1.5)**2 + depth**2)*13 + .35*noise(4, 5)
f = rings % 1
band = np.where(f < .82, f/.82, (1-f)/.18)**1.7       # slow darkening, quick reset
strength = .55 + .45*noise(6, 7)
fibre = .5*noise(420, 14) + .3*noise(700, 40) + .3*noise(150, 6)
broad = .6*noise(3, 2) + .4*noise(9, 3)
t = .60 - .34*band*strength + .11*fibre + .13*broad
stops = np.array([[30,15,9],[60,33,20],[93,55,34],[124,78,49],[152,102,66]], float)
t = np.clip(t, 0, 1)*4; i = np.minimum(t.astype(int), 3); k = (t-i)[..., None]
rgb = stops[i]*(1-k) + stops[i+1]*k
# Open pores: short dark flecks along the grain, denser in the dark wood.
p = rng.random((H, W)) < (.0022 + .004*band)
pores = np.zeros((H, W))
for s in range(26): pores = np.maximum(pores, np.roll(p, s, 0)*(1-s/30))
rgb *= (1 - .42*pores)[..., None]
Image.fromarray(np.clip(rgb, 0, 255).astype('uint8')).save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'walnut.jpg'), quality=80)
