// Yield one cel at a time for deflateSync (Node) or CompressionStream
// (browser). Each next() passes back its compressed RGBA payload.
export function* animationDocument(seq) {
  const { w, h, stops, loop, key, settings } = seq
  const frames = seq.cels || seq.frames
  const word = (bytes, i, value) => new DataView(bytes.buffer).setUint16(i, value, true)
  function record(type, length, fields, parts = []) {
    const b = new Uint8Array(length + parts.reduce((n, p) => n + p.length, 0))
    new DataView(b.buffer).setUint32(0, b.length, true)
    word(b, 4, type)
    for (const [offset, num] of fields) word(b, offset, num)
    let pos = length
    for (const p of parts) {
      b.set(p, pos)
      pos += p.length
    }
    return b
  }
  function label(s) {
    const bytes = new TextEncoder().encode(s)
    return Uint8Array.of(bytes.length, 0, ...bytes)
  }
  const parts = seq.parts ?? ['Body', 'Highlights']
  const tags = seq.tags ?? [{ key, loop, first: 0, last: frames.length - 1 }]
  const threshold =
    seq.owners || seq.cels
      ? 0
      : Math.min(
          203,
          Math.max(
            ...settings.color
              .slice(1)
              .match(/../g)
              .map((c) => parseInt(c, 16)),
          ) + 8,
        )
  const timeline = []
  for (const [i, rgba] of frames.entries()) {
    const chunks = []
    if (i === 0) {
      for (const title of parts) {
        const layer = record(0x2004, 22, [[6, 3]], [label(title)])
        layer[18] = 255
        chunks.push(layer)
      }
      const entries = tags.flatMap((tag) => {
        const bytes = new Uint8Array(17)
        word(bytes, 0, tag.first)
        word(bytes, 2, tag.last)
        word(bytes, 5, tag.loop ? 0 : 1)
        return [bytes, label(tag.key.toLowerCase().replace('/', '-'))]
      })
      chunks.push(record(0x2018, 16, [[6, tags.length]], entries))
    }
    // A painted layer may continue behind another. Preserve those hidden
    // pixels when the author supplied full cels instead of ownership masks.
    const layers = seq.cels ? seq.cels[i] : parts.map(() => new Uint8Array(rgba.length))
    if (!seq.cels)
      for (let p = 0; p < rgba.length; p += 4)
        if (rgba[p + 3]) {
          const target = seq.owners
            ? seq.owners[i][p / 4]
            : Math.max(rgba[p], rgba[p + 1], rgba[p + 2]) >= threshold
              ? 1
              : 0
          layers[target].set(rgba.subarray(p, p + 4), p)
        }
    for (const [j, data] of layers.entries()) {
      const cel = record(
        0x2005,
        26,
        [
          [6, j],
          [13, 2],
          [22, w],
          [24, h],
        ],
        [yield data],
      )
      cel[12] = 255
      chunks.push(cel)
    }
    timeline.push(
      record(
        0xf1fa,
        16,
        [
          [6, chunks.length],
          [8, stops[i + 1] - stops[i]],
          [12, chunks.length],
        ],
        chunks,
      ),
    )
  }
  return record(
    0xa5e0,
    128,
    [
      [6, frames.length],
      [8, w],
      [10, h],
      [12, 32],
      [14, 1],
      [18, stops[1]],
      [34, 257],
    ],
    timeline,
  )
}
