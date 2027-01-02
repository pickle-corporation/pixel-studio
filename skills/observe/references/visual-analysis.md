# Visual analysis for interactive references

Use only categories relevant to the question. Describe what changed between actual frames before naming a technique.

| Area | Inspect | Do not assume |
|---|---|---|
| Camera and spatial depth | Horizon, perspective, occlusion ordering, camera motion, differential layer displacement | Parallax necessarily means 3D, or isometric-looking means an isometric projection |
| Pixel art and readability | Effective pixel size, grid consistency, silhouette, clusters, contrast, palette, anti-aliasing, outlines, sprite-to-world scale | Native resolution, pixel-perfect renderer or exact source palette from compressed footage |
| Motion | Adjacent poses, contact frames, anticipation, follow-through, idle timing, loop seams, screen-space displacement | Frame rate from upload FPS, procedural versus hand-drawn animation from appearance alone |
| Environment | Rooted vegetation, shared gusts, foreground occlusion, rain, ripples, smoke, moving clouds, depth layers, fog | Shader, skeletal rig, simulation or material implementation without source evidence |
| Light and effects | Direction, changing highlights, moving shadows, emissive surfaces, reflection alignment, bloom, hit flashes, particles | PBR, normal maps, ray tracing or volumetric geometry from visual resemblance |
| Game feel | Input-to-motion if input is visible, attack anticipation, impact freeze, recoil, camera shake, enemy telegraph, recovery | Input latency, collision logic, hitboxes, deterministic mechanics or frame timing from edited clips |
| Development workflow | Visible application, filenames, code paths, commands, model labels, exported artifacts, actual runtime | An entire toolchain from logos, ambiguous UI, or an unverified claim |

For each likely technique, give a low-complexity implementation candidate and one way to tell whether it fits. E.g. if grass sways together with a moving gust but bases stay fixed, suggest a single shared wind field with anchored vertex/pixel displacement as a candidate; compare adjacent frames and inspect movement at different depths before concluding.

When asked to inspect a creator's method, prefer an actual command, source declaration, code, editor settings, exported file or unedited workflow demonstration. Differentiate the creator's statement from the rendered outcome. Identify conflicting evidence explicitly.

## Evidence report format

```markdown
# Observation: <title>
Source: <canonical URL or local file>
Coverage: <ranges, sampling cadence, frames inspected>
Captions: <creator/manual/automatic, or absent>
Original timeline offset: <known offset or unknown>

| Time | Direct evidence | Interpretation / alternatives | Confidence |
| --- | --- | --- | --- |
| 00:42.6 | frame-001.png: stems bend, bases stay fixed | Compatible with anchored wind displacement; rig or animation possible | observation high, method low |

## Conclusion
<Answer the user's question and the distinction between fact and inference.>

## Unknowns / next evidence
<Specific missing source or test that would resolve uncertainty.>
```

For comparisons, sample common moments and use the same criteria, image scale and uncertainty treatment. Avoid pseudo-precision scores where the clip does not establish an objective measure. If the user asks for an implementation, hand off the transferable findings and acceptance criteria; observation itself does not mutate a project.
