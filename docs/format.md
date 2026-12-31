# Pixel Studio projects

Run the CLI from the plugin folder. Use a fresh project directory and your own PNG files.

```sh
node studio.mjs init ../Harbor "Harbor"
node studio.mjs add ../Harbor lamp ../lamp.png Lantern
node studio.mjs variant ../Harbor lamp night ../night.png Night
node studio.mjs check ../Harbor
node studio.mjs build ../Harbor
node studio.mjs verify ../Harbor
```

Open `../Harbor/reviews/index.html`. Build regenerates the viewer and exports. Verify checks them against current inputs. Keep edits outside `reviews/`.

## Structure

`studio.json` contains an integer `version` of 5, a `title` and an ordered `resources` array of project-relative JSON paths. Keep files inside the project. Absolute paths, parent traversal and symlinks are rejected.

```json
{
  "id": "lamp",
  "kind": "objects",
  "title": "Lantern",
  "size": [32, 32],
  "variants": [
    {"id": "day", "title": "Day", "source": "sources/images/day.png"},
    {"id": "night", "title": "Night", "source": "sources/images/night.png"}
  ]
}
```

Save this example as `assets/objects/lamp.json` with two matching PNGs and register it in `resources`. Use unique lowercase IDs. For a sprite sheet, `size` describes one frame. Give each variant matching `clips` with an `id`, `loop` flag and `frames`. Each frame has atlas coordinates `x`, `y`, duration `ms` and a local `pivot`. Optional named `points` provide anchors for `contacts`.

## Guides

[Sprite series](direction.md) · [Characters](characters.md) · [Buildings](assemblies.md) · [Maps](maps.md) · [Lighting](surfaces.md) · [Effects](effects.md) · [Volumes](volumes.md) · [Forest](panorama.md) · [Engine exports](native.md)
