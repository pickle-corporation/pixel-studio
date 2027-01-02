# Install Pixel Studio

Use Node.js 22.15+ and the [terminal commands in the README](../README.md). Paste a sample prompt into a new Codex chat.

## Local install

From an extracted plugin ZIP, run this once. Skip this step for a Git checkout.

```sh
node studio.mjs marketplace
```

Register the folder and install the plugin.

```sh
codex plugin marketplace add "$PWD"
codex plugin add pixel-studio@pixel-studio
```

Keep your projects outside the plugin folder. Run `node studio.mjs doctor` to check the installation.

## Optional tools

- Codex image generation for [new artwork](direction.md).
- Aseprite for animation edits. Set `ASEPRITE` if the executable is outside your PATH.
- Python 3, FFmpeg and ffprobe for [Observe](../skills/observe/SKILL.md) to extract frames and a timestamped contact sheet from local videos. Other workflows can run without these tools.
- Python for rebuilding [characters](characters.md) or [volumes](volumes.md).
- [Godot or Unity](native.md) for playing the exported scenes.
