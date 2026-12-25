"""Draws Sprout's title font (square block capitals) and writes it into index.html.
Run with a Python that has fontTools:  python3 title-font.py
Letters are 700 units tall with 160-unit strokes. Lowercase uses the same shapes."""
import base64, io, pathlib, re
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

def R(a, b, c, d): return [(a, b), (a, d), (c, d), (c, b)]            # solid box, clockwise
T, M, B = R(0, 540, 480, 700), R(0, 270, 480, 430), R(0, 0, 480, 160)  # top, middle and bottom bars
LS, RS, BOX = R(0, 0, 160, 700), R(320, 0, 480, 700), R(0, 0, 480, 700)
hole = lambda a, b, c, d: [(a, b), (c, b), (c, d), (a, d)]             # cut-out, anticlockwise
O = hole(160, 160, 320, 540)
C = [LS, T, B, R(320, 497, 480, 700), R(320, 0, 480, 209)]
S = [T, M, B, R(0, 270, 160, 700), R(320, 0, 480, 430), R(320, 497, 480, 700), R(0, 0, 160, 205)]
Y = [(0, 700), (170, 700), (240, 490), (310, 700), (480, 700), (320, 270), (320, 0), (160, 0), (160, 270)]
G = {  # character: (width, shapes)
'A': (520, [[(0, 0), (75, 700), (445, 700), (520, 0), (377, 0), (355, 163), (165, 163), (143, 0)], [(192, 320), (328, 320), (304, 540), (216, 540)]]),
'B': (480, [[(0, 0), (0, 700), (480, 700), (480, 390), (445, 350), (480, 310), (480, 0)], hole(160, 415, 320, 550), hole(160, 150, 320, 285)]),
'C': (480, C), 'D': (480, [[(0, 0), (0, 700), (385, 700), (480, 605), (480, 95), (385, 0)], O]),
'E': (480, [LS, T, B, R(0, 270, 320, 430)]), 'F': (460, [LS, R(0, 540, 460, 700), R(0, 250, 330, 410)]),
'G': (480, [LS, T, B, R(320, 497, 480, 700), R(320, 0, 480, 370), R(240, 235, 480, 370)]),
'H': (480, [LS, RS, M]), 'I': (160, [LS]), 'J': (430, [R(270, 0, 430, 700), R(0, 0, 430, 160), R(0, 0, 160, 240)]),
'K': (490, [LS, [(130, 250), (310, 700), (490, 700), (310, 250)], [(130, 450), (310, 450), (490, 0), (310, 0)]]),
'L': (390, [LS, R(0, 0, 390, 160)]),
'M': (620, [[(0, 0), (0, 700), (165, 700), (310, 390), (455, 700), (620, 700), (620, 0), (460, 0), (460, 340), (365, 130), (255, 130), (160, 340), (160, 0)]]),
'N': (480, [[(0, 0), (0, 700), (160, 700), (320, 352), (320, 700), (480, 700), (480, 0), (320, 0), (160, 348), (160, 0)]]),
'O': (480, [BOX, O]), 'P': (480, [LS, R(0, 213, 480, 700), hole(160, 370, 325, 540)]),
'Q': (480, [BOX, O, [(230, 0), (400, 0), (450, -110), (280, -110)]]),
'R': (480, [LS, R(0, 213, 480, 700), hole(160, 370, 325, 540), [(213, 213), (380, 213), (480, 0), (316, 0)]]),
'S': (480, S), 'T': (480, [T, R(160, 0, 320, 700)]), 'U': (480, [LS, RS, B]),
'V': (520, [[(0, 700), (165, 700), (260, 220), (355, 700), (520, 700), (375, 0), (145, 0)]]),
'W': (740, [[(0, 700), (155, 700), (212, 270), (295, 640), (445, 640), (528, 270), (585, 700), (740, 700), (640, 0), (450, 0), (370, 370), (290, 0), (100, 0)]]),
'X': (500, [[(0, 0), (320, 700), (500, 700), (180, 0)], [(0, 700), (180, 700), (500, 0), (320, 0)]]),
'Y': (480, [Y]), 'Z': (480, [T, B, [(0, 160), (290, 540), (480, 540), (190, 160)]]),
'0': (480, [BOX, O]), '1': (290, [R(130, 0, 290, 700), R(0, 540, 290, 700)]),
'2': (480, [T, M, B, R(320, 270, 480, 700), R(0, 0, 160, 430), R(0, 497, 160, 700)]),
'3': (480, [T, B, RS, R(130, 270, 480, 430), R(0, 497, 160, 700), R(0, 0, 160, 205)]),
'4': (500, [R(0, 200, 160, 700), R(0, 200, 500, 360), R(280, 0, 440, 700)]),
'5': (480, [T, M, B, R(0, 270, 160, 700), R(320, 0, 480, 430), R(0, 0, 160, 205)]),
'6': (480, [LS, T, M, B, R(320, 0, 480, 430), R(320, 497, 480, 700)]),
'7': (470, [R(0, 540, 470, 700), [(75, 0), (290, 540), (470, 540), (255, 0)]]),
'8': (480, [BOX, hole(160, 415, 320, 550), hole(160, 150, 320, 285)]),
'9': (480, [RS, T, M, B, R(0, 270, 160, 700), R(0, 0, 160, 205)]),
'.': (150, [R(0, 0, 150, 150)]), ',': (150, [[(0, 0), (0, 150), (150, 150), (150, 0), (90, -120), (0, -120), (45, 0)]]),
':': (150, [R(0, 60, 150, 210), R(0, 420, 150, 570)]), '-': (260, [R(0, 270, 260, 420)]), '+': (400, [R(0, 280, 400, 420), R(130, 150, 270, 550)]),
"'": (150, [R(0, 460, 150, 700)]), '!': (160, [R(0, 0, 160, 150), R(0, 230, 160, 700)]),
'?': (480, [T, R(320, 270, 480, 700), R(0, 497, 160, 700), R(160, 270, 480, 430), R(160, 220, 320, 430), R(160, 0, 320, 150)]),
'/': (380, [[(0, -40), (220, 740), (380, 740), (160, -40)]]),
'(': (260, [[(90, -60), (0, 60), (0, 640), (90, 760), (260, 760), (150, 640), (150, 60), (260, -60)]]), ')': (260, [[(0, -60), (110, 60), (110, 640), (0, 760), (170, 760), (260, 640), (260, 60), (170, -60)]]),
'%': (700, [R(0, 390, 290, 700), hole(105, 490, 185, 600), R(410, 0, 700, 310), hole(515, 100, 595, 210), [(150, 0), (420, 700), (550, 700), (280, 0)]]),
'•': (180, [R(0, 260, 180, 440)]), '·': (130, [R(0, 285, 130, 415)]),
'₹': (480, [R(0, 590, 480, 700), R(0, 410, 480, 520), R(230, 260, 390, 700), R(0, 230, 390, 340), [(0, 340), (180, 340), (450, 0), (240, 0)]]),
'$': (480, S + [R(180, 640, 300, 800), R(180, -100, 300, 60)]),
'€': (540, [[(x + 60, y) for x, y in p] for p in C] + [R(0, 385, 340, 475), R(0, 235, 340, 325)]),
'£': (480, [R(80, 0, 240, 700), R(80, 540, 480, 700), R(320, 470, 480, 700), R(0, 270, 380, 400), B]),
'¥': (480, [Y, R(40, 250, 440, 330), R(40, 100, 440, 180)]),
}
SIDE = {'T': 14, 'A': 20, 'V': 18, 'W': 18, 'Y': 14, ',': 20, '.': 20}
ALIAS = {'−': '-', '–': '-', '’': "'"}

names, glyphs, metrics, cmap = ['.notdef', 'space'], {}, {}, {32: 'space', 160: 'space', 0x202f: 'space'}
def draw(shapes, dx):
    pen = TTGlyphPen(None)
    for p in shapes:
        pen.moveTo((p[0][0] + dx, p[0][1]))
        for x, y in p[1:]: pen.lineTo((x + dx, y))
        pen.closePath()
    g = pen.glyph()
    if g.numberOfContours > 0: g.flags[0] |= 0x40   # shapes may overlap
    return g
def cw(p): return sum((b[0] - a[0]) * (b[1] + a[1]) for a, b in zip(p, p[1:] + p[:1])) > 0
glyphs['.notdef'], metrics['.notdef'] = draw([BOX, O], 27), (534, 27)
glyphs['space'], metrics['space'] = draw([], 0), (270, 0)
HOLES = {id(p) for ch in G for p in G[ch][1] if not cw(p)}
for ch, (w, shapes) in G.items():
    n = f'u{ord(ch):04X}'; s = SIDE.get(ch, 27)
    fixed = shapes
    if ch in 'VWYK¥':  # these are drawn left to right along the top, so already clockwise
        fixed = [p if cw(p) else p[::-1] for p in shapes]
    names.append(n); glyphs[n] = draw(fixed, s); metrics[n] = (w + 2 * s, s); cmap[ord(ch)] = n
    if ch.isalpha(): cmap[ord(ch.lower())] = n
for a, b in ALIAS.items(): cmap[ord(a)] = cmap[ord(b)]

fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(names); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs); fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=820, descent=-120)
fb.setupNameTable({'familyName': 'Sprout Block', 'styleName': 'Regular'})
fb.setupOS2(sTypoAscender=820, sTypoDescender=-120, sTypoLineGap=0, usWinAscent=820, usWinDescent=120, sCapHeight=700, sxHeight=700)
fb.setupPost(); fb.font.flavor = 'woff'
out = io.BytesIO(); fb.save(out); data = base64.b64encode(out.getvalue()).decode()
page = pathlib.Path(__file__).with_name('index.html'); html = page.read_text()
new, n = re.subn(r'(font-family:"Sprout Block";src:url\(data:font/woff;base64,)[^)]*', lambda m: m[1] + data, html)
if n: page.write_text(new)
print(len(data), 'characters,', 'written to index.html' if n else 'index.html has no slot for it')
