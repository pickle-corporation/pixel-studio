// Used verbatim by Node and the standalone viewer. The registry includes
// original PixelFX presets, separate from the five paired harbour adaptations.
export function catalogRuntime(lib, reference) {
  const entries = Object.entries(lib.effects).map(([id, { meta }]) => {
    const [w, h] = meta.size,
      [x, y] = meta.origin
    const n = Math.max(1, Math.round(meta.duration * meta.fps) + (meta.loop ? 0 : 1))
    const { slot, best } = reference[id]
    return {
      key: id,
      catalog: true,
      title: meta.name,
      category: id.split('/')[0],
      keywords: meta.tags,
      slot,
      best,
      w,
      h,
      x,
      y,
      n,
      seed: meta.options.seed,
      ms: Math.round((n * 1000) / meta.fps),
      fps: meta.fps,
      loop: meta.loop,
      cols: Math.min(n, Math.ceil(Math.sqrt((n * h) / w))),
      color: '#ffffff',
    }
  })
  // Match the native sheet renderer's eight-pixel feather on additive light.
  function fadeEdges({ w, h, light }) {
    if (w >= 320 && Math.abs(w / h - 16 / 9) < 0.05) return
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const edge = Math.min(x, y, w - 1 - x, h - 1 - y)
        if (edge >= 8) {
          x = w - 9
          continue
        }
        const i = y * w + x,
          value = light[i]
        if (!(value & 0xffffff)) continue
        const u = (edge + 0.5) / 8,
          f = u * u * (3 - 2 * u)
        const channel = (shift) => Math.round(((value >>> shift) & 255) * f) << shift
        light[i] = (value & 0xff000000) | channel(0) | channel(8) | channel(16)
      }
  }
  function sequence(d, settings, { actor, front = false } = {}) {
    const [w, h, x, y] = [d.w, d.h, d.x, d.y].map((v) => Math.round((v * settings.scale) / 100))
    const surface = lib.createFrame(d.w, d.h)
    const { seed, power, color, ms } = settings
    const tint = color
      .slice(1)
      .match(/../g)
      .map((c) => parseInt(c, 16) / 255)
    let instance,
      position = -1
    function render(i) {
      if (!instance || i < position) {
        instance = lib.createFx(lib.effects[d.key], {
          x: d.x,
          y: d.y,
          seed,
          ...(actor && lib.effects[d.key].meta.actor ? { actor } : {}),
        })
        position = 0
      }
      while (position < i) {
        instance.update(1 / d.fps)
        position++
      }
      lib.clearFrame(surface)
      instance.draw(surface, front ? 'front' : undefined)
      fadeEdges(surface)
      const raw = lib.composite(surface, new Uint8ClampedArray(d.w * d.h * 4))
      if (color === '#ffffff' && power === 100 && settings.scale === 100) return raw
      const pixels = new Uint8ClampedArray(w * h * 4)
      for (let v = 0; v < h; v++)
        for (let u = 0; u < w; u++) {
          const src = 4 * (Math.floor(((v + 0.5) * d.h) / h) * d.w + Math.floor(((u + 0.5) * d.w) / w))
          if (!raw[src + 3]) continue
          const dst = (v * w + u) * 4
          const peak = Math.max(raw[src], raw[src + 1], raw[src + 2])
          for (let k = 0; k < 3; k++) {
            const c = color === '#ffffff' ? raw[src + k] : 0.18 * raw[src + k] + 0.82 * peak * tint[k]
            pixels[dst + k] = c * (0.76 + (0.24 * power) / 100)
          }
          pixels[dst + 3] = raw[src + 3] * Math.min(1, power / 100)
        }
      return pixels
    }
    // Playback, PNG packing and the Aseprite writer use the same lazy frames.
    // Cache small loops only. Large weather and explosion sheets stream on demand.
    const frames = new Array(d.n)
    const cache = w * h * d.n * 4 <= 32 * 1024 * 1024
    for (let i = 0; i < d.n; i++)
      Object.defineProperty(frames, i, {
        enumerable: true,
        configurable: true,
        get() {
          const bytes = render(i)
          if (cache) Object.defineProperty(frames, i, { value: bytes })
          return bytes
        },
      })
    const stops = Array.from({ length: d.n + 1 }, (_, i) => Math.round((i * ms) / d.n))
    return { ...d, w, h, x, y, engine: 'pixelfx', settings, ms, stops, frames }
  }
  return { entries, sequence, usesActor: (key) => !!lib.effects[key].meta.actor }
}
