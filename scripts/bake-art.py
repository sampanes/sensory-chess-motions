"""Bake an art sheet into small SVG paths for the game.

usage: python scripts/bake-art.py [friends|treats|rocks|slime|crossroads|road|meadow|strips|all]   write the TS file(s)
       python scripts/bake-art.py [which] --check    fail if a file is stale or over budget
       python scripts/bake-art.py [which] --preview DIR   also write each snapped piece as a PNG
A sheet that is not in art/sheets/ yet is skipped with a note (its prompt is in
docs/ART_PROMPTS.md), so --check passes until the sheet arrives.

Steps, per piece:
  1. cut the sheet apart on its empty bands (rows, then columns), in reading order;
  2. place it on one shared square canvas (the same scale for every piece on the sheet; friends
     stand on one baseline, everything else is centered), shrunk smoothly;
  3. snap every solid pixel to the nearest of the piece's own colors (its palette below), so the
     traced shapes come out flat and few;
  4. trace with vtracer and keep each path with its role (friends: the game paints them) or its
     palette color (treats and rocks: drawn as they are).

Needs: pip install vtracer pillow numpy (and scipy, for the strips)
"""

import argparse
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SHEETS = ROOT / 'art' / 'sheets'

# One recipe per sheet. `palette` lists, per piece and in sheet order, the colors to snap to:
# sampled from the sheet once it exists, until then the colors its prompt asks for. `roles`:
# write the palette names (the game paints them) instead of the colors themselves.
GREEN, GREEN_DARK = '#22c55e', '#15803d'
RECIPES = {
    'friends': {
        'sheet': '01-friend-bodies.png',
        'out': 'src/ui/friendBodies.ts',
        'layout': 'stand',
        'roles': True,
        'budget': 6000,
        'palette': {
            'king': {'fill': '#fcb70b', 'dark': '#903600', 'ruby': '#e8141b', 'sapphire': '#1e74e0'},
            'queen': {'fill': '#fb88b2', 'dark': '#a60b44'},
            'rook': {'fill': '#6db5fb', 'dark': '#013fbd'},
            'bishop': {'fill': '#b58df9', 'dark': '#4f1cb2'},
            'knight': {'fill': '#fca335', 'dark': '#963701', 'shade': '#dc7820'},
            'pawn': {'fill': '#83f5ae', 'dark': '#036c25'},
        },
        'open': 'export const FRIEND_BODIES: Record<Kind, readonly (readonly [BodyRole, string])[]> = {',
        'head': [
            '// Each friend is a stack of paths, bottom first, in the 0..100 box FriendArt draws in.',
            "// A role is painted by the game: fill and dark are the friend's two colors, shade sits",
            "// between them, ruby and sapphire are the king's jewels.",
            '',
            "import type { Kind } from '../core/types.ts';",
            '',
            "export type BodyRole = 'fill' | 'dark' | 'shade' | 'ruby' | 'sapphire';",
            '',
        ],
    },
    'treats': {
        'sheet': '03-treats.png',
        'out': 'src/ui/treatArt.ts',
        'layout': 'center',
        'roles': False,
        'budget': 5500,
        'palette': {
            'berry': {'red': '#ef4444', 'dark': '#991b1b', 'seed': '#fde68a', 'leaf': GREEN, 'leafDark': GREEN_DARK},
            'star': {'gold': '#facc15', 'dark': '#ca8a04'},
            'carrot': {'orange': '#f97316', 'dark': '#c2410c', 'leaf': GREEN, 'leafDark': GREEN_DARK},
            'cupcake': {'cup': '#60a5fa', 'cupDark': '#1d4ed8', 'frosting': '#fbcfe8', 'frostingDark': '#db2777', 'cherry': '#ef4444'},
            'apple': {'red': '#f87171', 'dark': '#b91c1c', 'stem': '#78350f', 'leaf': GREEN, 'leafDark': GREEN_DARK, 'shine': '#fecaca'},
            'candy': {'lilac': '#c8a0f8', 'dark': '#6018b8', 'stripe': '#9050e0'},  # sampled from the sheet
            'cookie': {'dough': '#f0a848', 'dark': '#783808'},  # the sheet's chips are the outline brown
        },
        'open': 'export const TREAT_PATHS: Record<TreatKind, readonly (readonly [string, string])[]> = {',
        'head': [
            '// Each treat is a stack of [color, path] pairs, bottom first, in the 0..100 box TreatArt',
            '// draws in.',
            '',
            "import type { TreatKind } from '../content/worlds.ts';",
            '',
        ],
    },
    'rocks': {
        'sheet': '04-rocks.png',
        'out': 'src/ui/rockArt.ts',
        'layout': 'center',
        'roles': False,
        'budget': 4000,
        'palette': {
            # left to right on the sheet
            'plain': {'gray': '#a8a29e', 'dark': '#57534e'},
            'moss': {'gray': '#a8a29e', 'dark': '#57534e', 'moss': '#84cc16', 'mossdark': '#4d7c0f'},
            'crack': {'gray': '#a8a29e', 'dark': '#57534e'},
        },
        'open': 'export const ROCK_PATHS: Record<string, readonly (readonly [string, string])[]> = {',
        'head': [
            '// Three rocks, so a board with several does not look stamped. Each is a stack of',
            '// [color, path] pairs, bottom first, in the 0..100 box RockArt draws in.',
            '',
        ],
    },
    'slime': {
        'sheet': '08-slime.png',
        'out': 'src/ui/slimeArt.ts',
        'layout': 'center',
        'roles': False,
        'budget': 4000,
        'palette': {
            # left to right on the sheet; the face is drawn by code (SlimeArt), like the friends'
            'body': {'fill': '#a3e635', 'dark': '#3f6212', 'bubble': '#ecfccb', 'shine': '#ffffff'},
            'goo': {'fill': '#a3e635', 'dark': '#3f6212'},
            'sparkle': {'gold': '#fcd34d', 'dark': '#b45309', 'white': '#ffffff'},
        },
        'open': 'export const SLIME_PATHS: Record<string, readonly (readonly [string, string])[]> = {',
        'head': [
            '// The slime lab: the slime body (no face: SlimeArt draws it), the goo that drips over a',
            '// gobbled friend, and the sparkle where magic lands. Each is a stack of [color, path]',
            '// pairs, bottom first, in the 0..100 box they are drawn in.',
            '',
        ],
    },
    'crossroads': {
        'sheet': '09-crossroads.png',
        'out': 'src/ui/crossroadsArt.ts',
        'layout': 'center',
        'roles': False,
        # Two little scenes (a wavy meadow edge, flowers, a bush, a mushroom), not single stickers.
        'budget': 16000,
        # The tracer lays the grass down as one rectangle over the whole canvas and cuts the patch out
        # of it with background-colored shapes, which are dropped here. So the grass takes the outer
        # edge of this color's shape (the patch's outline) instead.
        'ground': 'grassdark',
        'palette': {
            # left to right on the sheet: the fork of two, the fork of three. Colors sampled from the sheet.
            'two': {'grass': '#b9e495', 'grassdark': '#5f9a38', 'road': '#efc07f', 'roaddark': '#8c3c02', 'petal': '#ffa4a9', 'petaldark': '#c3335a', 'yolk': '#fddb40', 'bush': '#70b736', 'bushdark': '#2a6718', 'cap': '#f15447', 'capdark': '#a12716', 'white': '#f9f6f3', 'stem': '#fce9bd'},
            'three': {'grass': '#b9e495', 'grassdark': '#5f9a38', 'road': '#efc07f', 'roaddark': '#8c3c02', 'petal': '#ffa4a9', 'petaldark': '#c3335a', 'yolk': '#fddb40', 'bush': '#70b736', 'bushdark': '#2a6718', 'cap': '#f15447', 'capdark': '#a12716', 'white': '#f9f6f3', 'stem': '#fce9bd'},
        },
        'open': 'export const CROSSROADS_PATHS: Record<string, readonly (readonly [string, string])[]> = {',
        'head': [
            '// The crossroads of the two-move helper puzzles: one road forking into two paths, and into',
            '// three, each on its patch of meadow. Scenery only: ForkSign draws the markers on the round',
            '// clearings where the paths end. Each is a stack of [color, path] pairs, bottom first, in the',
            '// 0..100 box it is drawn in.',
            '',
        ],
    },
    'road': {
        'sheet': '10-road.png',
        'out': 'src/ui/roadArt.ts',
        'layout': 'center',
        'roles': False,
        'budget': 16000,
        'ground': 'grassdark',  # as for the crossroads
        'palette': {
            # left to right on the sheet: the road of two clearings, the road of three. The crossroads' colors.
            'two': {'grass': '#b9e495', 'grassdark': '#5f9a38', 'road': '#efc07f', 'roaddark': '#8c3c02', 'petal': '#ffa4a9', 'petaldark': '#c3335a', 'yolk': '#fddb40', 'bush': '#70b736', 'bushdark': '#2a6718', 'cap': '#f15447', 'capdark': '#a12716', 'white': '#f9f6f3', 'stem': '#fce9bd'},
            'three': {'grass': '#b9e495', 'grassdark': '#5f9a38', 'road': '#efc07f', 'roaddark': '#8c3c02', 'petal': '#ffa4a9', 'petaldark': '#c3335a', 'yolk': '#fddb40', 'bush': '#70b736', 'bushdark': '#2a6718', 'cap': '#f15447', 'capdark': '#a12716', 'white': '#f9f6f3', 'stem': '#fce9bd'},
        },
        'open': 'export const ROAD_PATHS: Record<string, readonly (readonly [string, string])[]> = {',
        'head': [
            '// The road of the helper puzzles: one winding road through two round clearings, and through',
            '// three, each on its patch of meadow, a pair with the crossroads. Scenery only: RoadSign draws',
            '// the markers on the clearings, one per move. Each is a stack of [color, path] pairs, bottom',
            '// first, in the 0..100 box it is drawn in.',
            '',
        ],
    },
    'meadow': {
        'sheet': '11-meadow.png',
        'out': 'src/ui/meadowArt.ts',
        'layout': 'center',
        'roles': False,
        'budget': 3500,
        'palette': {
            # reading order on the sheet; sampled from it
            'flag': {'pole': '#8ebe36', 'poledark': '#295906', 'red': '#fc3327', 'reddark': '#8c0901'},
            'pink': {'petal': '#fc9696', 'dark': '#b72942', 'yolk': '#fdce37'},
            'blue': {'petal': '#65c5fa', 'dark': '#0161a8', 'yolk': '#fdcd3a'},
            'bush': {'leaf': '#74b333', 'dark': '#245305'},
            'mushroom': {'cap': '#fc3926', 'dark': '#921b01', 'stem': '#fcdaa4', 'white': '#fdfcfc'},
            'tuft': {'leaf': '#599821', 'dark': '#214d03'},
            'pebbles': {'stone': '#aeadac', 'dark': '#4e4d4d'},
            'tree': {'leaf': '#75b336', 'dark': '#265506', 'trunk': '#d27c2a', 'trunkdark': '#7c3501'},
            'pond': {'water': '#51c1fa', 'dark': '#0262a8', 'pad': '#95c53a', 'paddark': '#2c5c08'},
            'stump': {'bark': '#d47d2d', 'dark': '#7c3201', 'top': '#fcdaa2', 'ring': '#da9246'},
        },
        'open': 'export const MEADOW_PATHS: Record<MeadowKind, readonly (readonly [string, string])[]> = {',
        'box': 'export const MEADOW_BOX: Record<MeadowKind, readonly [number, number, number, number]> = {',
        'head': [
            '// The meadow stickers: the flag that stands on a finished clearing, and scenery to set on',
            "// the grass of a road. John's art (docs/ART_PROMPTS.md, sheet 11). Each is a stack of",
            '// [color, path] pairs, bottom first, in a shared 0..100 box (one scale for all of them);',
            '// MEADOW_BOX is the part of that box each one really fills: [left, top, width, height].',
            '',
            "export type MeadowKind = 'flag' | 'pink' | 'blue' | 'bush' | 'mushroom' | 'tuft' | 'pebbles' | 'tree' | 'pond' | 'stump';",
            '',
        ],
    },
    'strips': {
        'sheet': '13-strips.png',
        'out': 'src/ui/stripArt.ts',
        'layout': 'center',
        'roles': False,
        'budget': 12000,
        'side': 600,  # drawn across the whole screen, so traced finer than the small pieces
        'digits': 2,  # and written finer: a tenth of a unit is a visible step where two slices meet
        'clean': True,  # the sheet has specks between the strips
        # Slices of one long meadow: see ribbon(). The first three are cut flat at top and bottom,
        # the cap at its top only.
        'ribbon': {'wave': 'strip', 'arch': 'strip', 'three': 'strip', 'cap': 'cap'},
        'stops': {'wave': 4, 'arch': 4, 'three': 3, 'cap': 0},
        'layers': True,  # see layers()
        'palette': {
            # top to bottom on the sheet; the colors of the crossroads and the road
            'wave': {'grass': '#b9e495', 'grassdark': '#5f9a38', 'road': '#efc07f', 'roaddark': '#8c3c02'},
            'arch': {'grass': '#b9e495', 'grassdark': '#5f9a38', 'road': '#efc07f', 'roaddark': '#8c3c02'},
            'three': {'grass': '#b9e495', 'grassdark': '#5f9a38', 'road': '#efc07f', 'roaddark': '#8c3c02'},
            'cap': {'grass': '#b9e495', 'grassdark': '#5f9a38', 'road': '#efc07f', 'roaddark': '#8c3c02'},
        },
        'open': 'export const STRIP_PATHS: Record<StripKind, readonly (readonly [string, string])[]> = {',
        'head': [
            "// The slices a road of the lab's home is stacked from. Three are strips of one long meadow,",
            '// cut straight across at top and bottom, with a winding stretch of road through four',
            '// clearings (wave, arch) or three: the road crosses the bottom cut at the left and the top',
            '// cut at the right. The cap is the rounded end of the meadow, where the road starts.',
            "// John's art (docs/ART_PROMPTS.md, sheet 13). The bake straightened them so that every cut",
            '// is the same across (or its mirror image): the sides, the road and its sand sit at the same',
            '// places, so any slice joins any other, turned over as needed. Each is a stack of',
            '// [color, path] pairs, bottom first, in a shared 0..100 box; the art runs a little past its',
            '// cuts, so the game clips it there. STRIP_TAGS is what the bake found, in the same box.',
            '',
            "export type StripKind = 'wave' | 'arch' | 'three' | 'cap';",
            '',
            'export interface StripTag {',
            '  /** Where it is cut: the top cut, and the bottom one (for the cap, the end of its art). */',
            '  cut: readonly [number, number];',
            '  /** The left and right edge of the meadow at a cut, the same on every slice. */',
            '  side: readonly [number, number];',
            '  /** The middle of each clearing, left to right: walking order, as drawn. */',
            '  stops: readonly (readonly [number, number])[];',
            '  /** How big a clearing is: its radius, outline and all. */',
            '  r: number;',
            '  /** Free grass, biggest first: the middle and radius of a round spot nothing is on. */',
            '  grass: readonly (readonly [number, number, number])[];',
            '}',
            '',
        ],
    },
}
MIRROR: set = set()  # the friends sheet's knight already faces left, like the game's

# Keys the tracer sees: one far-apart color per palette entry, in palette order.
# (The first eight are the original set; the rest were added for the crossroads, which has thirteen colors.)
KEYS = [(255, 0, 0), (0, 0, 255), (0, 255, 0), (255, 0, 255), (0, 255, 255), (255, 255, 0), (128, 0, 0), (0, 0, 128),
        (0, 128, 0), (128, 0, 128), (0, 128, 128), (128, 128, 0), (255, 128, 0), (0, 0, 0)]
BACK = (255, 255, 255)

# The shared canvas. stand: the tallest piece fills TALL of it and everyone stands at BASE.
# center: the biggest piece fills FIT of it, each one centered.
TALL = 0.88
BASE = 0.90
FIT = 0.84
# The canvas is traced at this many pixels a side: fewer pixels, fewer curve pieces.
TRACE_SIDE = 300


def runs(v, least):
    out, start = [], None
    for i, on in enumerate(list(v) + [False]):
        if on and start is None:
            start = i
        elif not on and start is not None:
            if i - start >= least:
                out.append((start, i))
            start = None
    return out


def cut(sheet, count, clean=False):
    a = np.array(sheet.convert('RGBA'))
    solid = a[:, :, 3] > 128
    if clean:
        # Drop the specks a generator leaves between the pieces.
        from scipy import ndimage
        blobs, n = ndimage.label(solid)
        small = np.nonzero(ndimage.sum(solid, blobs, range(1, n + 1)) < solid.size / 500)[0] + 1
        a[np.isin(blobs, small)] = 0
        solid = a[:, :, 3] > 128
    pieces = []
    for y0, y1 in runs(solid.any(axis=1), 40):
        for x0, x1 in runs(solid[y0:y1].any(axis=0), 40):
            sub = solid[y0:y1, x0:x1]
            ys = np.nonzero(sub.any(axis=1))[0]
            pieces.append(a[y0 + ys[0]:y0 + ys[-1] + 1, x0:x1])
    if len(pieces) != count:
        sys.exit(f'expected {count} pieces on the sheet, found {len(pieces)}')
    return pieces


def snap(piece, palette):
    """Every solid pixel becomes its nearest palette color's key; the rest is background."""
    rgb = piece[:, :, :3].astype(int)
    names = list(palette)
    refs = np.array([[int(palette[n][i:i + 2], 16) for i in (1, 3, 5)] for n in names])
    d = ((rgb[:, :, None, :] - refs[None, None, :, :]) ** 2).sum(axis=3)
    pick = d.argmin(axis=2)
    out = np.zeros(piece.shape[:2] + (3,), dtype=np.uint8)
    out[:] = BACK
    solid = piece[:, :, 3] > 128
    for k in range(len(names)):
        out[solid & (pick == k)] = KEYS[k]
    return out


def place(piece, side, mirror, layout, trace_side=TRACE_SIDE):
    """The raw piece on the shared canvas, shrunk smoothly to the size it is traced at (then snapped)."""
    h, w = piece.shape[:2]
    canvas = np.zeros((side, side, 4), dtype=np.uint8)
    top = round(BASE * side) - h if layout == 'stand' else (side - h) // 2
    left = (side - w) // 2
    canvas[top:top + h, left:left + w] = piece[:, ::-1] if mirror else piece
    return np.array(Image.fromarray(canvas).resize((trace_side, trace_side), Image.LANCZOS))


def trace(canvas, names):
    # vtracer 0.6.15 on Python 3.14 crashes when given any setting, so it runs on its
    # defaults (color, stacked, spline). The snapped canvas holds only a few key colors
    # far apart, which is what the defaults need.
    import tempfile
    import vtracer
    with tempfile.TemporaryDirectory() as tmp:
        src, dst = Path(tmp) / 'in.png', Path(tmp) / 'out.svg'
        Image.fromarray(canvas).save(src)
        vtracer.convert_image_to_svg_py(str(src), str(dst))
        svg = dst.read_text(encoding='utf-8')
    keys = KEYS[:len(names)] + [BACK]
    paths = []
    for m in re.finditer(r'<path d="([^"]+)" fill="#([0-9A-Fa-f]{6})" transform="translate\(([-\d.]+),([-\d.]+)\)"', svg):
        d, hexc, tx, ty = m.group(1), m.group(2), float(m.group(3)), float(m.group(4))
        rgb = tuple(int(hexc[i:i + 2], 16) for i in (0, 2, 4))
        k = min(range(len(keys)), key=lambda i: sum((x - y) ** 2 for x, y in zip(rgb, keys[i])))
        if k == len(names):
            continue
        paths.append((names[k], d, tx, ty))
    return paths


def to_units(d, tx, ty, scale, digits=1):
    """Path data in the game's 0..100 box, one decimal (or `digits`), curves relative (shorter)."""
    def r(v):
        return round(v * 10 ** digits) / 10 ** digits

    def f(v):
        t = f'{v:.{digits}f}'.rstrip('0').rstrip('.')
        t = '0' if t == '-0' else t
        return t.replace('0.', '.', 1) if t.startswith(('0.', '-0.')) else t

    out, here, nums, cmd = [], (0.0, 0.0), [], None
    for tok in re.findall(r'[A-Za-z]|-?\d+(?:\.\d+)?', d) + ['Z']:
        if tok.isalpha():
            pts = [(r((nums[i] + tx) * scale), r((nums[i + 1] + ty) * scale)) for i in range(0, len(nums), 2)]
            if cmd == 'M':
                here = pts[0]
                out.append('M' + f(here[0]) + ' ' + f(here[1]))
            elif cmd in ('C', 'L'):
                step = 3 if cmd == 'C' else 1
                for i in range(0, len(pts), step):
                    seg = pts[i:i + step]
                    out.append(cmd.lower() + ' '.join(f(x - here[0]) + ' ' + f(y - here[1]) for x, y in seg))
                    here = seg[-1]
            elif cmd == 'Z':
                out.append('z')
            elif cmd is not None:
                sys.exit(f'unexpected path command {cmd}')
            cmd, nums = tok, []
        else:
            nums.append(float(tok))
    text = ''.join(out[:-1] if out and out[-1] == 'z' and not d.rstrip().endswith('Z') else out)
    return text.replace(' -', '-')


def ribbon(pieces, kinds, palettes, wide):
    """Make slices of one long meadow join: straighten every cut to the same cross-section.

    A strip is cut flat at its top and bottom, a cap at its top only. A generator draws the cuts
    nearly alike, never exactly, so each slice is stretched a little from side to side until the
    eight places that matter on a cut (the meadow's two edges, the inside of its outline on each
    side, the road's two edges and its sand's two edges) sit where they do on every other cut: the
    bottom cut has the road at the left, the top cut is its mirror image. The stretch fades from
    one cut to the other. The last few rows at every cut are then made the very same row (the
    average of all the cuts), so the tracer sees the same thing at each of them, and that row is
    repeated past the cut, so the traced shape runs on and the game can clip it there, clean.
    All of it is done at the size the pieces are traced at (they come out `wide` pixels across, and
    go on the canvas as they are), with every mark on a whole pixel: the tracer follows pixels, so
    a mark between two pixels would land half a pixel off on a slice turned left to right.
    Returns the new pieces and, per piece, where its cuts and the meadow's sides are, in its pixels.
    """
    PAD, MORE, IN, SAME = 20, 8, 2, 1
    width = float(wide - 2 * PAD)
    shrink = width / np.mean([(p[:, :, 3] > 128).sum(axis=1).max() for p in pieces])
    pieces = [np.array(Image.fromarray(p).resize((round(p.shape[1] * shrink), round(p.shape[0] * shrink)), Image.LANCZOS))
              for p in pieces]

    def marks(piece, y, palette):
        names = list(palette)
        refs = np.array([[int(palette[n][i:i + 2], 16) for i in (1, 3, 5)] for n in names])

        def at(row):
            solid = row[:, 3] > 128
            pick = ((row[:, None, :3].astype(int) - refs[None]) ** 2).sum(axis=2).argmin(axis=1)

            def longest(which):
                on = solid & np.isin(pick, [names.index(n) for n in which])
                return max(runs(on, 1), key=lambda r: r[1] - r[0])
            xs = np.nonzero(solid)[0]
            grass = np.nonzero(solid & (pick == names.index('grass')))[0]
            (rl, rr), (sl, sr) = longest(['road', 'roaddark']), longest(['road'])
            return [xs[0], grass[0], rl, sl, sr, rr, grass[-1] + 1, xs[-1] + 1]
        step = 2 if y < piece.shape[0] / 2 else -2
        found = np.median([at(piece[y + k * step]) for k in range(3)], axis=0)
        if not (np.diff(found) > 0).all():
            sys.exit(f'a cut is not side, grass, road, grass, side: {found}')
        return found

    cuts = []
    for piece, kind, palette in zip(pieces, kinds, palettes):
        wide = (piece[:, :, 3] > 128).sum(axis=1)
        full = np.nonzero(wide >= 0.9 * wide.max())[0]
        y0 = int(full[0]) + IN
        y1 = int(full[-1]) - IN if kind == 'strip' else piece.shape[0] - 1
        cuts.append((y0, y1, marks(piece, y0, palette), marks(piece, y1, palette) if kind == 'strip' else None))
    # Every cut as a bottom cut (road at the left), measured from the meadow's left edge.
    seen = []
    for (_, _, top, bottom), kind in zip(cuts, kinds):
        if kind == 'strip':
            seen += [bottom - bottom[0], (top[-1] - top)[::-1]]
        else:
            seen.append(top - top[0])
    low = np.mean(seen, axis=0)
    low = low * width / low[-1]
    edge = (low[1] + width - low[6]) / 2
    low[1], low[6] = edge, width - edge
    low = np.round(low)
    high = (width - low)[::-1]
    out, known = [], []
    far = np.array([-5000.0, 5000.0])
    for piece, kind, (y0, y1, top, bottom) in zip(pieces, kinds, cuts):
        to = np.arange(int(width) + 2 * PAD, dtype=float)
        ask_top, ask_bottom = (high, low) if kind == 'strip' else (low, low)

        def source(ask, got):
            # Where each new column comes from: the marks go to their places, the rest follows.
            a = np.concatenate([[ask[0] + PAD + far[0]], ask + PAD, [ask[-1] + PAD + far[1]]])
            g = np.concatenate([[got[0] + far[0]], got, [got[-1] + far[1]]])
            return np.interp(to, a, g)
        from_top = source(ask_top, top)
        from_bottom = source(ask_bottom, bottom) if kind == 'strip' else from_top
        cols = np.arange(piece.shape[1])
        rows = []
        for y in range(y0, y1 + 1):
            t = (y - y0) / max(1, y1 - y0)
            x = (1 - t) * from_top + t * from_bottom
            rows.append(np.stack([np.interp(x, cols, piece[y, :, c], left=0, right=0) for c in range(4)], axis=1))
        out.append(rows)
        known.append({'cut': (MORE, MORE + y1 + 1 - y0), 'side': (PAD, PAD + width)})
    # The one row every cut gets: as a bottom cut, and turned left to right for a top cut.
    same = np.mean([row for rows, kind in zip(out, kinds)
                    for row in ([rows[0][::-1], rows[-1]] if kind == 'strip' else [rows[0]])], axis=0)
    for i, kind in enumerate(kinds):
        rows = out[i]
        first = same[::-1] if kind == 'strip' else same
        rows = [first] * (MORE + SAME) + rows[SAME:]
        if kind == 'strip':
            rows = rows[:-SAME] + [same] * (MORE + SAME)
        out[i] = np.clip(np.round(np.array(rows)), 0, 255).astype(np.uint8)
    return out, known


def layers(canvas, names):
    """A slice of meadow as four shapes, bottom first: grass, its outline, the road's outline, the sand.

    Each shape is only its own color's part of the picture, tucked a few pixels under the shape
    drawn over it. Shapes lying whole on one another would let the lower one show as a hairline
    wherever they end together: around the edge, and along every cut the game clips them at.
    """
    from scipy import ndimage
    part = {n: (canvas == KEYS[i]).all(axis=2) for i, n in enumerate(names)}
    solid = np.any(list(part.values()), axis=0)

    def grown(m):
        return ndimage.binary_dilation(m, iterations=3)
    return [
        ('grass', grown(part['grass']) & ndimage.binary_erosion(solid, iterations=2, border_value=1)),
        ('grassdark', part['grassdark']),
        ('roaddark', part['roaddark'] | (grown(part['roaddark']) & part['road'])),
        ('road', part['road']),
    ]


def tags(canvas, names, stops, scale, cut, side):
    """What the game needs to know about a slice: its cuts and sides, its clearings, its free grass."""
    from scipy import ndimage

    def mask(*which):
        return np.any([(canvas == KEYS[names.index(n)]).all(axis=2) for n in which], axis=0)

    def u(v):
        return round(float(v) * scale, 1)

    spots, r = [], 0.0
    if stops:
        # A clearing is where the road is widest. Its middle is the middle of its sand, taken well
        # inside so the roads running into it do not pull it.
        deep = ndimage.distance_transform_edt(mask('road', 'roaddark'))
        sand_deep = ndimage.distance_transform_edt(mask('road'))
        blobs, n = ndimage.label(sand_deep > 0.5 * sand_deep.max())
        if n != stops:
            sys.exit(f'expected {stops} clearings on a strip, found {n}')
        spots = sorted((x, y) for y, x in ndimage.center_of_mass(blobs > 0, blobs, range(1, n + 1)))
        r = float(np.mean(ndimage.maximum(deep, blobs, range(1, n + 1))))
    # Free grass: the roomiest round spots between the cuts, each clear of the ones already taken.
    grass_mask = mask('grass')
    grass_mask[:int(np.ceil(cut[0] / scale))] = False
    grass_mask[int(cut[1] / scale):] = False
    room = ndimage.distance_transform_edt(grass_mask)
    grass = []
    while len(grass) < 12:
        y, x = np.unravel_index(room.argmax(), room.shape)
        rad = room[y, x]
        if rad * scale < 3.2:
            break
        grass.append([u(x), u(y), u(rad)])
        yy, xx = np.ogrid[:room.shape[0], :room.shape[1]]
        room = np.minimum(room, np.maximum(np.hypot(yy - y, xx - x) - rad * 1.15, 0))
    return ('{ cut: %s, side: %s, stops: %s, r: %s,\n    grass: %s }'
            % ([round(cut[0], 2), round(cut[1], 2)], [round(side[0], 2), round(side[1], 2)],
               [[u(x), u(y)] for x, y in spots], u(r), grass))


def bake(name, preview=None):
    """The TS text for one recipe and the path size per piece; (None, {}) when the sheet is missing."""
    rec = RECIPES[name]
    sheet = SHEETS / rec['sheet']
    if not sheet.exists():
        return None, {}
    order = list(rec['palette'])
    pieces = cut(Image.open(sheet), len(order), rec.get('clean', False))
    known = [None] * len(pieces)
    if rec.get('ribbon'):
        # Made at the size they are traced at: as wide as the widest piece is on the canvas.
        pieces, known = ribbon(pieces, [rec['ribbon'][k] for k in order], [rec['palette'][k] for k in order],
                               int(rec.get('side', TRACE_SIDE) * FIT))
    if rec['layout'] == 'stand':
        side = round(max(p.shape[0] for p in pieces) / TALL)
    else:
        side = round(max(max(p.shape[:2]) for p in pieces) / FIT)
    trace_side = rec.get('side', TRACE_SIDE)
    scale = 100 / trace_side
    lines = [f'// GENERATED by scripts/bake-art.py {name} from art/sheets/{rec["sheet"]}. Do not edit.',
             *rec['head'], rec['open']]
    sizes = {}
    boxes = []
    found = []
    for key, piece, where in zip(order, pieces, known):
        palette = rec['palette'][key]
        names = list(palette)
        placed = place(piece, side, name == 'friends' and key in MIRROR, rec['layout'], trace_side)
        canvas = snap(placed, palette)
        ys, xs = np.nonzero(placed[:, :, 3] > 128)
        box = [round(float(v) * scale, 1) for v in (xs.min(), ys.min(), xs.max() + 1 - xs.min(), ys.max() + 1 - ys.min())]
        boxes.append(f'  {key}: {box},')
        if rec.get('stops'):
            # The piece sits in the middle of the shared canvas: its own pixels, in the 0..100 box.
            h, w = piece.shape[:2]
            cut_at = [((side - h) // 2 + v) * 100 / side for v in where['cut']]
            side_at = [((side - w) // 2 + v) * 100 / side for v in where['side']]
            found.append(f'  {key}: {tags(canvas, names, rec["stops"][key], scale, cut_at, side_at)},')
        if preview:
            Image.fromarray(canvas).save(Path(preview) / f'{name}-{key}-snapped.png')
        if rec.get('layers'):
            body = []
            for color, on in layers(canvas, names):
                one = np.zeros_like(canvas)
                one[:] = BACK
                one[on] = KEYS[0]
                body += [(color, to_units(d, tx, ty, scale, rec.get('digits', 1))) for _, d, tx, ty in trace(one, [color])]
        else:
            body = [(n, to_units(d, tx, ty, scale)) for n, d, tx, ty in trace(canvas, names)]
        ground = rec.get('ground')
        if ground and body and body[0][1].startswith('M0 0') and len(body[0][1]) < 120:
            edge = next(d for n, d in body if n == ground)
            outer = re.findall(r'M[^M]*', edge)[0]
            body[0] = (body[0][0], outer if outer.endswith('z') else outer + 'z')
        sizes[key] = sum(len(d) for _, d in body)
        lines.append(f'  {key}: [')
        for n, d in body:
            lines.append(f"    ['{n if rec['roles'] else palette[n]}', '{d}'],")
        lines.append('  ],')
    lines.append('};')
    if rec.get('box'):
        lines += ['', rec['box'], *boxes, '};']
    if found:
        lines += ['', 'export const STRIP_TAGS: Record<StripKind, StripTag> = {', *found, '};']
    return '\n'.join(lines) + '\n', sizes


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('which', nargs='?', default='all', choices=[*RECIPES, 'all'])
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--preview')
    args = ap.parse_args()
    failed = False
    for name in (RECIPES if args.which == 'all' else [args.which]):
        rec = RECIPES[name]
        out = ROOT / rec['out']
        text, sizes = bake(name, args.preview)
        if text is None:
            print(f'{name}: no art/sheets/{rec["sheet"]} yet, skipped (its prompt is in docs/ART_PROMPTS.md)')
            continue
        for k, v in sizes.items():
            print(f'{name:7} {k:8} {v:5} chars of path')
        over = {k: v for k, v in sizes.items() if v > rec['budget']}
        if over:
            print(f'{name}: over the {rec["budget"]}-character budget: {over}')
            failed = True
            continue
        if args.check:
            if not out.exists() or out.read_text(encoding='utf-8') != text:
                print(f'{rec["out"]} is stale: run python scripts/bake-art.py {name}')
                failed = True
            else:
                print(f'{rec["out"]} is current')
            continue
        out.write_text(text, encoding='utf-8', newline='\n')
        print(f'wrote {rec["out"]} ({len(text)} bytes)')
    if failed:
        sys.exit(1)


if __name__ == '__main__':
    main()
