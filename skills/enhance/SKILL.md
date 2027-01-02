---
name: enhance
description: Improve the visual quality and artistic cohesion of an existing game scene, asset, or animation. Use for rendering, lighting, atmosphere, animation, or visual polish requests; preserve the approved art direction and gameplay.
---

# Enhance

Improve the existing result within the game's current scope. Aim for a demonstrable visual improvement.

For video analysis alone, follow [Observe](../observe/SKILL.md) and stop after reporting the findings. Skip visual edits for gameplay-only requests.

## 1. Inspect the scene and references

- Inspect the project, current render and available engine tools. Identify the art direction, target platform, performance budget, and functionality that must stay unchanged.
- Capture a reproducible baseline. Use the same camera, resolution and scene state for comparison. For moving scenes, record a short capture over a controlled interval.
- When the user supplies a video reference (attachment, local file, or URL), reuse any existing timestamped observations for the same source, interval and question. For missing evidence, read and follow [Observe](../observe/SKILL.md) for the read-only analysis before choosing techniques. Resolve its scripts and references from the Observe directory. Skip this step for still images and recordings made solely to verify this pass.
- Resume Enhance after the analysis. Turn relevant observations into visual criteria to check against the baseline and final render. Cite the reference timestamps that informed the changes and distinguish visible results from guesses about implementation. If the video is inaccessible, state the gap and proceed only with improvements supported by the remaining evidence.
- Identify the most important visual deficiencies and their likely causes.

## 2. Choose techniques

Read the relevant sections of [the local graphics vocabulary](references/graphics-vocabulary.md). It covers rendering, materials, animation, atmosphere, game feel and performance. It works offline.

Select the one to three changes with the best expected impact for this scene. Treat the catalogue as a set of options. Prefer existing engine capabilities and project conventions. For 2D and pixel art, use section 17, “Pixel art and 2.5D”. Preserve stylization and avoid imposing photorealism.

## 3. Implement

Preserve the accepted style, composition where appropriate, gameplay, controls, assets, public interfaces, and export contracts unless the user specifically asks to change them. Avoid unrelated refactors, unnecessary dependencies, and mandatory paid services.

Make a coherent pass with a clear visual hypothesis. Explain the intended improvement in terms the user can see.

## 4. Verify

- Run or render the changed scene using the intended target runtime whenever available. Inspect the actual result. A successful build or an archived image alone is insufficient.
- Compare matching before/after captures. Inspect readability, cohesion, motion, and rendering artifacts. Run relevant project tests and measure frame cost where possible.
- If the evidence identifies a concrete defect, revise and recheck. Default to at most two refinement rounds. Stop sooner when accepted criteria are met or further changes do not help.
- Report absent runtimes, failed checks, and unmeasured performance accurately. Keep subjective visual judgments separate from deterministic test results.

## 5. Deliver

Provide before/after evidence, techniques applied and why, changes made, verification results, measured performance where available, and remaining limitations.

In an orchestrated A/B implementation contest, keep each candidate isolated and submit its evidence for independent review. Do not select or merge a winner.
