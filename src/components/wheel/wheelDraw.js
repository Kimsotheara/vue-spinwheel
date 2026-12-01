// The wheel is designed at this size; everything scales from it.
const BASE_SIZE = 300

export const COLORS = [
  '#FF6B6B', '#FF8E53', '#FFC93C', '#6BCB77',
  '#4D96FF', '#C77DFF', '#FF85A1', '#06D6A0',
  '#FFD166', '#EF476F', '#118AB2', '#A29BFE',
]

export const segmentColor = (i) => COLORS[i % COLORS.length]

const truncate = (ctx, text, maxWidth) => {
  if (ctx.measureText(text).width <= maxWidth) return text
  let t = text
  while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1)
  return t + '…'
}

// items: [{ label, color }]. Draws at the canvas's on-screen size, using the device pixel ratio so it stays sharp.
export const draw = (canvas, items, angle) => {
  if (!canvas || items.length === 0) return

  const size = canvas.clientWidth
  if (!size) return

  const dpr = window.devicePixelRatio || 1
  const px  = Math.round(size * dpr)
  if (canvas.width !== px || canvas.height !== px) {
    canvas.width  = px
    canvas.height = px
  }

  const ctx    = canvas.getContext('2d')
  const s      = size / BASE_SIZE
  const cx     = size / 2
  const cy     = size / 2
  const radius = cx - 4 * s
  const n      = items.length
  const slice  = (2 * Math.PI) / n
  const fontPx = (n > 16 ? 9 : n > 8 ? 11 : 13) * s

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, size, size)

  items.forEach(({ label, color }, i) => {
    const startAngle = angle + i * slice
    const endAngle   = startAngle + slice

    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.arc(cx, cy, radius, startAngle, endAngle)
    ctx.closePath()
    ctx.fillStyle   = color
    ctx.fill()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth   = 2 * s
    ctx.stroke()

    // Labels on the left half are flipped 180° so they never read upside down
    const mid     = startAngle + slice / 2
    const flipped = Math.cos(mid) < 0

    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(flipped ? mid + Math.PI : mid)
    ctx.textAlign    = flipped ? 'left' : 'right'
    ctx.textBaseline = 'middle'
    ctx.fillStyle    = '#ffffff'
    ctx.font         = `bold ${fontPx}px system-ui, Arial, sans-serif`
    ctx.shadowColor  = 'rgba(0,0,0,0.25)'
    ctx.shadowBlur   = 3 * s
    ctx.fillText(truncate(ctx, label, radius * 0.68), (flipped ? -1 : 1) * (radius - 12 * s), 0)
    ctx.restore()
  })

  ctx.beginPath()
  ctx.arc(cx, cy, 18 * s, 0, 2 * Math.PI)
  ctx.fillStyle   = '#ffffff'
  ctx.fill()
  ctx.strokeStyle = '#e5e7eb'
  ctx.lineWidth   = 2 * s
  ctx.stroke()
}
