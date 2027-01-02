# History

The full release notes are in [../CHANGELOG.md](../CHANGELOG.md). This is the short version and the reasons behind recent choices.

## 3.8.1
- Strong free models looked broken: one refusal benched a whole keyless provider, and the measurement recorded the models it then skipped as failures.
- Looked for more no-key models. Did not add OpenCode Zen (its free tier is limited to OpenCode's own app) or unknown relays (they would see users' briefs).
- 11 skills added; dependency PR #122 merged.

## 3.8.0
- Refine rebuilt pages because it sent the "design a new page" prompt and re-applied a fresh theme. It now patches the page and keeps its own theme.
- One connector address (`/mcp`) with open OAuth and discovery documents, so more apps can add it.
- Learning: a refine no longer counts as a low rating; automatic scores are graded; a person's signal outweighs an automatic one; empty blueprints are not remembered.
- Studio: the right panel is three tabs (Design, Check, Export); new `.di` file type.
- Dependencies updated; node-semver and ws alerts fixed; 8 skills added.

## 3.7.0 and 3.6.x
Pause control for looping motion, real page titles, readable text floors, contrast fixes, stronger free models first.
