# Design references

DI's agent engine designs *from* a reference, the way a designer keeps a moodboard. These are plain-text DESIGN.md
files: each one describes a design system (colours, type, spacing, components, do's and don'ts) in words a model can
follow. DI borrows the craft (type scale, rhythm, density, component treatment) and never the brand: no names, logos
or copy from a reference ever end up in a design unless the user asks for that look by name, and even then only the
look.

`scripts/refs/build_refs.py` condenses them into `apps/studio/lib/refs.json` (one card per file: palette, fonts with
free substitutes, radius and a short guide), and `apps/studio/lib/refs.ts` picks one for each brief.

## Sources

| Folder | Source | Version | Licence |
| --- | --- | --- | --- |
| `awesome-design-md/` | [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) | commit dd50aa80 (2026-12-03) | MIT, see `awesome-design-md/LICENSE` |
| `weft/` | [Donald-Edinam/weft](https://github.com/Donald-Edinam/weft) | commit 1799c75f (2026-04-07) | MIT, see `weft/LICENSE` |
| `awesome-claude-design/` | [rohitg00/awesome-claude-design](https://github.com/rohitg00/awesome-claude-design) | commit 7f60ee56 (2026-04-23) | MIT, see `awesome-claude-design/LICENSE` |

From awesome-claude-design DI keeps only what the other two folders don't already cover: five looks (Canva, Datadog,
Granola, Tavus, Toss) and its eight remixes, which blend two parent systems (Stripe × A24, Warp × Sentry and so on).
The remixes are the useful part: they show a model how to cross two design languages on purpose instead of averaging
everything into the same safe look.

The files are kept as published. Brand names inside them describe the public look of each product's site; DI is not
affiliated with any of these companies.

## Updating

Pull the newer files into the folders above, keep each LICENSE, then run:

```bash
python3 scripts/refs/build_refs.py
```
