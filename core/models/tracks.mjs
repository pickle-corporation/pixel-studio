// A motion track stores phase, local x, local y and angle in radians.
export function offset(track, phase) {
  if (!track) return [0, 0, 0]
  const smooth = (x) => x * x * (3 - 2 * x)
  const j = track.findIndex((key, i) => i > 0 && key[0] >= phase)
  const a = track[j - 1],
    b = track[j],
    u = smooth((phase - a[0]) / (b[0] - a[0]))
  return [1, 2, 3].map((i) => a[i] + (b[i] - a[i]) * u)
}
