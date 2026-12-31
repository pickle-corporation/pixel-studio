# Marlow

Open Marlow to inspect four animations in eight directions. Select equipment, step through a clip and compare the skeleton with the sprite. Check planted feet and hand anchors at normal speed and frame by frame.

The project includes cached frames. To rebuild after changing a rig or palette, use a Python 3.13 environment. From a working copy of the gallery, run the following commands.

```sh
uv venv -p 3.13 .venv
uv pip install --python .venv/bin/python -r adapters/spritekiln/requirements.txt
export PIXEL_PYTHON="$PWD/.venv/bin/python"
node studio.mjs character examples/marlow marlow
node studio.mjs build examples/marlow
node studio.mjs verify examples/marlow
```

Find the rendered sheets, layers and frame data in `examples/marlow/reviews/characters/marlow/`.
