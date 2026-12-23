# Art prompts

Prompts for an image generator (ChatGPT or Gemini), one per sheet. Each sheet comes back as one
picture with several pieces on it; a script cuts the pieces apart, traces each into a small SVG,
and snaps its colors to the game's own palette. Today every picture in the game is hand-drawn SVG
in `src/ui/art.tsx`; these sheets are meant to replace it piece by piece, never all at once.

## What stays code, and why

- **Faces.** Eyes, mouth, cheeks and the sleepy "z" stay drawn by code on top of the art, so the
  friends keep blinking, keep their four moods (happy, sleepy, wow, grumpy) and keep one face
  across every sheet. So the friend sheets ask for bodies with NO face, and a plain smooth patch
  where the face will go.
- **Recoloring.** The gray side (guards, the grumpy king, the racing pawn) uses the friend art with
  its colors swapped by code. Each friend prompt names the two colors it uses.
- **The board, hop spots, rings and footprints.** These carry the contrast and the color-blind
  rules (dots vs rings, shapes as well as colors). They stay code.

## Sizes

The build is one HTML file (342 KB on 2026-11-12) and the art is inlined, so every byte is in the
first load. Budget: about 4 KB per traced friend or treat, 10 KB per scene, 150 KB for all of it.
Flat color with a dark outline traces to tiny SVG; shading, gradients and texture do not. A sheet
that comes back shaded gets re-rolled, not traced.

## How to run them

1. Run prompt 0 first. Keep the best result: it is the style anchor.
2. For every later prompt, attach the anchor image and keep its first line ("Same style as the
   attached picture"). The style block is repeated in full in each prompt on purpose: generators
   forget it otherwise.
3. Ask for a transparent background if the tool offers it; otherwise plain white is fine (the cut
   script flood-fills from the edges, and the dark outline protects white inside a piece).
4. Save the sheets to `art/sheets/` as `00-anchor.png`, `01-friend-bodies.png`, and so on, and add
   a line under "Results" below saying which tool made it and which roll was kept.

## The style block (inside every prompt)

```
Style: flat vector sticker art for a toddler's game. Thick, even, dark outline around every shape
(the outline is a darker shade of that shape's own color, never black). Flat solid fills only: no
gradients, no shading, no texture, no glow, no drop shadow, no highlights except where named. Round,
chunky, soft corners, nothing thin or spiky. Very few colors. No text, no letters, no numbers, no
logos anywhere. Each item sits alone in its own cell of an even grid with wide empty space around
it; nothing touches anything else. Transparent background (or plain white). Square image.
```

---

## 0. The cast (style anchor)

The six friends together, with faces, so the style is fixed before anything else. Not used in the
game directly; it may become the grown-up card's header and the "meet a friend" picture.

```
Six cute chess-piece characters standing in a row, for a wordless chess game for 2 to 4 year olds.
Each one is the real shape of its chess piece (a child should later recognize it on a real chess
board), made soft and round, with a short chubby body on a wide round base and a simple happy face:
two black dot eyes with a tiny white shine, a small curved smile, pink cheeks.
1. King: golden yellow (#fcd34d, outline #b45309). A crown with a small cross on top; three round
   jewels on the crown band (red, blue, red).
2. Queen: pink (#f9a8d4, outline #be185d). A pointed crown with three round balls on its tips.
3. Rook: sky blue (#93c5fd, outline #1d4ed8). A castle tower top with three square notches.
4. Bishop: lilac (#c4b5fd, outline #6d28d9). A tall rounded hat like a raindrop, a small ball on
   top, and one diagonal slit across the hat.
5. Knight: orange (#fdba74, outline #c2410c). A horse head in profile facing left, with a mane;
   its face is on the horse head (one eye, a nostril, a smile).
6. Pawn: mint green (#86efac, outline #15803d). A round ball head on a small collar.
All six the same height except the pawn, which is a little shorter. Six cells in one row.
Style: flat vector sticker art for a toddler's game. Thick, even, dark outline around every shape
(the outline is a darker shade of that shape's own color, never black). Flat solid fills only: no
gradients, no shading, no texture, no glow, no drop shadow, no highlights except where named. Round,
chunky, soft corners, nothing thin or spiky. Very few colors. No text, no letters, no numbers, no
logos anywhere. Each item sits alone in its own cell of an even grid with wide empty space around
it; nothing touches anything else. Transparent background (or plain white). Wide image.
```

## 1. Friend bodies, no faces (the in-game friends)

```
Same style as the attached picture. The same six chess-piece characters (king, queen, rook,
bishop, knight, pawn), in the same order and the same colors, but with NO face at all: no eyes, no
mouth, no cheeks. Where the face was, leave a smooth, plain, empty area of the body color, wide
enough for a face to be drawn on later. On the knight, the plain area is the side of the horse
head. Each character uses only its two colors (fill and outline), plus the king's three jewels.
Every character faces the viewer straight on except the knight (profile, facing left). Same
height, same base width, standing on the same baseline. Grid: 3 columns, 2 rows.
Style: flat vector sticker art for a toddler's game. Thick, even, dark outline around every shape
(the outline is a darker shade of that shape's own color, never black). Flat solid fills only: no
gradients, no shading, no texture, no glow, no drop shadow, no highlights except where named. Round,
chunky, soft corners, nothing thin or spiky. Very few colors. No text, no letters, no numbers, no
logos anywhere. Each item sits alone in its own cell of an even grid with wide empty space around
it; nothing touches anything else. Transparent background (or plain white). Square image.
```

## 2. Friends dressed up as real chess pieces (milestone 5, "friends into pieces")

**Not to be generated (John, 2026-11-24):** a real Staunton set should be a real, existing drawing,
not a diffusion roll. Use an open-licensed set instead (for example Cburnett's SVG pieces on Wikimedia
Commons, offered under BSD among others; check each file's license and credit it). The prompt below is
kept only as a record.

The finished "set up the board" puzzle uses Cburnett's original black and white illustrations.
Sources and license are recorded in [the artwork notice](../src/assets/staunton/LICENSE.txt).

```
Same style as the first attached picture. The same six characters, now dressed up as real classic
(Staunton) tournament chess pieces: taller and slimmer, each with the real piece's details: a
stepped round base, a thin collar ring, and the real top (king: crown with a cross; queen: crown
with a ring of small balls; rook: notched castle top; bishop: tall mitre with a slit and a small
ball; knight: a carved horse head in profile facing left; pawn: a ball on a collar). Still cute
and chubby, not realistic. All six are ivory (#fffdf3) with a dark brown-gray outline (#3f3a36),
and NO face: leave a smooth plain area where a face will be drawn later (on the knight, the side
of the horse head). Same height order as a real set: king tallest, then queen, bishop, knight,
rook, pawn shortest. The second attached picture shows the taller real-piece shapes wanted;
keep the first picture's chunky outline and flat color. Grid: 3 columns, 2 rows.
Style: flat vector sticker art for a toddler's game. Thick, even, dark outline around every shape
(the outline is a darker shade of that shape's own color, never black). Flat solid fills only: no
gradients, no shading, no texture, no glow, no drop shadow, no highlights except where named. Round,
chunky, soft corners, nothing thin or spiky. Very few colors. No text, no letters, no numbers, no
logos anywhere. Each item sits alone in its own cell of an even grid with wide empty space around
it; nothing touches anything else. Transparent background (or plain white). Square image.
```

## 3. Treats

Seven treats. Each must be told apart by its outline alone (the color-blind rule), so the prompt
asks for clearly different silhouettes.

```
Same style as the attached picture. Seven treats for the chess characters to munch, each with a
clearly different outline so they can be told apart even in black and white:
1. Berry: a round red strawberry (#ef4444, outline #991b1b) with pale yellow seeds (#fde68a) and a
   green leafy cap (#22c55e, outline #15803d).
2. Star: a fat five-point star, golden yellow (#facc15, outline #ca8a04), rounded tips.
3. Carrot: an orange carrot (#f97316, outline #c2410c), point down, with green leaves on top
   (#22c55e).
4. Cupcake: a blue paper cup (#60a5fa, outline #1d4ed8) with pink swirled frosting (#fbcfe8,
   outline #db2777) and a red cherry on top (#ef4444).
5. Apple: a round red apple (#f87171, outline #b91c1c) with a brown stem (#78350f) and one green
   leaf (#22c55e).
6. Candy: a wrapped candy with twisted ends, lilac (#c4b5fd, outline #6d28d9) with darker purple
   stripes (#a78bfa).
7. Cookie: a round golden-brown cookie (#d6a064, outline #92400e) with dark chocolate chips
   (#5b3a1a).
All the same size. No faces. Grid: 4 columns, 2 rows (the last cell empty).
Style: flat vector sticker art for a toddler's game. Thick, even, dark outline around every shape
(the outline is a darker shade of that shape's own color, never black). Flat solid fills only: no
gradients, no shading, no texture, no glow, no drop shadow, no highlights except where named. Round,
chunky, soft corners, nothing thin or spiky. Very few colors. No text, no letters, no numbers, no
logos anywhere. Each item sits alone in its own cell of an even grid with wide empty space around
it; nothing touches anything else. Transparent background (or plain white). Square image.
```

## 4. Rocks

Boulders block a square. Three variants so a board with several rocks does not look stamped.

```
Same style as the attached picture. Three different round gray boulders that block a path in a
garden game: each a lumpy, friendly stone that fills most of its cell, gray (#a8a29e, outline
#57534e), one with a small green moss patch (#84cc16), one with a single crack line, one plain.
No faces. Grid: 3 columns, 1 row.
Style: flat vector sticker art for a toddler's game. Thick, even, dark outline around every shape
(the outline is a darker shade of that shape's own color, never black). Flat solid fills only: no
gradients, no shading, no texture, no glow, no drop shadow, no highlights except where named. Round,
chunky, soft corners, nothing thin or spiky. Very few colors. No text, no letters, no numbers, no
logos anywhere. Each item sits alone in its own cell of an even grid with wide empty space around
it; nothing touches anything else. Transparent background (or plain white). Wide image.
```

## 5. Home-screen bubbles (scenery only)

The home screen is a row of round bubbles. Today each is a flat sky color with friends drawn on
top. These are the backdrops only: code keeps drawing the friends in front, so the scenes have NO
characters. Seven worlds plus four modes.

```
Same style as the attached picture. Eleven small round landscape scenes, each inside a circle, for
the buttons of a toddler's game. Very simple: a sky, one or two hills or shapes, at most one small
detail. The lower middle of every circle is left empty and calm (characters will stand there
later). No characters, no animals, no people, no faces.
1. Sunny meadow, pale yellow sky (#fef3c7), a small sun.
2. Blue hills with a tiny far-away castle, pale blue sky (#dbeafe).
3. Lilac hills with a tiny pointed tower, pale lilac sky (#ede9fe).
4. A flower garden, pale pink sky (#fce7f3), a few round flowers.
5. Orange autumn hills with one round tree, pale peach sky (#ffedd5).
6. A green field with a short dirt path going away, pale green sky (#dcfce7).
7. A rainbow over soft hills, pale sky blue (#e0f2fe).
8. Night: dark blue sky, a crescent moon, three stars, dark hills.
9. Tall grass at the edge of a garden, pale lime sky (#ecfccb) (a place to tiptoe).
10. A straight path with a finish line of small flags at the top, pale sky blue (#e0f2fe).
11. A big round sun with no face, rising over a hill, warm morning sky.
Grid: 4 columns, 3 rows (the last cell empty).
Style: flat vector sticker art for a toddler's game. Thick, even, dark outline around every shape
(the outline is a darker shade of that shape's own color, never black). Flat solid fills only: no
gradients, no shading, no texture, no glow, no drop shadow, no highlights except where named. Round,
chunky, soft corners, nothing thin or spiky. Very few colors. No text, no letters, no numbers, no
logos anywhere. Each item sits alone in its own cell of an even grid with wide empty space around
it; nothing touches anything else. Transparent background (or plain white). Square image.
```

## 6. The teaching hand and the buttons

The game has no words, so the buttons and the hand that teaches the first puzzle are the only
instructions a kid gets. Low priority: the code-drawn ones work; this sheet only matters if the
new friends make the old buttons look out of place.

```
Same style as the attached picture. Eight simple icons for a wordless toddler game, each one bold
and readable at thumb size:
1. A small chubby cartoon hand pointing with one finger, skin tone peach (#fcd9b8, outline
   #b07a52), seen from the back, finger pointing up and to the left.
2. Home: a little house, white (#ffffff) with a dark slate outline (#334155).
3. Go: a big right-pointing arrow, green (#22c55e, outline #15803d).
4. Start over: a circular arrow going around, white with a dark slate outline.
5. A gear, white with a dark slate outline.
6. A filled star, golden yellow (#facc15, outline #ca8a04).
7. An empty star, only the outline (#ca8a04).
8. A round sun with short rays, golden yellow, no face.
Grid: 4 columns, 2 rows.
Style: flat vector sticker art for a toddler's game. Thick, even, dark outline around every shape
(the outline is a darker shade of that shape's own color, never black). Flat solid fills only: no
gradients, no shading, no texture, no glow, no drop shadow, no highlights except where named. Round,
chunky, soft corners, nothing thin or spiky. Very few colors. No text, no letters, no numbers, no
logos anywhere. Each item sits alone in its own cell of an even grid with wide empty space around
it; nothing touches anything else. Transparent background (or plain white). Square image.
```

## 7. App icon

What sits on the tablet's home screen. One picture, filling the square, with the subject inside the
middle 80% so Android's round mask does not cut it.

```
Same style as the attached picture. An app icon: the golden king character (with his happy face)
hopping happily over a pale green checkered meadow (#eaf7d8 and #bfe6a4), a red strawberry beside
him. Square, filled edge to edge with the meadow; the king and the berry stay inside the middle 80%
of the square. No text. Flat colors, thick outlines, no gradients.
```

---

## 8. The slime (slime lab, `#/lab/slime`)

The slime that stands in for the grumpy king in the slime lab. Like the friends, its face stays code
(so it can squint, grin and stick its tongue out), so the body comes with a plain face patch. The goo
is what drips over a gobbled friend; the sparkle is what lands where magic hits. The beams, the
knight's lob and the protector's bubble stay code: they stretch and move along a path, which a
picture cannot do. Save as `art/sheets/08-slime.png`.

```
Same style as the attached picture. Three items for a toddler's puzzle game. 1: a friendly blob of
green slime (#a3e635, outline #3f6212), a soft round dome with a wide wobbly bottom edge and two or
three small drips, about as wide as it is tall, filling most of its cell; one small white shine mark
at the top left and two tiny pale bubbles inside (#ecfccb). NO face: leave a smooth plain area in the
middle of the dome where a face will go. 2: a sheet of the same slime goo, wider than tall, with five
or six rounded drips hanging down, as if poured over something. 3: a chunky four-point sparkle star,
yellow (#fde047, outline #ca8a04), with two tiny white dots beside it. Grid: 3 columns, 1 row.
Style: flat vector sticker art for a toddler's game. Thick, even, dark outline around every shape
(the outline is a darker shade of that shape's own color, never black). Flat solid fills only: no
gradients, no shading, no texture, no glow, no drop shadow, no highlights except where named. Round,
chunky, soft corners, nothing thin or spiky. Very few colors. No text, no letters, no numbers, no
logos anywhere. Each item sits alone in its own cell of an even grid with wide empty space around
it; nothing touches anything else. Transparent background (or plain white). Wide image.
```

---

## 9. The crossroads (helpers in two moves, `#/lab/help2`)

When the slime's side has two or three answers, the kid plays each one out in turn. A small picture
at the bottom of the screen says which one this is, the way the footprints count hops: one road
forks into a path per answer. There are never more than three answers, so two pictures cover it.
The markers stay code and are drawn on top at the path ends (`ENDS` in `src/ui/ForkSign.tsx`): the
end of the path being played throbs, and a little flag is planted on each finished one. So the
pictures are scenery only, with EMPTY round clearings where the paths end, and the clearings in
the same places every time. Save as `art/sheets/09-crossroads.png`, bake it
(`python scripts/bake-art.py crossroads`), and set `ENDS` to where the clearings really landed.

```
Same style as the attached picture. Two items for a toddler's puzzle game, each a tiny cute
crossroads seen from above, on a small rounded patch of meadow grass (#bfe6a4, outline #6aa84f).
1: a sandy dirt road (#e7c48d, outline #92400e) that starts at the bottom middle of the patch, goes
straight up a short way, then forks into TWO paths curving apart, one to the upper left and one to
the upper right. Each path ends in a round sandy clearing, the same size, both at the same height
near the top, one a quarter of the way in from the left edge and one a quarter in from the right.
2: the same patch and road, but forking into THREE paths: upper left, straight up, upper right,
each ending in a round sandy clearing of that same size, evenly spaced along the top. The clearings
are EMPTY: nothing stands on them, no signs, no arrows, no characters, no flags. A few chunky
details on the grass only, well away from the roads and clearings: two or three small flowers
(#f9a8d4), one round bush, one little mushroom. Both items the same size and drawn the same way, so
they read as a pair. Grid: 2 columns, 1 row.
Style: flat vector sticker art for a toddler's game. Thick, even, dark outline around every shape
(the outline is a darker shade of that shape's own color, never black). Flat solid fills only: no
gradients, no shading, no texture, no glow, no drop shadow, no highlights except where named. Round,
chunky, soft corners, nothing thin or spiky. Very few colors. No text, no letters, no numbers, no
logos anywhere. Each item sits alone in its own cell of an even grid with wide empty space around
it; nothing touches anything else. Transparent background (or plain white). Wide image.
```

---

## 10. The road (helpers in two moves, and three when they come)

The crossroads says which answer; this says which move. One winding road runs through a round
clearing per move, bottom to top, and sits beside the crossroads at the bottom of the screen
(`RoadSign` in `src/ui/ForkSign.tsx`): the clearing of the move to make throbs, and a flag stands on
each move already made. It starts over for each answer. A true picture of a puzzle in three moves
would be a tree with up to nine ends, so the two questions stay two pictures, and puzzles in three
moves should be kept to three lines in all. The road of three is baked and waiting for them. Attach
the crossroads sheet so the pair matches. Save as `art/sheets/10-road.png`, bake it
(`python scripts/bake-art.py road`), and set `STEPS` to where the clearings really landed.

```
Same style as the attached picture, made to sit beside it as a matching set. Two items for a
toddler's puzzle game, each a tiny cute winding road seen from above, on a small rounded patch of
meadow grass (#b9e495, wavy outline #5f9a38), the same patch shape and size as the two attached ones.
1: a sandy dirt road (#efc07f, outline #8c3c02), the same width as the attached roads, that starts
at the bottom middle of the patch and winds upward in one gentle curve with NO fork. It passes
through TWO round sandy clearings, like beads on a string: the first a little below the middle and
left of center, the second near the top and right of center, where the road ends.
2: the same patch and road, but winding in a lazy S through THREE round sandy clearings: the first
low and left of center, the second in the middle and right of center, the third near the top and
left of center, where the road ends.
Every clearing is the same size in both items, as close as possible to the clearings in the
attached picture. The clearings are EMPTY: nothing stands on them, no signs, no arrows, no
characters, no flags, no footprints. A few chunky details on the leftover grass only, well away
from the road and clearings, drawn exactly like the attached ones: one or two small pink flowers
(#ffa4a9, yellow center), one round green bush, one little red mushroom with white dots. Both items
the same size and drawn the same way, so they read as a pair with the attached forks. Grid: 2
columns, 1 row.
Style: flat vector sticker art for a toddler's game. Thick, even, dark outline around every shape
(the outline is a darker shade of that shape's own color, never black). Flat solid fills only: no
gradients, no shading, no texture, no glow, no drop shadow, no highlights except where named. Round,
chunky, soft corners, nothing thin or spiky. Very few colors. No text, no letters, no numbers, no
logos anywhere. Each item sits alone in its own cell of an even grid with wide empty space around
it; nothing touches anything else. Transparent background (or plain white). Wide image.
```

---

## 11. The meadow stickers (the lab's home roads, `#/lab/home`)

The flag that stands on a finished clearing (on a road of the lab's home, and on the crossroads and
road signs), and nine bits of scenery to set on the grass of a road. Loose stickers with nothing
under them, so the game can put them where there is room. Attach the road sheet so they match. Save
as `art/sheets/11-meadow.png` and bake it (`python scripts/bake-art.py meadow`); the baked file also
lists the box each sticker really fills (`MEADOW_BOX`), which `MeadowBit` (`src/ui/Meadow.tsx`)
uses to center and size it.

```
Same style as the attached picture, made as loose stickers to scatter on that same meadow. Ten
separate small items for a toddler's game, each drawn alone with NOTHING under it: no grass patch,
no ground, no road, no shadow.
1: a small triangular red flag on a short chunky green pole, standing straight up. 2: a pink flower
seen from above (#ffa4a9, yellow center), exactly like the attached ones. 3: the same flower in sky
blue with a yellow center. 4: a round green bush, exactly like the attached one. 5: a little red
mushroom with white dots, exactly like the attached one. 6: a tuft of grass, three chunky rounded
blades, darker green than the meadow. 7: a little pile of three round gray pebbles. 8: a small
round tree, a green ball on a short brown trunk. 9: a tiny blue pond, a rounded puddle shape with
one green lily pad. 10: a short tree stump with one ring on top.
All ten are about the same size and drawn the same way, so they read as one set with the attached
picture. No faces, no characters, no signs, no arrows. Grid: 5 columns, 2 rows.
Style: flat vector sticker art for a toddler's game. Thick, even, dark outline around every shape
(the outline is a darker shade of that shape's own color, never black). Flat solid fills only: no
gradients, no shading, no texture, no glow, no drop shadow, no highlights except where named. Round,
chunky, soft corners, nothing thin or spiky. Very few colors. No text, no letters, no numbers, no
logos anywhere. Each item sits alone in its own cell of an even grid with wide empty space around
it; nothing touches anything else. Transparent background (or plain white). Wide image.
```

---

## 12. The road islands (first try at the road strips; replaced by sheet 13)

John (2026-12-22) does not want a road that looks put together from circles and lines by code: the
map itself should be drawn, in pieces the game can stack. The first try was closed islands of
meadow, each with three or four clearings, stacked with a short code-drawn stretch of road laid
over each join. The joins showed (each island's outline ran across the road, and no two road ends
met squarely), so this sheet is no longer in the repo; sheet 13 is the same idea made to tile. Kept
for the record:

```
Same style as the attached picture, made to be stacked into one long winding road. Three items, one
above another, for a toddler's game. Each is a wide, low island of meadow grass seen from above
(#b9e495, wavy bumpy outline #5f9a38, drawn like the attached patches), a little more than twice as
wide as it is tall; all three the same width and height. On each, one sandy dirt road (#efc07f,
outline #8c3c02), the same width as the attached roads, comes in across the BOTTOM edge near the
LEFT end of the island, wanders to the right in a lazy wave through round sandy clearings, like
beads on a string, and leaves across the TOP edge near the RIGHT end. Where the road crosses the
island's edge it is simply cut off by the outline, exactly like the bottom of the attached roads.
1: FOUR clearings spread evenly from left to right, in a gentle wave: low, high, low, high.
2: FOUR clearings spread evenly from left to right, in a soft arch: the two middle ones a little
higher than the two end ones.
3: THREE clearings spread evenly from left to right: low, high, low.
Every clearing is the same size on all three islands, about one sixth as wide as the island. The
clearings are EMPTY: nothing stands on them, no signs, no arrows, no characters, no flags, no
footprints. The grass is completely BARE: no flowers, no bushes, no mushrooms, no stones, nothing
but the road and its clearings. Grid: 1 column, 3 rows.
Style: flat vector sticker art for a toddler's game. Thick, even, dark outline around every shape
(the outline is a darker shade of that shape's own color, never black). Flat solid fills only: no
gradients, no shading, no texture, no glow, no drop shadow, no highlights except where named. Round,
chunky, soft corners, nothing thin or spiky. Very few colors. No text, no letters, no numbers, no
logos anywhere. Each item sits alone in its own cell of an even grid with wide empty space around
it; nothing touches anything else. Transparent background (or plain white). Tall image.
```

---

## 13. The road strips (the lab's home roads, `#/lab/home`)

Slices of ONE long meadow, cut straight across, so they tile: three strips (four clearings in a
wave, four in an arch, three) and a rounded cap for the two ends of a chapter. A chat generator
cannot be trusted to make edges that match (nobody has shown it can), so the prompt only asks for
a seam that is simple (grass, the two side outlines and a road going straight up, cut flat), and
the bake makes it exact (`ribbon()` in `scripts/bake-art.py`): every cut is stretched a little from
side to side until the meadow's edges, its outline, the road and its sand sit at the same places as
on every other cut, the bottom cut with the road at the left and the top cut its mirror image. It
also tidies what shows up close on a big screen: the thin slivers of sky where two bumps of the
wavy side meet are closed into clean notches, the meadow's outline is drawn again as a band of one
thickness, and so is the road's (as drawn, every clearing is a whole ring, which leaves a line of
outline across the road's mouth where it runs into one: the buttons cover the clearings but not
that), the road is held straight next to a cut, and after tracing each outline is moved onto
its mark where it crosses a cut (`settle()`: the tracer's curves land a part of a pixel off, a
different part on each slice). The game paints a chapter a color at a time, so that no color
shows through along the soft edge a slice is clipped at. So
any slice joins any other, turned left to right or upside down as needed (`lay()` in
`src/ui/Trail.tsx`), and the road snakes up the screen. Fours and threes add up to any chapter
length from six up (the shortest chapter has seven puzzles). The grass is bare on purpose: the same
strip comes around many times, and the stickers of sheet 11, set on its free grass in different
spots each time, keep two copies from looking alike. Attach sheet 12's picture (or this one) so the
style carries over. Save as `art/sheets/13-strips.png` and bake it (`python scripts/bake-art.py
strips`, which needs scipy). Nothing is placed by hand: the bake also finds each strip's clearings
and free grass (`STRIP_TAGS` in `src/ui/stripArt.ts`) and fails if a strip has the wrong number of
clearings or a cut is not side, grass, road, grass, side. More strips for variety: roll this
prompt again and add them to the recipe.

```
Same style, colors and line weights as the attached picture. Redraw it as slices of ONE long meadow
that I will stack on top of each other in a game, so the slices must be cut straight across. Four
items, one above another.
Items 1, 2 and 3 are wide, low strips of meadow grass (#b9e495), about three times as wide as they
are tall, all exactly the same width and height. The LEFT and RIGHT sides of each strip keep the
wavy bumpy outline (#5f9a38) of the attached islands. The TOP and BOTTOM of each strip are
perfectly straight, flat, horizontal cuts with NO outline, as if the strip had been cut out of a
longer meadow with scissors: the grass, the side outlines and the road simply stop at the cut. On
each strip, one sandy dirt road (#efc07f, outline #8c3c02, the same width as the attached roads)
crosses the BOTTOM cut near the left end going straight up, wanders to the right in a lazy wave
through round sandy clearings, like beads on a string, and crosses the TOP cut near the right end
going straight up. The road is cut off flat at both cuts, with no outline across its end, so it
would join the road of another strip. The road is the same distance from the left end at every
bottom cut, and the same distance from the right end at every top cut.
1: FOUR clearings spread evenly from left to right, in a gentle wave: low, high, low, high.
2: FOUR clearings spread evenly from left to right, in a soft arch: the two middle ones a little
higher than the two end ones.
3: THREE clearings spread evenly from left to right: low, high, low.
Item 4 is the end piece for the bottom of the meadow: the same width as the strips but only half as
tall. Its TOP is the same straight flat cut with no outline. Its bottom is a rounded bumpy end with
the green outline running all the way around it. The road crosses its top cut near the left end,
comes straight down a short way, and stops in the grass in a small rounded end. No clearing on it.
Every clearing is the same size on all strips, about one sixth as wide as a strip, and EMPTY:
nothing stands on them, no signs, no arrows, no characters, no flags, no footprints. The grass is
completely BARE: no flowers, no bushes, no mushrooms, no stones, nothing but the road and its
clearings. Grid: 1 column, 4 rows.
Style: flat vector sticker art for a toddler's game. Thick, even, dark outline around every shape
(the outline is a darker shade of that shape's own color, never black). Flat solid fills only: no
gradients, no shading, no texture, no glow, no drop shadow, no highlights except where named. Round,
chunky, soft corners, nothing thin or spiky. Very few colors. No text, no letters, no numbers, no
logos anywhere. Each item sits alone in its own cell of an even grid with wide empty space around
it; nothing touches anything else. Transparent background (or plain white). Tall image.
```

---

## After a sheet comes back

The bake needs Python with the packages in `scripts/requirements.txt` (`pip install -r
scripts/requirements.txt`). They are pinned: the tracer decides the exact paths, so another
version can make `--check` call a baked file stale. It runs on a grown-up's computer only; the
deploy does not bake.

One script bakes every sheet: `python scripts/bake-art.py [friends|treats|rocks|all]` (`--check`
fails when an output is stale or a piece is over its budget; `--preview DIR` saves the snapped
pictures). Each sheet has a recipe in the script: the file name in `art/sheets/`, the output file,
and the colors of each piece in sheet order. It cuts the sheet on its empty bands, puts every piece
on one shared canvas (one scale; friends stand on one baseline, treats and rocks are centered),
snaps each pixel to the piece's own colors, traces with `vtracer`, and writes a TS file. Friends get
role names (fill, dark, shade, ruby, sapphire) so the game can paint them gray. Treats
(`src/ui/treatArt.ts`) and rocks (`src/ui/rockArt.ts`) keep their colors. A sheet that is not there
yet is skipped, so the recipes for treats (`03-treats.png`) and rocks (`04-rocks.png`) are ready and
waiting: drop the sheet in, sample its real colors into the recipe (`--preview` shows the snap), run
the script, then point `TreatArt` or `RockArt` at the output. Faces are drawn on top of the friends
by `FriendArt` at `FACE_AT`. Needs `pip install vtracer pillow numpy`. vtracer 0.6.15 on Python 3.14
crashes when given any setting, so the script runs it on its defaults (fine on a snapped picture).

## Results

(Which tool made each sheet, which roll was kept, and anything that had to be re-rolled.)

- **10, the road (2026-12-21):** ChatGPT, John's roll, first try, with sheet 9 attached:
  `art/sheets/10-road.png` (transparent PNG). It matched the crossroads closely enough to share its
  thirteen colors; about 12 and 14 KB of path. `STEPS` in `src/ui/ForkSign.tsx` holds the middles
  of the clearings, in walking order.

- **9, the crossroads (2026-12-21):** ChatGPT, John's roll, `art/sheets/09-crossroads.png`
  (transparent PNG). Thirteen flat colors, sampled into the recipe; about 13 and 15 KB of path, so
  its budget is 16 KB a piece (they are little scenes). The clearings came back empty and evenly
  placed; `ENDS` in `src/ui/ForkSign.tsx` holds their middles.

- **7, the app icon (2026-11-24):** John's picture (the golden king between the pink queen and the
  blue knight), kept as `art/sheets/07-app-icon.png`. Its black corners are cleared for the plain icons;
  the iPhone icon fills them with the frame purple; the Android maskable icon sits at 80% on that purple.

- **0, the anchor (2026-11-13):** ChatGPT, `art/sheets/00-anchor.png` (transparent PNG). Kept over
  Gemini's because it reads at board-square size: chunky shapes, big faces on the head. Faces sit
  on the head, so prompt 1's plain face patch lands there too.
- **Gemini's roll of prompt 0** is kept as `art/sheets/00-staunton-shapes.jpg`: taller, more real
  Staunton shapes, faces on the belly, light shading. Too fine for the board (the faces vanish when
  small), but the right shapes for prompt 2, where it is the second attached picture.
- **1, friend bodies (2026-11-13):** ChatGPT, first roll, `art/sheets/01-friend-bodies.png`. No
  faces, two colors each plus the knight's mane shade and the king's jewels. The knight faces
  left, as in the anchor (an earlier note here said right: wrong). In the game since this date.
- **4, rocks (2026-11-23):** `art/sheets/04-rocks.png` (transparent PNG), first roll. Plain, moss,
  crack, left to right; the moss has its own dark-green outline (`mossdark` in the recipe). In the
  game since this date: each rock square picks one of the three by a hash of its square.
- **8, the slime (2026-11-23):** `art/sheets/08-slime.png` (transparent PNG), first roll. Body, goo,
  sparkle, left to right (`python scripts/bake-art.py slime`). The face stays code, scaled into the
  plain middle of the dome, clear of the shine and the bubbles. In the slime lab since this date.
- **3, treats (2026-11-23):** `art/sheets/03-treats.png` (transparent PNG), first roll, in prompt order.
  The candy and cookie colors in the recipe are sampled from the sheet (ChatGPT drew them a bit off
  the prompt; the cookie's chips are its outline brown). The apple keeps its shine. The cupcake is
  the most detailed (5.3 KB of path), so treats have a 5,500-character budget. In the game since
  this date.
- **11, the meadow stickers (2026-12-22):** `art/sheets/11-meadow.png` (transparent PNG), ChatGPT,
  first roll, in prompt order. Colors in the recipe are sampled from the sheet. The flag is in the
  game since this date (the lab's home roads, and the crossroads and road signs of helpers 2); the
  nine bits of scenery wait for the road strips (sheet 12).
- **12, the road islands (2026-12-22):** ChatGPT, first roll. In the game for an hour: John saw the
  joins and called them ugly. Replaced the same day by sheet 13; the picture is not kept.
- **13, the road strips (2026-12-22):** `art/sheets/13-strips.png` (transparent PNG), ChatGPT, first
  roll: wave, arch, three, cap, top to bottom. The cuts came back flat and the road straight at
  each, as asked; the bake had only a pixel or two to straighten. John, on a big screen, still saw
  the joins at the caps (a hairline across the road, a step in its outline, ragged ticks on the
  meadow's edge); the bake's tidying and settle() are the answer, checked on a sheet of every join
  enlarged eight times. Traced at twice the usual size
  and written to two decimals (they are drawn across the whole screen, and a tenth of a unit is a
  visible step at a join), about 9 KB of path a strip. On the lab's home roads since this date,
  with the scenery of sheet 11 on their free grass.
