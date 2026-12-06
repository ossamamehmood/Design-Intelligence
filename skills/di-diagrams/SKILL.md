---
name: di-diagrams
description: Diagram and infographic design with DESIGN INTELLIGENCE - architecture and system diagrams, flows, processes, timelines, org charts, comparisons, loops and explainer graphics drawn as clean inline SVG, with one focal point, honest connections and type that reads at a glance. Use when the user wants a diagram, flowchart, architecture map, process, timeline, infographic or visual explanation, or when a diagram looks cluttered.
license: MIT
compatibility: DI tools optional. With DI: drawn in inline SVG inside any DI Studio design (posters, decks, landing pages), exported with di_render_export (SVG, PNG, PDF).
---

# DI diagrams

A diagram earns its place when it shows a relationship faster than a sentence could. If it doesn't, write the sentence.

## 1. Before drawing

- **Pick the one axis that matters.** Time (timeline), sequence (flow or process), hierarchy (tree), structure (architecture), cycle (loop) or comparison (matrix or table). One diagram, one layout grammar.
- **Try the table first.** If a three-column table says the same thing, use the table.
- **List the nodes and the relationships in words.** Two nodes that always travel together are one node. A relationship nobody would ask about doesn't need a line.

## 2. Drawing rules

- **Every connection carries information.** If the layout already shows the relationship (things in a row are a sequence), drop the line.
- **Lines run straight or with right-angle bends,** never crossing if a re-order avoids it. Arrows only where direction matters.
- **One focal point.** Highlight one or two nodes in the accent colour. Colour on five nodes is colour on none.
- **Consistent nodes.** One shape, one corner radius, one stroke width. A short type tag and a name, with an optional mono sub-label. Opaque fills, so lines never show through boxes.
- **Labels sit on or next to what they name.** No legends you have to decode, no rotated text.
- **Group with space or a faint container,** not with colour alone, so it survives greyscale printing.
- **Read direction:** left to right or top to bottom, never both at once.

## 3. Type and size

- Labels at least 12 px at the final size (20 px or more on slides). Names in the UI or display face, technical sub-labels in mono.
- Leave margin: at least one node's width of empty space around the whole diagram.

## 4. Accessibility and export

- Draw in inline SVG with a `<title>` and `<desc>` that say what the diagram shows, and give each id a unique prefix so two diagrams on one page don't clash.
- Text stays real `<text>`, so it can be read, searched and edited in Figma.
- Motion is optional and explains a sequence (a path drawing in, steps lighting in order). It runs once and respects reduced motion.

## 5. Redrawing someone else's diagram

Keep the content (nodes, relationships, groups, direction) and redraw it in the design system. Don't copy the source's coordinates, colours or fonts.

Sources: distilled from cathrynlavery/diagram-design (MIT), vendored in `external-skills/`.
