# Create an asset

Run `node studio.mjs doctor` from the plugin root, two levels above the skill. Run all commands there with absolute project paths.

1. Use the brief and project settings for size, palette and camera. Ask for a subject only if none is given.
2. Read `studio.json` and run `check PROJECT`. For a [new project](format.md), run `init NEW_DIR TITLE` in an authorized folder outside the plugin.
3. Import PNGs with `add` or `variant`. For [new art](direction.md), set the style and create one brief per item. Generate a transparent image with the exact prompt. Inspect and attach the guide if present. If generation is unavailable, save the brief and explain why.
4. Keep originals and manual edits. Use `collect` for generated PNGs and `anchor` for approved references. Reuse cached renders. Explain optional dependencies before rebuilding.
5. Run `build PROJECT` and `verify PROJECT`. Show `reviews/index.html` for approval. [Export](native.md) to a new folder. Preview edits before applying them and compare only verified captures.

## Study references

Search `library/assets/courses.json` by title, tags or code. Resolve paths from `library/`. Credit cited lessons. Use the techniques in original work. Keep study images out of generation inputs and exports.
