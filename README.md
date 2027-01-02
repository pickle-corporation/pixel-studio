# ![Pixel Studio](docs/pixel-studio.gif)

Create game art and playable scenes for the web, Godot and Unity with Codex. Generate [playable worlds](docs/generation.md) from one prompt with Codex ImageGen, including [side-view platformers](docs/platform.md) and [prompt-driven controls and mechanics](docs/gameplay.md). Add [combat, mixed enemy groups and multi-phase bosses](docs/combat.md) in the same prompt. [Choose from 244 effects](docs/effects.md#playable-scenes) automatically by describing the weather, movement or moments of impact.

[Open the gallery](https://pickle-corporation.github.io/pixel-studio/)

**Terminal** · Node.js 22.15+

```sh
codex plugin marketplace add https://github.com/pickle-corporation/pixel-studio.git
```

```sh
codex plugin add pixel-studio@pixel-studio
```

**Paste a prompt into Codex**

<table>
<tr>
<td width="50%" align="center" valign="top">
<p><a href="docs/demos/pilot.png"><img src="docs/demos/pilot-preview.png" alt="Red panda space pilot" width="384"></a></p>

```text
$pixel-studio:pixel-character
Create a 64×64 sprite of a
red panda space pilot.
```

</td>
<td width="50%" align="center" valign="top">
<p><a href="docs/demos/observatory.png"><img src="docs/demos/observatory.png" alt="Desert observatory under a ringed planet" width="384"></a></p>

```text
$pixel-studio:pixel-environment
Create a pixel art desert
observatory beneath a
giant ringed planet.
```

</td>
</tr>
<tr>
<td width="50%" align="center" valign="top">
<p><a href="docs/demos/beetle.png"><img src="docs/demos/beetle-preview.png" alt="Emerald wind-up beetle" width="384"></a></p>

```text
$pixel-studio:pixel-object
Create a 64×64 sprite of a
wind-up beetle with emerald wings.
```

</td>
<td width="50%" align="center" valign="top">
<p><a href="docs/demos/black-hole.gif"><img src="docs/demos/black-hole-preview.gif" alt="Looping cyan and pink black hole" width="324"></a></p>

```text
$pixel-studio:pixel-effects
Create a looping pixel art
black hole with a cyan and
pink accretion disk.
```

</td>
</tr>
<tr>
<td colspan="2" align="center">
<p><img src="docs/demos/winter-watch.png" alt="A knight crosses a frozen lake by a campfire" width="640"></p>

```text
$pixel-studio:pixel-scene
Create a playable knight on a frozen lake at sunset.
Add snowfall, reflections and a campfire. Export to Godot and Unity.
```

</td>
</tr>
</table>

## Video references and visual refinement

Use `$pixel-studio:observe` to study a clip without changing the project. For example, ask when a cape settles after each footfall. When you supply a video reference for new art or revisions, Pixel Studio uses [Observe](skills/observe/SKILL.md) first and checks the result against the relevant timestamps. [Local frame extraction](docs/installation.md#optional-tools) is optional.

Use `$pixel-studio:enhance` on an existing render, sprite or animation. Pixel Studio also calls [Enhance](skills/enhance/SKILL.md) when a preview reveals a visual problem. Compare the same camera and action before and after the change.

## Playable worlds

[Build a world from a prompt](docs/play.md) with original locations, free movement, eight-view character animation, atmospheric lighting, foreground depth and exits between locations. Includes matching Godot and Unity projects.

## Animated crossings

Ask Pixel Studio for a character moving through a place. Codex creates the art, animates the character and renders the light, fog and near foliage at game scale. [Workflow and offline examples](docs/passage.md).

## References

[ply2d](https://github.com/danielwh2/ply2d) · [SpriteKiln](https://github.com/LucasJRamos/spritekiln) · [PixelFX](https://github.com/patch-gg/pixelfx) · [Saint11](https://saint11.art/blog/pixel-art-tutorials/) · [SLYNYRD](https://www.slynyrd.com/pixelblog-catalogue) · [Jersey 10](https://github.com/google/fonts/tree/main/ofl/jersey10)
