function createOccluder(prop) {
  const layer = document.createElement('canvas')
  layer.width = prop.width
  layer.height = prop.height
  const cut = layer.getContext('2d')
  return (x, y, height, strength = 1) => {
    if (x + height < 0 || x - height > layer.width) return prop
    cut.save()
    cut.globalCompositeOperation = 'copy'
    cut.drawImage(prop, 0, 0)
    cut.translate(x, y - height * 0.45)
    cut.scale(height * 0.51, height * 0.82)
    cut.globalCompositeOperation = 'destination-out'
    const mask = cut.createRadialGradient(0, 0, 0, 0, 0, 1)
    mask.addColorStop(0, '#000e')
    mask.addColorStop(0.55, '#000d')
    mask.addColorStop(1, '#0000')
    cut.globalAlpha = strength
    cut.fillStyle = mask
    cut.fillRect(-1, -1, 2, 2)
    cut.restore()
    return layer
  }
}
