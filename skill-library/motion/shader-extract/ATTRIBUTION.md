# Attribution

`vendor/extractor/` is vendored from the **web-shader-extractor**
skill in the [lixiaolin94/skills](https://github.com/lixiaolin94/skills)
repository by **lixiaolin94**, with a 2D-Canvas extraction contribution by
[Huazi](https://github.com/HeyHuazi). Licensed **MIT**. DI moved it from `vendor/web-shader-extractor/` to `vendor/extractor/`, renamed its
`SKILL.md` to `GUIDE.md` and its skill name to `shader-extract-engine`, so it reads as part of this skill
and not as a second one; the text is otherwise unchanged.

This `shader-extract` skill (the top-level `SKILL.md` and `references/`) is a thin
wrapper adding an intake adapter for the `clone-site` coordinator and explicit
capture-backend guidance. It does not alter the vendored engine; update the vendor
folder by re-pulling upstream rather than hand-editing it.

Upstream README states the collection is released under the MIT License. Retain
this attribution and the upstream license text if you redistribute.
