"""The picture for the big mosaic in the cellar: seven friends round the sleeping giant.
The shader (src/render/cellar.js) lays it with little stones; here only shapes and colours matter."""
import os, sys
import numpy as np
from math import sin, cos, pi, radians
from PIL import Image, ImageDraw, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.normpath(os.path.join(HERE, "..", "..", "public", "tex", "mosaic.webp"))
N, K = 512, 4; M = N * K; U = M / 8.6  # pixels per metre
im = Image.new("RGB", (M, M), "#2b2440"); d = ImageDraw.Draw(im)
P = lambda x, y: (M / 2 + x * U, M / 2 + y * U)
def disc(x, y, r, c, ry=None): ry = r if ry is None else ry; a, b = P(x - r, y - ry); e, f = P(x + r, y + ry); d.ellipse((a, b, e, f), fill=c)
def poly(pts, c): d.polygon([P(*p) for p in pts], fill=c)
def line(pts, w, c): d.line([P(*p) for p in pts], fill=c, width=int(w * U), joint="curve"); [disc(*p, w / 2, c) for p in (pts[0], pts[-1])]
def arc(x, y, r, a0, a1, w, c, ry=None): ry = r if ry is None else ry; line([(x + cos(radians(a)) * r, y + sin(radians(a)) * ry) for a in np.linspace(a0, a1, 14)], w, c)
C = [("#e58aa8", "#d06a90"), ("#e8954a", "#cf7a34"), ("#efc84e", "#dfae34"), ("#6f58b8", "#584499"), ("#8fbd58", "#74a344"), ("#4fb5b5", "#36989c"), ("#a9d0ea", "#86b6d8")]
for k in range(7): # sunbeams of two tones behind everybody
    a = (k - 3) * 360 / 7
    for j in range(6):
        a0, a1 = a - 180 / 7 + j * 60 / 7, a - 180 / 7 + (j + 1) * 60 / 7; poly([(0, 0)] + [(sin(radians(t)) * 4.05, -cos(radians(t)) * 4.05) for t in np.linspace(a0, a1, 5)], C[k][j % 2])
    arc(0, 0, 3.92, a - 90 - 24, a - 90 + 24, .16, "#f0e6cc")
def at(k, r=2.72): a = radians((k - 3) * 360 / 7); return sin(a) * r, -cos(a) * r
INK, WHITE = "#241c2c", "#f6efe0"
def eye(x, y, r=.13): disc(x, y, r, WHITE); disc(x + r * .1, y + r * .1, r * .58, INK); disc(x - r * .15, y - r * .2, r * .22, WHITE)
def smile(x, y, r=.14, w=.055, c=INK): arc(x, y, r, 20, 160, w, c)
# Muffin: one enormous eye, a cupcake skirt, a lamp on the head
x, y = at(0); disc(x, y - .05, .72, "#f7a8c4"); disc(x, y - .15, .60, "#fbc0d6"); poly([(x - .62, y + .18), (x + .62, y + .18), (x + .46, y + .78), (x - .46, y + .78)], WHITE); [poly([(x + u - .075, y + .18), (x + u + .075, y + .18), (x + u * .78 + .06, y + .78), (x + u * .78 - .06, y + .78)], "#c8384a") for u in (-.45, -.15, .15, .45)]; disc(x, y - .28, .33, WHITE); disc(x + .02, y - .26, .20, "#8a4fb0"); disc(x + .02, y - .26, .11, INK); disc(x - .07, y - .36, .06, WHITE); arc(x, y - .62, .35, 200, 265, .05, "#8a3a5a"); disc(x + .0, y - .98, .11, "#ffe060"); smile(x, y - .02, .12)
# Prut: round and orange, monocle, bow tie
x, y = at(1); disc(x, y, .74, "#f07a2c"); disc(x - .08, y - .10, .58, "#f79244"); eye(x - .24, y - .18, .17); arc(x + .24, y - .18, .22, 0, 360, .06, "#ffe27a"); eye(x + .24, y - .18, .16); smile(x, y + .10, .17); poly([(x, y + .48), (x - .34, y + .32), (x - .34, y + .66)], "#b8283a"); poly([(x, y + .48), (x + .34, y + .32), (x + .34, y + .66)], "#b8283a"); disc(x, y + .48, .09, "#e8a040"); poly([(x - .30, y - .70), (x + .30, y - .70), (x + .26, y - 1.0), (x - .26, y - 1.0)], INK); line([(x - .46, y - .70), (x + .46, y - .70)], .09, INK)
# Sol: a little lion with a mane of rays
x, y = at(2)
for j in range(14): a = j * 2 * pi / 14; poly([(x + cos(a - .24) * .52, y + sin(a - .24) * .52), (x + cos(a) * (.96 if j % 2 else .82), y + sin(a) * (.96 if j % 2 else .82)), (x + cos(a + .24) * .52, y + sin(a + .24) * .52)], "#e8842c" if j % 2 else "#d96a28")
disc(x, y, .58, "#f6b53a"); disc(x, y + .02, .47, "#ffd25e"); eye(x - .19, y - .10, .13); eye(x + .19, y - .10, .13); disc(x, y + .10, .08, "#8a3f28"); smile(x, y + .12, .17); disc(x - .32, y + .14, .08, "#f59a6a"); disc(x + .32, y + .14, .08, "#f59a6a")
# Skyggehorn: violet, horns, stars in the wings
x, y = at(3); [poly([(x + s * .30, y - .1), (x + s * 1.02, y - .62), (x + s * 1.10, y + .10), (x + s * .84, y + .06), (x + s * .74, y + .40), (x + s * .52, y + .28)], "#2c2460") for s in (-1, 1)]; [disc(x + s * u, y + v, .055, "#ffe98a") for s in (-1, 1) for u, v in ((.86, -.30), (.66, .02), (.96, -.06))]; [poly([(x + s * .20, y - .50), (x + s * .52, y - .46), (x + s * .52, y - .98)], "#f0dfb0") for s in (-1, 1)]; disc(x, y, .58, "#4a368f", .62); disc(x, y + .06, .46, "#6a52b8", .48); eye(x - .20, y - .06, .14); eye(x + .20, y - .06, .14); disc(x, y + .16, .06, "#e88ab0"); smile(x, y + .18, .13)
# Mos: green with mushrooms and a single tooth
x, y = at(4); disc(x, y + .06, .72, "#5a9136"); disc(x - .05, y - .02, .58, "#7fb24a"); [disc(x + u, y - .62 + v, r, "#d8453a", r * .72) or disc(x + u, y - .62 + v, r * .3, WHITE) for u, v, r in ((-.30, .04, .20), (.12, -.12, .25), (.44, .12, .15))]; eye(x - .22, y - .08, .15); eye(x + .22, y - .08, .15); arc(x, y + .12, .24, 15, 165, .06, INK); poly([(x + .02, y + .34), (x + .16, y + .32), (x + .09, y + .48)], WHITE)
# Boble: inside her bubble, with feathery gills
x, y = at(5); disc(x, y, .84, "#d8f5f5"); disc(x, y, .76, "#7fd6d6"); [line([(x + s * .30, y - .05 + v), (x + s * .62, y - .16 + v * 1.7)], .11, "#f08aa8") for s in (-1, 1) for v in (-.16, .02, .20)]; disc(x, y, .42, "#38b0ac", .36); disc(x, y - .02, .34, "#6fe0d4", .28); disc(x - .17, y - .05, .075, INK); disc(x + .17, y - .05, .075, INK); smile(x, y + .02, .13); disc(x - .42, y - .48, .12, WHITE)
# Fnug: all fluff
x, y = at(6)
for j in range(12): a = j * 2 * pi / 12; disc(x + cos(a) * .60, y + sin(a) * .58, .28, "#f4f8fc" if j % 2 else "#dfeaf4")
disc(x, y, .62, "#eaf2fa"); disc(x, y + .02, .34, "#9cc4e0", .30); disc(x - .13, y - .04, .065, INK); disc(x + .13, y - .04, .065, INK); smile(x, y + .02, .08, .045); disc(x - .24, y + .08, .07, "#f0a0b0"); disc(x + .24, y + .08, .07, "#f0a0b0"); line([(x - .46, y + .46), (x, y + .58), (x + .46, y + .46)], .13, "#d2443e")
for j in range(49): a = 2 * pi * j / 49; (disc(sin(a) * 4.17, -cos(a) * 4.17, .055, "#e0ad45") if j % 7 else poly([(sin(a + u) * v, -cos(a + u) * v) for u, v in ((-.030, 4.17), (0, 4.29), (.030, 4.17), (0, 4.05))], "#d2544e"))
# Gold between them, and the giant asleep in the middle
for k in range(7): a = radians((k - 3) * 360 / 7 + 180 / 7); line([(sin(a) * 1.0, -cos(a) * 1.0), (sin(a) * 4.02, -cos(a) * 4.02)], .10, "#e0ad45"); disc(sin(a) * 3.62, -cos(a) * 3.62, .15, "#e0ad45"); disc(sin(a) * 3.62, -cos(a) * 3.62, .08, "#c8384a")
d.ellipse((*P(-1.24, -1.24), *P(1.24, 1.24)), fill="#e0ad45"); disc(0, 0, 1.13, "#3f7a96")
for j in range(9): a = radians(-172 + j * 20.5); disc(cos(a) * .82, sin(a) * .74, .24, "#6fa03c" if j % 2 else "#86b84c")
disc(0, .06, .84, "#b98a5c", .78); disc(0, .08, .74, "#cfa273", .68); [arc(s * .32, -.02, .20, 15, 165, .075, "#4a3324") for s in (-1, 1)]; [line([(s * .32 + u, .17), (s * .32 + u * 1.5, .27)], .05, "#4a3324") for s in (-1, 1) for u in (-.12, 0, .12)]; disc(0, .26, .15, "#b5794e", .12); smile(0, .34, .26, .07, "#4a3324"); [disc(s * .52, .30, .13, "#e08a70", .10) for s in (-1, 1)]
im = im.resize((N, N), Image.LANCZOS); im.save(OUT, quality=82, method=6); print(OUT, os.path.getsize(OUT) // 1024, "KB")
if len(sys.argv) > 1: im.save(sys.argv[1])
