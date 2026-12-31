# Treasure chest

Drag horizontally to rotate and vertically to open the lid. Compare the interactive, painted and pre-rendered views at the same angle. Inspect the outline, body, lock, treasure and lid. Export the selected pose as a PNG.

The pre-rendered atlas is included. To refresh it after model changes, set up the [Python environment](characters.md) and run these commands.

```sh
uv pip install --python .venv/bin/python -r adapters/spritekiln/volume-requirements.txt
node studio.mjs volume examples/chest chest
node studio.mjs build examples/chest
node studio.mjs verify examples/chest
```
