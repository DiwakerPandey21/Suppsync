'use client'

import * as React from 'react'
import { Sparkles } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  DAY_DIAL_SLOT_META,
  DayDialCenterReadout,
  DayDialControls,
  DayDialSvg,
  computeDayDialTotals,
  normalizeDayDialSlots,
  type DayDialProps,
  type DayDialSlot,
  type NormalizedDayDialSlot,
} from './day-dial-svg'

const VERTEX_SHADER_SOURCE = `
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec3 aColor;
attribute float aHighlight;

uniform mat4 uProjection;
uniform mat4 uModelView;
uniform mat3 uNormalMatrix;

varying vec3 vNormal;
varying vec3 vColor;
varying vec3 vViewPos;
varying float vHighlight;

void main() {
  vec4 mvPos = uModelView * vec4(aPosition, 1.0);
  vViewPos = mvPos.xyz;
  vNormal = normalize(uNormalMatrix * aNormal);
  vColor = aColor;
  vHighlight = aHighlight;
  gl_Position = uProjection * mvPos;
}
`

const FRAGMENT_SHADER_SOURCE = `
precision mediump float;

varying vec3 vNormal;
varying vec3 vColor;
varying vec3 vViewPos;
varying float vHighlight;

void main() {
  vec3 N = normalize(vNormal);
  vec3 L1 = normalize(vec3(0.55, 0.78, 0.95));
  vec3 L2 = normalize(vec3(-0.7, -0.35, 0.5));
  vec3 V = normalize(-vViewPos);
  vec3 H = normalize(L1 + V);

  float diff1 = max(dot(N, L1), 0.0);
  float diff2 = max(dot(N, L2), 0.0);
  float spec = pow(max(dot(N, H), 0.0), 32.0);
  float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5);

  vec3 warmAmbient = vColor * (0.48 + vHighlight * 0.12);
  vec3 keyLight = vColor * diff1 * 0.58;
  vec3 fillLight = vec3(0.97, 0.92, 0.88) * diff2 * 0.16;
  vec3 glacierRim = vec3(0.898, 0.976, 0.988) * (spec * 0.34 + rim * (0.14 + vHighlight * 0.12));

  vec3 finalColor = clamp(warmAmbient + keyLight + fillLight + glacierRim, 0.0, 1.0);
  gl_FragColor = vec4(finalColor, 1.0);
}
`

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '')
  const r = parseInt(clean.slice(0, 2), 16) / 255
  const g = parseInt(clean.slice(2, 4), 16) / 255
  const b = parseInt(clean.slice(4, 6), 16) / 255
  return [r, g, b]
}

const SLOT_CLOCKWISE_ARCS: Record<DayDialSlot, { startDeg: number; endDeg: number }> = {
  Morning: { startDeg: 84, endDeg: 6 },
  Afternoon: { startDeg: -6, endDeg: -84 },
  Evening: { startDeg: -96, endDeg: -174 },
  Night: { startDeg: 174, endDeg: 96 },
}

const UNTAKEN_RGB = hexToRgbTuple('#E7BCAD')
const EMPTY_RGB = hexToRgbTuple('#F3DDD4')

function buildTorusGeometry(
  normalized: readonly NormalizedDayDialSlot[],
  activeSlot: DayDialSlot | 'All'
) {
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const highlights: number[] = []
  const indices: number[] = []

  const majorR = 1.05
  const radialSegments = 20
  const tubularSegments = 30
  let vertexOffset = 0

  for (const item of normalized) {
    const meta = DAY_DIAL_SLOT_META[item.slot]
    const arc = SLOT_CLOCKWISE_ARCS[item.slot]
    const isSelected = activeSlot === item.slot
    const minorR = isSelected ? 0.215 : 0.17
    const zLift = isSelected ? 0.07 : 0.0
    const highlightVal = isSelected ? 1.0 : 0.0
    const activeRgb = hexToRgbTuple(meta.webglHex)
    const fallbackRgb = item.total > 0 ? UNTAKEN_RGB : EMPTY_RGB
    const progressRatio = item.total > 0 ? Math.min(1, item.taken / item.total) : 0

    const startRad = (arc.startDeg * Math.PI) / 180
    const endRad = (arc.endDeg * Math.PI) / 180

    for (let i = 0; i <= tubularSegments; i++) {
      const u = i / tubularSegments
      const theta = startRad + (endRad - startRad) * u
      const cosT = Math.cos(theta)
      const sinT = Math.sin(theta)

      const isFilled = progressRatio > 0 && u <= progressRatio + 0.0001
      const segColor = isFilled ? activeRgb : fallbackRgb

      for (let j = 0; j <= radialSegments; j++) {
        const v = (j / radialSegments) * Math.PI * 2
        const cosP = Math.cos(v)
        const sinP = Math.sin(v)

        const ringR = majorR + minorR * cosP
        const x = ringR * cosT
        const y = ringR * sinT
        const z = minorR * sinP + zLift

        const nx = cosP * cosT
        const ny = cosP * sinT
        const nz = sinP

        positions.push(x, y, z)
        normals.push(nx, ny, nz)
        colors.push(segColor[0], segColor[1], segColor[2])
        highlights.push(highlightVal)
      }
    }

    const rowStride = radialSegments + 1
    for (let i = 0; i < tubularSegments; i++) {
      for (let j = 0; j < radialSegments; j++) {
        const a = vertexOffset + i * rowStride + j
        const b = vertexOffset + (i + 1) * rowStride + j
        const c = vertexOffset + (i + 1) * rowStride + (j + 1)
        const d = vertexOffset + i * rowStride + (j + 1)
        indices.push(a, d, b)
        indices.push(b, d, c)
      }
    }

    // End caps so each arc looks cleanly machined
    for (const capEnd of [0, tubularSegments]) {
      const u = capEnd / tubularSegments
      const theta = startRad + (endRad - startRad) * u
      const cosT = Math.cos(theta)
      const sinT = Math.sin(theta)
      const isFilled = progressRatio > 0 && u <= progressRatio + 0.0001
      const segColor = isFilled ? activeRgb : fallbackRgb

      // Tangent direction along the torus (pointing outward from cap)
      const dirSign = capEnd === 0 ? -1 : 1
      const capNx = sinT * dirSign
      const capNy = -cosT * dirSign
      const capNz = 0

      const currentBase = positions.length / 3
      positions.push(majorR * cosT, majorR * sinT, zLift)
      normals.push(capNx, capNy, capNz)
      colors.push(segColor[0], segColor[1], segColor[2])
      highlights.push(highlightVal)

      for (let j = 0; j <= radialSegments; j++) {
        const v = (j / radialSegments) * Math.PI * 2
        const cosP = Math.cos(v)
        const sinP = Math.sin(v)
        const ringR = majorR + minorR * cosP
        positions.push(ringR * cosT, ringR * sinT, minorR * sinP + zLift)
        normals.push(capNx, capNy, capNz)
        colors.push(segColor[0], segColor[1], segColor[2])
        highlights.push(highlightVal)
      }

      for (let j = 0; j < radialSegments; j++) {
        if (capEnd === 0) {
          indices.push(currentBase, currentBase + 2 + j, currentBase + 1 + j)
        } else {
          indices.push(currentBase, currentBase + 1 + j, currentBase + 2 + j)
        }
      }
    }

    vertexOffset = positions.length / 3
  }

  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    colors: new Float32Array(colors),
    highlights: new Float32Array(highlights),
    indices: new Uint16Array(indices),
  }
}

function createPerspectiveMatrix(
  fovRad: number,
  aspect: number,
  near: number,
  far: number
): Float32Array {
  const f = 1.0 / Math.tan(fovRad / 2)
  const nf = 1 / (near - far)
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ])
}

function createModelViewMatrix(rotX: number, rotY: number, zDist: number): {
  modelView: Float32Array
  normalMatrix: Float32Array
} {
  const cx = Math.cos(rotX)
  const sx = Math.sin(rotX)
  const cy = Math.cos(rotY)
  const sy = Math.sin(rotY)

  // R = Rx * Ry (column-major for WebGL)
  const m00 = cy
  const m01 = sx * sy
  const m02 = -cx * sy

  const m10 = 0
  const m11 = cx
  const m12 = sx

  const m20 = sy
  const m21 = -sx * cy
  const m22 = cx * cy

  const modelView = new Float32Array([
    m00, m01, m02, 0,
    m10, m11, m12, 0,
    m20, m21, m22, 0,
    0, 0, zDist, 1,
  ])

  const normalMatrix = new Float32Array([
    m00, m01, m02,
    m10, m11, m12,
    m20, m21, m22,
  ])

  return { modelView, normalMatrix }
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  try {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader)
      return null
    }
    return shader
  } catch {
    return null
  }
}

function subscribeReducedMotion(callback: () => void) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {}
  }
  try {
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', callback)
      return () => mql.removeEventListener('change', callback)
    }
    if (typeof mql.addListener === 'function') {
      mql.addListener(callback)
      return () => mql.removeListener(callback)
    }
  } catch {
    // Ignore matchMedia errors
  }
  return () => {}
}

function getReducedMotionSnapshot(): boolean {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return false
    }
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

const getServerReducedMotion = () => false

export function DayDial3D(props: DayDialProps) {
  const {
    slots,
    activeSlot = 'All',
    onSelectSlot,
    onQuickLog,
    disable3D = false,
    compact = false,
    className,
  } = props

  const prefersReducedMotion = React.useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getServerReducedMotion
  )
  const [webglFailed, setWebglFailed] = React.useState(false)

  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const pointerTargetRef = React.useRef<{ x: number; y: number }>({ x: 0, y: 0 })

  const normalized = React.useMemo(() => normalizeDayDialSlots(slots), [slots])
  const { totalDoses, takenDoses, pct, isPerfect } = React.useMemo(
    () => computeDayDialTotals(normalized),
    [normalized]
  )
  const activeSummary =
    activeSlot !== 'All'
      ? normalized.find((item) => item.slot === activeSlot) ?? null
      : null

  const shouldFallback = disable3D || prefersReducedMotion || webglFailed

  React.useEffect(() => {
    if (shouldFallback) return
    const canvas = canvasRef.current
    if (!canvas) return

    let gl: WebGLRenderingContext | null = null
    try {
      const contextOpts: WebGLContextAttributes = {
        alpha: true,
        antialias: true,
        depth: true,
        powerPreference: 'low-power',
      }
      gl = (canvas.getContext('webgl2', contextOpts) ||
        canvas.getContext('webgl', contextOpts)) as WebGLRenderingContext | null
    } catch {
      gl = null
    }

    if (!gl) {
      Promise.resolve().then(() => setWebglFailed(true))
      return
    }

    const triggerFallback = () => {
      Promise.resolve().then(() => setWebglFailed(true))
    }

    const handleContextLost = (event: Event) => {
      event.preventDefault()
      triggerFallback()
    }
    canvas.addEventListener('webglcontextlost', handleContextLost)

    const vertShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE)
    const fragShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE)
    if (!vertShader || !fragShader) {
      if (vertShader) gl.deleteShader(vertShader)
      if (fragShader) gl.deleteShader(fragShader)
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      triggerFallback()
      return
    }

    const program = gl.createProgram()
    if (!program) {
      gl.deleteShader(vertShader)
      gl.deleteShader(fragShader)
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      triggerFallback()
      return
    }

    gl.attachShader(program, vertShader)
    gl.attachShader(program, fragShader)
    gl.linkProgram(program)

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program)
      gl.deleteShader(vertShader)
      gl.deleteShader(fragShader)
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      triggerFallback()
      return
    }

    let geometry: ReturnType<typeof buildTorusGeometry>
    try {
      geometry = buildTorusGeometry(normalized, activeSlot)
    } catch {
      gl.deleteProgram(program)
      gl.deleteShader(vertShader)
      gl.deleteShader(fragShader)
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      triggerFallback()
      return
    }

    const posBuffer = gl.createBuffer()
    const normBuffer = gl.createBuffer()
    const colorBuffer = gl.createBuffer()
    const highlightBuffer = gl.createBuffer()
    const indexBuffer = gl.createBuffer()

    if (!posBuffer || !normBuffer || !colorBuffer || !highlightBuffer || !indexBuffer) {
      if (posBuffer) gl.deleteBuffer(posBuffer)
      if (normBuffer) gl.deleteBuffer(normBuffer)
      if (colorBuffer) gl.deleteBuffer(colorBuffer)
      if (highlightBuffer) gl.deleteBuffer(highlightBuffer)
      if (indexBuffer) gl.deleteBuffer(indexBuffer)
      gl.deleteProgram(program)
      gl.deleteShader(vertShader)
      gl.deleteShader(fragShader)
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      triggerFallback()
      return
    }

    try {
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer)
      gl.bufferData(gl.ARRAY_BUFFER, geometry.positions, gl.STATIC_DRAW)

      gl.bindBuffer(gl.ARRAY_BUFFER, normBuffer)
      gl.bufferData(gl.ARRAY_BUFFER, geometry.normals, gl.STATIC_DRAW)

      gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer)
      gl.bufferData(gl.ARRAY_BUFFER, geometry.colors, gl.STATIC_DRAW)

      gl.bindBuffer(gl.ARRAY_BUFFER, highlightBuffer)
      gl.bufferData(gl.ARRAY_BUFFER, geometry.highlights, gl.STATIC_DRAW)

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geometry.indices, gl.STATIC_DRAW)
    } catch {
      gl.deleteBuffer(posBuffer)
      gl.deleteBuffer(normBuffer)
      gl.deleteBuffer(colorBuffer)
      gl.deleteBuffer(highlightBuffer)
      gl.deleteBuffer(indexBuffer)
      gl.deleteProgram(program)
      gl.deleteShader(vertShader)
      gl.deleteShader(fragShader)
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      triggerFallback()
      return
    }

    const aPosition = gl.getAttribLocation(program, 'aPosition')
    const aNormal = gl.getAttribLocation(program, 'aNormal')
    const aColor = gl.getAttribLocation(program, 'aColor')
    const aHighlight = gl.getAttribLocation(program, 'aHighlight')

    const uProjection = gl.getUniformLocation(program, 'uProjection')
    const uModelView = gl.getUniformLocation(program, 'uModelView')
    const uNormalMatrix = gl.getUniformLocation(program, 'uNormalMatrix')

    const projection = createPerspectiveMatrix((38 * Math.PI) / 180, 1, 0.1, 50)

    let rafId = 0
    let disposed = false
    let currentRotX = -0.34
    let currentRotY = 0.14
    const startTime = performance.now()

    const renderFrame = (now: number) => {
      if (disposed || !gl) return

      try {
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        const displayWidth = Math.max(1, Math.round(canvas.clientWidth * dpr))
        const displayHeight = Math.max(1, Math.round(canvas.clientHeight * dpr))
        if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
          canvas.width = displayWidth
          canvas.height = displayHeight
        }

        gl.viewport(0, 0, canvas.width, canvas.height)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.enable(gl.DEPTH_TEST)
        gl.enable(gl.CULL_FACE)

        const elapsed = (now - startTime) * 0.001
        const targetRotX =
          -0.34 + Math.sin(elapsed * 0.65) * 0.045 + pointerTargetRef.current.y * 0.28
        const targetRotY =
          0.14 + Math.cos(elapsed * 0.52) * 0.055 + pointerTargetRef.current.x * 0.32

        currentRotX += (targetRotX - currentRotX) * 0.09
        currentRotY += (targetRotY - currentRotY) * 0.09

        const { modelView, normalMatrix } = createModelViewMatrix(
          currentRotX,
          currentRotY,
          -4.25
        )

        gl.useProgram(program)

        if (aPosition >= 0) {
          gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer)
          gl.enableVertexAttribArray(aPosition)
          gl.vertexAttribPointer(aPosition, 3, gl.FLOAT, false, 0, 0)
        }
        if (aNormal >= 0) {
          gl.bindBuffer(gl.ARRAY_BUFFER, normBuffer)
          gl.enableVertexAttribArray(aNormal)
          gl.vertexAttribPointer(aNormal, 3, gl.FLOAT, false, 0, 0)
        }
        if (aColor >= 0) {
          gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer)
          gl.enableVertexAttribArray(aColor)
          gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, 0, 0)
        }
        if (aHighlight >= 0) {
          gl.bindBuffer(gl.ARRAY_BUFFER, highlightBuffer)
          gl.enableVertexAttribArray(aHighlight)
          gl.vertexAttribPointer(aHighlight, 1, gl.FLOAT, false, 0, 0)
        }

        if (uProjection) gl.uniformMatrix4fv(uProjection, false, projection)
        if (uModelView) gl.uniformMatrix4fv(uModelView, false, modelView)
        if (uNormalMatrix) gl.uniformMatrix3fv(uNormalMatrix, false, normalMatrix)

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
        gl.drawElements(gl.TRIANGLES, geometry.indices.length, gl.UNSIGNED_SHORT, 0)

        rafId = requestAnimationFrame(renderFrame)
      } catch {
        disposed = true
        cancelAnimationFrame(rafId)
        triggerFallback()
      }
    }

    rafId = requestAnimationFrame(renderFrame)

    return () => {
      disposed = true
      cancelAnimationFrame(rafId)
      canvas.removeEventListener('webglcontextlost', handleContextLost)
      if (gl) {
        gl.deleteBuffer(posBuffer)
        gl.deleteBuffer(normBuffer)
        gl.deleteBuffer(colorBuffer)
        gl.deleteBuffer(highlightBuffer)
        gl.deleteBuffer(indexBuffer)
        gl.deleteProgram(program)
        gl.deleteShader(vertShader)
        gl.deleteShader(fragShader)
      }
    }
  }, [shouldFallback, normalized, activeSlot])

  if (shouldFallback) {
    return <DayDialSvg {...props} dialMode="svg-fallback" />
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2
    pointerTargetRef.current = {
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    }
  }

  const handlePointerLeave = () => {
    pointerTargetRef.current = { x: 0, y: 0 }
  }

  return (
    <section
      data-slot="day-dial"
      data-dial-mode="webgl-3d"
      aria-label="24-hour supplement day dial"
      className={cn(
        'bg-[#FBF5EE] text-[#7B1928] border border-[#7B1928]/15 rounded-[var(--radius-card)] shadow-[var(--shadow-card)]',
        compact ? 'p-4 sm:p-5' : 'p-5 sm:p-6',
        className
      )}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[#F3DDD4] border border-[#7B1928]/15 text-[#7B1928]">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold tracking-tight text-[#7B1928]">
              24-Hour Day Dial
            </h2>
            <p className="text-[11px] font-medium text-[#8B313C]">
              Interactive 3D supplement rhythm
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center rounded-full bg-[#E5F9FC] border border-[#1B6B78]/25 px-2.5 py-1 text-[11px] font-bold text-[#1B6B78] tabular-nums">
          {takenDoses}/{totalDoses} logged
        </span>
      </div>

      <div className="flex flex-col items-center gap-5">
        <div
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className={cn(
            'relative mx-auto w-full aspect-square flex items-center justify-center',
            compact ? 'max-w-[208px]' : 'max-w-[256px]'
          )}
        >
          {/* Soft warm backdrop behind central readout */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[22%] rounded-full bg-[#F8ECE1] border border-[#7B1928]/10 shadow-inner"
          />

          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="relative z-10 h-full w-full block"
          />

          {/* Crisp quadrant labels over corners of the 3D dial */}
          {(['Morning', 'Afternoon', 'Evening', 'Night'] as const).map((slotName) => {
            const meta = DAY_DIAL_SLOT_META[slotName]
            const slotObj = normalized.find((s) => s.slot === slotName)
            const posClass =
              slotName === 'Morning'
                ? 'top-0 right-0'
                : slotName === 'Afternoon'
                  ? 'bottom-0 right-0'
                  : slotName === 'Evening'
                    ? 'bottom-0 left-0'
                    : 'top-0 left-0'
            const textClass =
              slotName === 'Morning'
                ? 'text-[#7B1928]'
                : slotName === 'Afternoon'
                  ? 'text-[#1B6B78]'
                  : slotName === 'Evening'
                    ? 'text-[#A82117]'
                    : 'text-[#54101B]'
            return (
              <span
                key={slotName}
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute z-20 inline-flex items-center gap-1 rounded-full border border-[#7B1928]/16 bg-[#FBF5EE]/95 px-2 py-0.5 text-[10px] font-bold shadow-xs',
                  posClass,
                  textClass
                )}
              >
                <span
                  className="size-1.5 rounded-full shrink-0"
                  style={{ backgroundColor: meta.webglHex }}
                />
                <span>{slotName}</span>
                {slotObj && slotObj.total > 0 ? (
                  <span className="tabular-nums text-[#8B313C]">
                    {slotObj.taken}/{slotObj.total}
                  </span>
                ) : null}
              </span>
            )
          })}

          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
            <DayDialCenterReadout
              pct={pct}
              takenDoses={takenDoses}
              totalDoses={totalDoses}
              isPerfect={isPerfect}
              activeSummary={activeSummary}
              compact={compact}
            />
          </div>
        </div>

        <div className="w-full">
          <DayDialControls
            normalized={normalized}
            activeSlot={activeSlot}
            onSelectSlot={onSelectSlot}
            onQuickLog={onQuickLog}
            compact={compact}
          />
        </div>
      </div>
    </section>
  )
}
