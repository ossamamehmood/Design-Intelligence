# Drawing the Mark and Testing It

A logo is drawn the way a sketch is vectorized: from the subject's real contour, simplified, in clean Bézier curves, and judged on the render. Janoff's apple came from observation, not construction: he bought bags of real apples, drew them from every angle and sliced them to find the silhouette (`01-apple-process.md`, section 3). The measurements in this file come from the cat in `examples/cat.md`, drawn in a 700-unit frame.

## 1. Draw from a Reference

1. **Get a reference.** Use the client's sketch, photo or current logo when there is one. Otherwise write the subject's silhouette in three or four lines before drawing: the pose, the proportions, and where the contour swells, thins and turns ("a coati seen from the side, the body curled into a C, the ringed tail closing the circle over the head").
2. **Trace the contour, not the parts.** Follow the outline of the whole subject as one line around it. A figure built part by part (a circle for the head, a rectangle for the body, a lens for each leg) leaves floating pieces, joints that touch at a point and a stiff pose.
3. **Simplify the trace.** Remove what does not change the silhouette at 48 px. Keep what carries the gesture: a curve of the back, a tilt of the head, the taper of a tail.
4. **Fuse the idea into the shape.** The wink lives inside the silhouette (a cut, a hole, a part of the body that becomes a letter), not next to it. When the mark joins two ideas, one of them is the form the other takes.
5. **Count the pieces.** `node <skill-dir>/scripts/scale-report.ts logo.svg` lists every contour. Each separate piece needs a reason. Pieces meant to read apart need at least 1 px of space at 48 px; pieces meant to read as one overlap clearly.

## 2. Clean Bézier Paths

- **Cubic Béziers with free curvature.** A brush or pen stroke changes curvature along its length: tapers, thick-to-thin, tension before a turn. Draw that, not a chain of equal arcs. Use a true circle or a straight line only where the subject really is round or straight.
- **Nodes at extremes and turns.** Put a node where the contour reaches its leftmost, rightmost, top or bottom point, or changes direction. Extra nodes make lumps; too few make flat spots.
- **Smooth nodes have aligned handles.** At a smooth node, the incoming and outgoing handles lie on one line, so the curve continues without a kink. A corner is a node whose handles break that line on purpose.
- **Handle length sets tension.** As a rule of thumb, handles about a third of the segment's length give an even curve; longer handles push the curve toward a squarer shoulder, shorter ones toward a tighter turn. Compare the [Bézier primer](https://pomax.github.io/bezierinfo/).
- **One path, holes by direction.** Draw the ink as one `path` and cut the holes (eyes, the wink in negative space) as subpaths in the opposite direction, or use [`fill-rule="evenodd"`](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/fill-rule). The holes then stay holes in every color version.
- **Judge on the render.** Render, look, adjust a node, render again. Proportion, weight and balance are decided by eye on the real pixels, until the design "feels inevitable".

## 3. Tests Beyond Color, Monochrome and 256 / 48 / 16 px

- **Scale in numbers:** The on-screen size of a detail is `measurement × px ÷ frame width`. Anything under 1 px disappears: a 10-unit gap in a 700-unit frame measures 0.7 px at 48 px, while a 16.5-unit gap already measures 1.1 px. `node <skill-dir>/scripts/scale-report.ts logo.svg` computes it for each contour's narrowest gap to another contour, each contour's size and each stroke width. Thin parts inside one contour (a neck, a sharp tip) still need the enlarged 16 px render.
- **Real pixels:** `node <skill-dir>/scripts/render-png.ts logo.svg` writes PNGs at 256, 48 and 16 px and a sheet with the 16 px render enlarged ×8; look at the sheet before showing anything. In the HTML preview, show the 16 px PNG enlarged ×8 with [`image-rendering: pixelated`](https://developer.mozilla.org/en-US/docs/Web/CSS/image-rendering).
- **Avatar:** Most social networks crop the avatar to a circle. Compute the smallest circle that contains the mark and leave a margin of about 5 % of the frame around it; the square's inscribed circle usually cuts off the tips.
- **Dark background and watermark:** A single-color version with an [SVG mask](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/mask) made from the same shapes (ink → white, paper → black), so the face and the gaps stay cut out. With several copies on one page, each mask needs its own id (a hash of what it draws).
- **Usage mockup:** Test the logo where it will live (avatar, header, watermark at 10–25 % over an image), not only in isolation.
- **Real browser:** `render-png` draws fills only and lists what it leaves out (strokes, masks, gradients, text). Check those in a browser; stroke joins and masks can also look different there.

## 4. Traps That Already Showed Up

- **A figure assembled from primitives:** Circles, rectangles and half-moons placed side by side gave a runner whose limbs floated and touched at single points; at 16 px it broke into specks. Tracing one contour around the whole figure fixed what adjusting the pieces could not.
- **Flat tips:** With `stroke-linejoin: miter`, if `1 / sin(θ/2)` exceeds [`stroke-miterlimit`](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/stroke-miterlimit) (4 by default), the browser falls back to a bevel and the tip goes flat. Raising the limit stretches the point too far; instead, outline the stroke as a fill and draw the tip as two curves that close into a short point.
- **Straight cuts over curves:** They leave kinks and "claws". Cut with curves that meet the contour smoothly.
- **Thin lines between layers:** Two layers that share an edge leave an antialiasing line; overlap them by about 4 units so the top one covers it.
- **Invisible pieces that do work:** A cream disc on a cream background may be covering the tails of other pieces. Before removing something that "isn't visible", check what it covers.
