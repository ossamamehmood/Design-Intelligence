# Worked Example: Critique and Refresh of a Cat

A personal brand logo for a developer and video editor: a geometric cat that mixes Neco-Arc with the Superintendent from *Halo 3: ODST*. `cat/before.svg` is the client's logo; `cat/after.svg` is the refresh. Read this for the Critique and Refresh modes. Every number below comes from the skill's commands; rerun them on the files to see the same output.

## 1. Critique of `cat/before.svg`

- **Verdict:** a strong silhouette (round head, swept-back ears, zigzag fringe, round eyes, one fang) whose details vanish at icon size.
- **What people recognize (must survive):** the head and ears, the fringe, the eyes and the fang.
- **What fails, most serious first:**
  1. `scale-report`: the gap between the face and the hair and the two ear-to-head gaps are about 10 units in a 700-unit frame, **0.68–0.69 px at 48 px**. At avatar size the fringe merges with the face.
  2. A dark face with light eyes leaves the fringe as a thin light line between two dark masses; the edge depends on that gap.

## 2. Refresh: what changed and why

The silhouette stays; one element is rethought (option C of the Refresh mode).

1. **The face turns light**, so the fringe becomes the edge between two tones instead of a thin gap that disappears below 48 px.
2. **The hair falls behind the head as a hood**, so the head keeps its round silhouette.
3. **The fang becomes a 7**, a wink to Bungie.
4. **The gap around the hair widens to 16.53 units**: 1.14 px at 48 px.

## 3. What the commands still report on `cat/after.svg`

Honest leftovers, kept as they are because changing them is the client's call:

- `scale-report`: the tip of each lock nearly touches the hood, an 8.71-unit gap that is 0.60 px at 48 px. Either it may merge at 48 px or it widens to 16.53 units, like the gap around the hair.
- `render-png`: everything is drawn (fills only); at 16 px the ears and eyes still read.
