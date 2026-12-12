import { useRef, useState } from 'react'
import { clampOffset, clampZoom } from './mapView.js'

export default function MapImage({ asset, filter = 'none', interactive = false, imgRef }) {
  const [zoom, setZoom] = useState(1)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const dragging = useRef(null)
  const viewport = useRef(null)

  function changeZoom(amount) {
    const next = clampZoom(zoom + amount)
    setZoom(next)
    const { clientWidth, clientHeight } = viewport.current
    setOffset((current) => clampOffset(current, next, clientWidth, clientHeight))
  }

  function pointerDown(event) {
    if (!interactive || zoom === 1 || event.button !== 0) return
    dragging.current = { id: event.pointerId, x: event.clientX - offset.x, y: event.clientY - offset.y }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  function pointerMove(event) {
    if (dragging.current?.id !== event.pointerId) return
    const x = event.clientX - dragging.current.x
    const y = event.clientY - dragging.current.y
    setOffset(clampOffset({ x, y }, zoom, event.currentTarget.clientWidth, event.currentTarget.clientHeight))
  }

  function stopDrag(event) {
    if (dragging.current?.id === event.pointerId) dragging.current = null
  }

  return (
    <div className="mm-image-map">
      <div ref={viewport} className="mm-image-viewport" onPointerDown={pointerDown} onPointerMove={pointerMove}
        onPointerUp={stopDrag} onPointerCancel={stopDrag} onLostPointerCapture={stopDrag}>
        <img ref={imgRef} crossOrigin="anonymous" src={asset.url || asset.thumbnail} draggable={false}
          alt={asset.title || 'Selected historical map'}
          style={{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom})`, filter }} />
      </div>
      {interactive && <div className="mm-map-help">
        <span>Zoom and drag to explore</span>
        <div className="mm-image-controls">
          <button type="button" aria-label="Zoom in" disabled={zoom >= 5} onClick={() => changeZoom(0.7)}>+</button>
          <button type="button" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => changeZoom(-0.7)}>−</button>
          <button type="button" onClick={() => { setZoom(1); setOffset({ x: 0, y: 0 }) }}>Reset</button>
        </div>
      </div>}
    </div>
  )
}
