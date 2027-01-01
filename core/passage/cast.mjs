import { paintPose, cell, pivot } from '../models/actor.mjs'
import { castDesign } from '../cast.mjs'

// Adapt existing directional characters (including animal and wheel rigs)
// to the same contact origin and lighting pass.
export function castRenderer(recipe, direction = 'se') {
  const design = castDesign({ prompt: recipe.prompt, design: recipe.design })
  return (f, { scale }) => {
    const { pixels: src } = paintPose(design, direction, f.action, f.t, f.stride)
    const width = 104 * scale,
      height = 124 * scale
    const pixels = Buffer.alloc(width * height * 4),
      depth = new Float32Array(width * height).fill(-1e4)
    const bounds = [width, height, 0, 0]
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        const u = Math.floor(x / scale - 57 + pivot[0]),
          v = Math.floor(y / scale - 108 + pivot[1])
        if (u < 0 || u >= cell || v < 0 || v >= cell) continue
        const p = (v * cell + u) * 4
        if (!src[p + 3]) continue
        pixels.set(src.subarray(p, p + 4), (y * width + x) * 4)
        bounds[0] = Math.min(bounds[0], x)
        bounds[1] = Math.min(bounds[1], y)
        bounds[2] = Math.max(bounds[2], x)
        bounds[3] = Math.max(bounds[3], y)
      }
    return { pixels, depth, bounds, width, height }
  }
}
