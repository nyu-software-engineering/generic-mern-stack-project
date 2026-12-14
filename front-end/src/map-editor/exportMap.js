import { IMAGE_STYLES } from './editorData.js'

export function drawMap(ctx, image, map, colors) {
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, 1400, 900)
  ctx.fillStyle = '#222'
  ctx.font = 'bold 34px Arial'
  ctx.fillText(map.title, 40, 54, 1320)

  const top = map.subtitle ? 120 : 90
  if (map.subtitle) {
    ctx.font = '20px Arial'
    ctx.fillText(map.subtitle, 40, 86, 1320)
  }
  const availableHeight = 800 - top
  const ratio = Math.min(1320 / image.naturalWidth, availableHeight / image.naturalHeight)
  const width = image.naturalWidth * ratio
  const height = image.naturalHeight * ratio
  if (map.asset) {
    ctx.filter = IMAGE_STYLES.find((style) => style.id === map.imageStyle)?.filter || 'none'
  }
  ctx.drawImage(image, 40 + (1320 - width) / 2, top + (availableHeight - height) / 2, width, height)
  ctx.filter = 'none'

  if (map.asset) {
    ctx.font = '16px Arial'
    ctx.fillStyle = '#444'
    ctx.fillText(`${map.asset.provider} · ${map.asset.license} · ${map.asset.author}`, 40, 850, 1320)
    ctx.font = '13px Arial'
    ctx.fillText(map.asset.pageUrl, 40, 877, 1320)
  } else {
    ctx.font = '21px Arial'
    map.legendLabels.forEach((label, i) => {
      const x = 40 + i * 670
      ctx.fillStyle = i ? colors.land : colors.highlight
      ctx.fillRect(x, 830, 22, 22)
      ctx.fillStyle = '#222'
      ctx.fillText(label, x + 34, 849, 600)
    })
  }
}

export async function exportPng(svg, map, colors, rasterImage) {
  let url
  try {
    let image = rasterImage
    if (!map.asset) {
      const copy = svg.cloneNode(true)
      copy.setAttribute('width', '840')
      copy.setAttribute('height', '450')
      url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)], { type: 'image/svg+xml' }))
      image = new Image()
      image.src = url
      await image.decode()
    }
    if (!image?.naturalWidth || !image.naturalHeight) throw new Error('Image has not loaded yet')
    const canvas = document.createElement('canvas')
    canvas.width = 1400
    canvas.height = 900
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas unavailable')
    drawMap(ctx, image, map, colors)
    const link = document.createElement('a')
    link.href = canvas.toDataURL('image/png')
    link.download = (map.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'map') + '.png'
    link.click()
  } finally {
    if (url) URL.revokeObjectURL(url)
  }
}
