# Graphics vocabulary and technique catalogue

A self-contained technical reference for the Enhance skill. It is an independently organized glossary of general graphics and game-development concepts, inspired by Ziwen Xu's December 13, 2026 vocabulary post. Techniques below are options, not instructions to enable everything. This reference works offline.

## Contents

1. Composition, exposure and camera
2. Lighting and indirect illumination
3. Shadowing and visibility
4. Surface and material response
5. Reflections, ray tracing and sampling
6. Geometry, asset detail and streaming
7. Atmospheric effects and weather
8. Water
9. Vegetation and environmental motion
10. Character rigging and animation
11. Effects, simulation and feedback
12. Game feel
13. Audio
14. World construction
15. Image stability and output resolution
16. Performance and proof
17. Pixel art and 2.5D

## 1. Composition, exposure and camera

Use composition before compensating with expensive rendering effects. A readable focal point and intentional value hierarchy often improve a scene more than extra detail.
- Art direction: color scripting, color palette, contrast, silhouette readability, scale cues, leading lines, framing, value hierarchy, negative space.
- Camera optics: physical camera, shutter speed, ISO, aperture, focal length, sensor size, cine camera, lens distortion, depth of field, bokeh.
- Exposure and tone: HDR rendering, white balance, tone mapping, ACES, AgX, filmic curves, EV100, automatic exposure/eye adaptation, local exposure.
- Color and post-processing: grading, LUTs, bloom, chromatic aberration, vignette, film grain, lens flare, anamorphic flare, sharpness.
- Motion treatment: camera shake, motion blur, per-object motion blur, camera smoothing, look-ahead, dead zones, parallax.

Check: consistent exposure between captures; readable focal point; effects do not obscure important silhouettes or interfaces.

## 2. Lighting and indirect illumination

Use the engine's existing lighting model to establish depth and separation. Select a lighting approach compatible with scene dynamics and target hardware.
- Light placement: directional, point, spot, area and rectangular lights; practical and motivated sources; three-point lighting, rim lights, fill cards and bounce cards.
- Light characteristics: intensity in lux, lumens, candela; Kelvin temperature; IES photometric profiles; light functions, cookies and gobos; emissive surfaces; LTC area lights.
- Environmental illumination: skylight, ambient environment, HDRI, image-based lighting (IBL), physical sun and sky, time-of-day lighting, light portals.
- Indirect illumination: GI, multi-bounce light, color bleeding, baked and real-time GI, lightmaps, light probes, irradiance volumes.
- Dynamic GI approaches: Lumen-like hybrid GI; SSGI; DDGI; surfel-based GI; voxel GI/VXGI; radiance caches; spherical harmonics.
- Efficient many-light processing: clustered forward or deferred lighting, tiled lighting, ReSTIR sampling, stochastic many-light methods (MegaLights-like).
- Common issues: light leaks, skylight occlusion, bent normals, light bleeding, overexposure and missing bounce.

Check: compare lit and shaded areas, check light leaks and material response, measure cost of dynamic light sources and indirect lighting.

## 3. Shadowing and visibility

Choose techniques for the shadow range, movement and silhouette fidelity required.
- Classic shadows: shadow maps, cascaded shadow maps (CSM), virtual shadow maps, cascade blending, shadow slope/bias, PCF, PCSS.
- Grounding and local detail: contact shadows, screen-space shadows, capsule shadows, distance-field shadows, cloud shadows.
- Ambient and specular occlusion: baked AO, SSAO, HBAO+, GTAO, RTAO, distance-field AO, horizon-based occlusion, micro-shadowing, specular occlusion.
- Direct visibility using rays: ray-traced shadows.
- Common artifacts: acne, disconnected shadows, contact gaps, hard cascade boundaries, flicker, halos and unstable penumbrae.

Check: objects sit on surfaces, no severe temporal shimmer or shadow acne, shadow softness matches the light and the intended style.

## 4. Surface and material response

Materials should support the artistic target and respond consistently to light. More maps are not always more detail.
- Core PBR: base color/albedo, metallic-roughness workflow, roughness and normal maps, metallic response, BRDF, GGX and microfacet models, multi-scatter energy compensation.
- Detailed relief: height maps, detail normals, parallax occlusion mapping, displacement, tessellation, micro-displacement.
- Specialized response: sheen, clear coat, anisotropy, thin-film iridescence, subsurface scattering and screen-space SSS, translucency, transmission, two-sided foliage shading.
- Texturing and reuse: detail textures, tileable textures, trim sheets, atlases, triplanar projection, texture bombing, stochastic texturing and anti-tiling.
- Material composition: layered materials, vertex-color blends, height-based mixing, decals (deferred and mesh variants), procedural material generation.
- Age and contact: grime masks, curvature maps, edge wear, weathering, scratches, moss layers, wetness, puddles, snow accumulation.

Check: surfaces remain distinguishable in identical lighting and at expected viewing distances; avoid visible tiling, artificial noise and inconsistent material scale.

## 5. Reflections, ray tracing and sampling

Use the least costly technique that satisfies the observable reflection/occlusion requirement. Reflections need the correct roughness response.
- Shared building blocks: reflection captures/probes, box projection and parallax-corrected cubemaps, Fresnel, specular highlights, specular anti-aliasing, blurry/glossy reflections.
- Reflection strategies: planar mirrors, SSR, stochastic SSR, Hi-Z traversal, ray-traced reflections, hybrid screen-space and ray-traced fallback.
- Ray systems: hardware-accelerated ray tracing, inline ray queries, bounding-volume hierarchies, TLAS and BLAS, ray-traced GI, shadows, translucency and caustics.
- High-fidelity modes: path tracing, importance sampling, blue-noise sequences, temporal filtering, variance-guided filtering (SVGF) and NRD-style denoising.

Check: reflection alignment, fallback visibility, temporal stability, roughness and frame cost. Distinguish offline or photo-mode results from real-time gameplay.

## 6. Geometry, asset detail and streaming

Optimize silhouette and screen-space detail, not raw polygon count alone.
- Shape and reuse: bevel/chamfer edges, weighted normals, smoothing groups, silhouette detail, modular assets and kitbashing.
- Representation: LOD, HLOD, Nanite-like virtualized geometry, meshlet cluster culling, GPU-driven rendering and indirect draws.
- Repetition: GPU instancing, hierarchical instanced meshes, billboards, impostors, octahedral impostors.
- Visibility: frustum, distance and occlusion culling, Hi-Z occlusion, mesh simplification.
- Residency: texture streaming, virtual textures, runtime virtual textures, mipmaps, asset streaming.

Check: stable silhouettes, transitions without objectionable popping, appropriate density, realistic memory and draw-call usage.

## 7. Atmospheric effects and weather

Atmosphere creates depth through distance, layering and selective motion. Preserve subject readability.
- Physical sky: Rayleigh and Mie scattering, aerial perspective, sky dome, moonlight, night sky/star fields.
- Fog: height fog, exponential height fog, volumetric/froxel techniques, light shafts, god rays, crepuscular rays.
- Clouds: volumetric clouds, cloud shadows and layered 2D cloud planes when sufficient.
- Weather: coordinated wind systems, rain and snow particles, drifting dust/haze, heat shimmering.

Check: foreground/midground/background separation, restrained brightness, consistent weather direction, no unwanted overlays on the player.

## 8. Water

Pick an approach for the actual scale: puddle, river, lake, shoreline or ocean.
- Surface shape: Gerstner waves, FFT ocean, small ripples, shoreline waves.
- Surface details: foam, flow maps, reflections, refraction, depth-based color, water caustics.
- Surroundings: underwater fog, wet surfaces, shore blending and waterline transitions.

Check: water boundaries, moving highlights, coherent flow, believable depth and acceptable frame cost.

## 9. Vegetation and environmental motion

Coordinate motion across the scene instead of assigning unrelated sine waves to every object.
- Motion: foliage wind animation, vertex wind, Pivot Painter-style anchored deformation, gust propagation, grass interaction.
- Density: grass instancing, procedural scattering, biome rules, ground cover, rock and debris scattering.
- Shading and representation: two-sided foliage, leaf backlighting, translucency, alpha-to-coverage, tree impostors, dithered LOD transitions.
- Ground integration: terrain blending, landscape layers, vegetation contact shadows.

Check: plants remain rooted, foreground and background motion differ naturally, avoid implausible synchronized movement and excessive transparent overdraw.

## 10. Character rigging and animation

Favor readable poses and movement that expresses intent, weight and material response.
- Skeletons: skeletal animation, Control Rig, inverse kinematics (IK), full-body IK, foot IK and placement, retargeting.
- Motion selection: motion matching, animation blending, blend spaces, state machines, root motion and motion warping.
- Motion layers: procedural animation, additive animation, secondary motion, ragdoll and physical animation.
- Deformation: cloth simulation, hair/groom, strand hair, skin and eye shading, facial animation, blend shapes and morph targets.

Check: transitions, foot sliding, joints, deformation, silhouette consistency, root movement and reaction timing.

## 11. Effects, simulation and feedback

Effects need a visual hierarchy, a clear emitter, appropriate lifetime and purposeful motion.
- Rendering primitives: particle systems, GPU particles, Niagara-like VFX, flipbook textures, soft particles, trails and screen-space effects.
- Simulation: fluid, smoke and fire simulation, rigid-body and vehicle physics, soft bodies, fracture, destruction, debris.
- Impact and atmosphere: impact effects, layered emissions, sparks, stylized flashes, distortion and contextual dust.

Check: timing, contact points, visibility, layering, readability and peak particle workload. For effects that alter game mechanics, keep the behavior distinct from the visual treatment.

## 12. Game feel

Visual polish should support input and feedback without changing the game rules unintentionally.
- Responsiveness: input buffering, coyote time, animation cancellation, responsive control timing.
- Impact: hitstop/hit pause, screen shake, camera lag/smoothing, camera look-ahead, haptics and rumble.
- Expressiveness: anticipation, follow-through, easing curves, squash/stretch, juice and secondary motion.

Check: controls and established gameplay remain reproducible; visual feedback is readable and optional intensity settings are respected.

## 13. Audio

Audio belongs in a visual enhancement pass only when the user requests it or when it is genuinely part of the feedback problem.
- Space and environment: spatial audio, HRTF, ambisonics, occlusion/obstruction, reverb zones, convolution reverb, Doppler effect.
- Contextual sounds: surface-aware footsteps, ambient soundscapes, procedural audio, dynamic mixing.
- Adaptive layers: adaptive music and audio feedback, variation, voice priority.

Check: synchronized feedback, audible hierarchy, clean looping and levels. Use authorized assets or original audio; do not claim a sound check from silent screenshots.

## 14. World construction

Make each environment readable and distinctive while respecting its intended scope.
- Organization: World Partition-like streaming, level instances, data layers, open-world streaming.
- Generation: procedural content generation, landscape sculpting, spline tools, road generation.
- Art: set dressing, environmental storytelling, clutter/props, scale references, composition, leading lines, value hierarchy, intentional color and silhouette.

Check: navigable silhouettes, variety without visual noise, coherent scale, sensible density and streaming transitions.

## 15. Image stability and output resolution

A still image does not reveal shimmer, aliasing, temporal artifacts or frame pacing.
- Anti-aliasing: FXAA, SMAA, MSAA, TAA, selective anti-aliasing.
- Reconstruction/upscaling: TSR, DLSS, FSR, XeSS, motion vectors, temporal reprojection, temporal jitter.
- Output adjustments: dynamic resolution, frame generation, sharpening, mipmapping.
- Common problems: temporal ghosting, unstable thin details, specular flicker, texture crawl.

Check: capture camera and subject motion; compare native and reconstructed output. Maintain pixel-art grid stability where required.

## 16. Performance and proof

Record performance rather than assuming a rendering feature is cheap or expensive in the current scene.
- Profiling: frame budget, CPU/GPU timings, frame pacing, percentile frame times, draw calls, overdraw.
- Submission and workload: batching, instancing, async compute, variable-rate shading, render graph.
- Startup and residency: shader caching, PSO precaching, memory streaming, bindless rendering.
- Compare matching baseline and candidate scene configurations. Record runtime, hardware, resolution, settings and evidence.
- If no profiler is available, state exactly what was measured and what was not.

Check: target budget, correctness, before/after screenshots, actual motion captures, project regressions. Defined deterministic checks first, subjective visual review second.

## 17. Pixel art and 2.5D

Additional guidance for stylized 2D and hybrid scenes. These techniques are not claimed to be part of xQc's original list.
- Pixel consistency: one deliberate pixel grid, integer display scale where practical, nearest filtering, stable camera and sprite sampling; no stray mixels.
- Palette and readability: cluster shading, limited intentional dithering, selective outlines, value separation and distinctive silhouettes.
- Depth: layered parallax, foreground occluders, Y/depth sorting, depth bands, atmospheric color separation and controlled camera damping.
- Lighting: sprite normal maps when appropriate, quantized light bands, cast/contact shadows, selective emissive pixels, localized bloom that preserves the sprite edges.
- Living environment: shared directional wind with spatial gusts, fixed-root blade deformation, bending foliage, layered rainfall and snow, animated fabric and particles.
- Water: pixel-consistent reflective layers, quantized distortions, foam, ripples and puddle interactions.
- Animation: validate atlas boundaries, pivot positions, attachment points, per-frame silhouette, frame duration and facing direction.
- Export: verify native engine rendering and consistency with authored previews if the project targets multiple engines.

Check: preserve the approved style and original sprite detail, inspect actual animation at final resolution, avoid excessive bloom or 3D shading that makes sprites muddy.
