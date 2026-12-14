export function clampZoom(zoom) {
  return Math.max(1, Math.min(5, zoom))
}

export function clampOffset(offset, zoom, width, height) {
  const limitX = Math.max(0, (zoom - 1) * width / 2)
  const limitY = Math.max(0, (zoom - 1) * height / 2)
  return {
    x: limitX ? Math.max(-limitX, Math.min(limitX, offset.x)) : 0,
    y: limitY ? Math.max(-limitY, Math.min(limitY, offset.y)) : 0,
  }
}
