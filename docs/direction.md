# Generate a sprite series

Start with a [new project](format.md). Use `examples/outpost/art-direction/style.json` as a template. Set the canvas size, padding, palette, camera, silhouette, lighting and visual language before generating the first item.

```sh
node studio.mjs style ../Harbor examples/outpost/art-direction/style.json
node studio.mjs brief ../Harbor lamp Lantern "A brass harbor lantern with a loop handle"
```

The brief returns a prompt and an optional guide. Ask Codex to generate one transparent image using that prompt. If the brief includes a reference, inspect and attach that file. Keep the original PNG.

```sh
node studio.mjs collect ../Harbor lamp ../lantern.png
node studio.mjs anchor ../Harbor lamp
node studio.mjs brief ../Harbor key Key "A brass key with a star-shaped bow"
node studio.mjs build ../Harbor
node studio.mjs verify ../Harbor
```

Anchor makes the collected image the default guide for future briefs. To override it once, pass a guide ID as the last argument to `brief`. Use a fresh ID for a different take. Inspect silhouettes, palette and alignment in the series view.
