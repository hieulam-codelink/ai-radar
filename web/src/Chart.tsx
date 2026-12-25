import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import type { BoardRow } from './api'

type Axis = 'price' | 'cost' | 'ours'
type Point = { row: BoardRow; x: number; y: number }
type View = { minX: number; maxX: number; minY: number; maxY: number }

const width = 720
const height = 400
const pad = { l: 64, r: 28, t: 22, b: 46 }
const plotW = width - pad.l - pad.r
const plotH = height - pad.t - pad.b

const xOf = (row: BoardRow, axis: Axis) => (axis === 'ours' ? row.ours?.cost_per_task ?? null : axis === 'cost' ? row.cost_per_task : row.output_usd)
const titleOf = (row: BoardRow) => `${row.name}${row.effort ? ` ${row.effort}` : ''}`

function fullView(points: Point[]): View {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  return {
    minX: 0,
    maxX: Math.max(...xs, 1) * 1.08,
    minY: Math.max(0, Math.min(...ys) - 4),
    maxY: Math.min(100, Math.max(...ys) + 4),
  }
}

const clampView = (view: View, full: View): View => {
  const spanX = Math.min(full.maxX - full.minX, Math.max((full.maxX - full.minX) / 12, view.maxX - view.minX))
  const spanY = Math.min(full.maxY - full.minY, Math.max((full.maxY - full.minY) / 12, view.maxY - view.minY))
  let minX = view.minX
  let maxX = minX + spanX
  let minY = view.minY
  let maxY = minY + spanY
  if (minX < full.minX) { minX = full.minX; maxX = minX + spanX }
  if (maxX > full.maxX) { maxX = full.maxX; minX = maxX - spanX }
  if (minY < full.minY) { minY = full.minY; maxY = minY + spanY }
  if (maxY > full.maxY) { maxY = full.maxY; minY = maxY - spanY }
  return { minX, maxX, minY, maxY }
}

export function Chart({ rows, axis, scoreLabel, colorOf }: {
  rows: BoardRow[]
  axis: Axis
  scoreLabel: string
  colorOf: (vendor: string) => string
}) {
  const points = useMemo(() => rows.flatMap((row) => {
    const x = xOf(row, axis)
    return x == null ? [] : [{ row, x, y: row.score }]
  }), [rows, axis])
  const full = useMemo(() => (points.length ? fullView(points) : null), [points])
  const [view, setView] = useState<View | null>(null)
  const [hover, setHover] = useState<{ point: Point; left: number; top: number } | null>(null)
  const drag = useRef<{ x: number; y: number; view: View } | null>(null)
  const svg = useRef<SVGSVGElement>(null)
  const figure = useRef<HTMLElement>(null)
  const zoomAtRef = useRef<(factor: number, sx?: number, sy?: number) => void>(() => {})

  useEffect(() => { setView(full); setHover(null) }, [full])

  useEffect(() => {
    const node = figure.current
    if (!node) return
    const onWheel = (event: globalThis.WheelEvent) => {
      if ((event.target as HTMLElement | null)?.closest('button')) return
      event.preventDefault()
      const plot = svg.current
      if (!plot) return
      const box = plot.getBoundingClientRect()
      const sx = ((event.clientX - box.left) / box.width) * width
      const sy = ((event.clientY - box.top) / box.height) * height
      const step = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 800 : 1
      zoomAtRef.current(event.deltaY * step > 0 ? 1.12 : 0.88, sx, sy)
    }
    node.addEventListener('wheel', onWheel, { passive: false })
    return () => node.removeEventListener('wheel', onWheel)
  }, [full, view])

  if (!points.length || !full || !view) {
    return <p className="about">No result in this filter has both a score and a {axis === 'ours' ? 'cost from our runs' : axis === 'cost' ? 'cost per task' : 'price'}.</p>
  }

  const px = (x: number) => pad.l + ((view.maxX - x) / (view.maxX - view.minX || 1)) * plotW
  const py = (y: number) => pad.t + ((view.maxY - y) / (view.maxY - view.minY || 1)) * plotH
  const ticks = (min: number, max: number) => [max, max - (max - min) / 3, max - (2 * (max - min)) / 3, min]

  const local = (event: { clientX: number; clientY: number }) => {
    const box = svg.current!.getBoundingClientRect()
    return { x: ((event.clientX - box.left) / box.width) * width, y: ((event.clientY - box.top) / box.height) * height }
  }

  const dataAt = (sx: number, sy: number, current: View) => ({
    x: current.maxX - ((sx - pad.l) / plotW) * (current.maxX - current.minX),
    y: current.maxY - ((sy - pad.t) / plotH) * (current.maxY - current.minY),
  })

  const zoomAt = (factor: number, sx = pad.l + plotW / 2, sy = pad.t + plotH / 2) => {
    setView((current) => {
      if (!current) return current
      const at = dataAt(sx, sy, current)
      const next = {
        minX: at.x - (at.x - current.minX) * factor,
        maxX: at.x + (current.maxX - at.x) * factor,
        minY: at.y - (at.y - current.minY) * factor,
        maxY: at.y + (current.maxY - at.y) * factor,
      }
      return clampView(next, full)
    })
  }
  zoomAtRef.current = zoomAt

  const nearest = (sx: number, sy: number) => {
    let best: Point | null = null
    let dist = 14
    for (const point of points) {
      const d = Math.hypot(px(point.x) - sx, py(point.y) - sy)
      if (d < dist) { best = point; dist = d }
    }
    return best
  }

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, view }
    setHover(null)
  }

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const at = local(event)
    if (drag.current) {
      const box = svg.current!.getBoundingClientRect()
      const dx = ((event.clientX - drag.current.x) / box.width) * width
      const dy = ((event.clientY - drag.current.y) / box.height) * height
      const start = drag.current.view
      const spanX = start.maxX - start.minX
      const spanY = start.maxY - start.minY
      setView(clampView({
        minX: start.minX + (dx / plotW) * spanX,
        maxX: start.maxX + (dx / plotW) * spanX,
        minY: start.minY + (dy / plotH) * spanY,
        maxY: start.maxY + (dy / plotH) * spanY,
      }, full))
      return
    }
    const point = nearest(at.x, at.y)
    if (!point) return setHover(null)
    const box = svg.current!.getBoundingClientRect()
    setHover({ point, left: event.clientX - box.left + 12, top: event.clientY - box.top + 12 })
  }

  const onPointerUp = () => { drag.current = null }

  const money = (n: number) => `$${n.toFixed(2)}`
  const axisName = axis === 'ours' ? 'Our cost per task' : axis === 'cost' ? 'Average cost per task' : 'Output price, USD per 1M tokens'
  const visible = points.filter((point) => {
    const x = px(point.x)
    const y = py(point.y)
    return x >= pad.l && x <= width - pad.r && y >= pad.t && y <= height - pad.b
  })
  const sparse = visible.length <= 16
  const candidates = [...visible].sort((a, b) => b.y - a.y || a.x - b.x).filter((point) => {
    if (hover?.point.row.id === point.row.id || sparse) return true
    return visible.every((other) => other.row.id === point.row.id || Math.hypot(px(other.x) - px(point.x), py(other.y) - py(point.y)) >= 34)
  })
  const placed: { x: number; y: number; w: number; h: number }[] = []
  const labeled = candidates.flatMap((point) => {
    const text = titleOf(point.row)
    const x = px(point.x)
    const y = py(point.y)
    const w = text.length * 6.4
    const right = x + 10 + w <= width - pad.r
    const box = { x: right ? x + 9 : x - 9 - w, y: y - 20, w, h: 14 }
    if (placed.some((other) => box.x < other.x + other.w && box.x + box.w > other.x && box.y < other.y + other.h && box.y + box.h > other.y)) return []
    placed.push(box)
    return [{ point, text, right }]
  })

  return (
    <figure className="chart" ref={figure}>
      <div className="chart-tools">
        <button type="button" onClick={() => zoomAt(0.8)}>Zoom in</button>
        <button type="button" onClick={() => zoomAt(1.25)}>Zoom out</button>
        <button type="button" onClick={() => setView(full)}>Reset</button>
      </div>
      <div className="chart-stage">
        <svg
          ref={svg}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${scoreLabel} against ${axisName}. Drag to pan, scroll to zoom, hover a point for details.`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={() => { drag.current = null; setHover(null) }}
        >
          <defs>
            <clipPath id="plot"><rect x={pad.l} y={pad.t} width={plotW} height={plotH} /></clipPath>
          </defs>
          <text className="axis" transform={`rotate(-90 16 ${pad.t + plotH / 2})`} x={16} y={pad.t + plotH / 2} textAnchor="middle">{scoreLabel}</text>
          {ticks(view.minY, view.maxY).map((y) => (
            <g key={`y${y}`}>
              <line x1={pad.l} x2={width - pad.r} y1={py(y)} y2={py(y)} />
              <text x={pad.l - 8} y={py(y) + 4} textAnchor="end">{y.toFixed(0)}</text>
            </g>
          ))}
          {ticks(view.minX, view.maxX).map((x) => (
            <text key={`x${x}`} x={px(x)} y={height - 18} textAnchor="middle">{axis === 'price' ? `$${x.toFixed(1)}` : money(x)}</text>
          ))}
          <g clipPath="url(#plot)">
            {points.map((point) => (
              <circle
                key={point.row.id}
                cx={px(point.x)}
                cy={py(point.y)}
                r={hover?.point.row.id === point.row.id ? 8 : 5.5}
                fill={colorOf(point.row.vendor)}
              />
            ))}
          </g>
          {labeled.map(({ point, text, right }) => (
            <text key={`label-${point.row.id}`} className="point-label" x={right ? px(point.x) + 9 : px(point.x) - 9} y={py(point.y) - 8} textAnchor={right ? 'start' : 'end'}>{text}</text>
          ))}
          <text className="axis" x={width / 2} y={height - 2} textAnchor="middle">{axisName}</text>
        </svg>
        {hover && (
          <div className="tip" style={{ left: hover.left, top: hover.top }}>
            <strong>{titleOf(hover.point.row)}</strong>
            <span>{hover.point.row.vendor} · {hover.point.row.open_weight === 1 ? 'Open-weight' : hover.point.row.open_weight === 0 ? 'Available' : 'Unknown weights'}</span>
            <span>Score {hover.point.row.low === hover.point.row.high ? hover.point.row.score.toFixed(1) : `${hover.point.row.low.toFixed(1)}–${hover.point.row.high.toFixed(1)}`}</span>
            <span>{hover.point.row.label}</span>
            <span>{axis === 'price' ? `Output price ${money(hover.point.x)} / 1M` : `${axis === 'ours' ? 'Our cost' : 'Cost'} ${money(hover.point.x)} / task`}</span>
            {hover.point.row.tokens != null && <span>{hover.point.row.tokens.toLocaleString('en-GB')} tokens, {hover.point.row.steps} steps</span>}
            <span>{hover.point.row.ours ? `Our runs: ${hover.point.row.ours.passed} of ${hover.point.row.ours.runs}` : 'Our runs: not run yet'}</span>
          </div>
        )}
      </div>
      <figcaption>Y-axis: {scoreLabel}. X-axis: {axisName}. Drag to pan. Scroll the mouse wheel over the chart to zoom in or out. Point names appear when the view is sparse, and hover always shows the name and values. Higher is better.</figcaption>
    </figure>
  )
}
