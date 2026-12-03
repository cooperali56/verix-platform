import { useId } from 'react'

const centerX = 200
const centerY = 170

// Project the lit hemisphere with the same tilt and perspective as the design.
const surface = Array.from({ length: 18 }, (_, row) => {
  const latitude = -Math.PI / 2 + (row * Math.PI) / 17
  return Array.from({ length: 34 }, (_, column) => {
    const longitude = (column * Math.PI * 2) / 34
    const x = Math.cos(latitude) * Math.cos(longitude)
    const y = Math.sin(latitude)
    const z = Math.cos(latitude) * Math.sin(longitude)
    const tiltedY = x * 0.5 + y * 0.86
    const depth = z * 0.9 + tiltedY * 0.436
    const scale = 91 / (1.1 - depth * 0.16)
    return {
      key: row * 34 + column,
      x: centerX + (x * 0.86 - y * 0.5) * scale,
      y: centerY + (tiltedY * 0.9 - z * 0.436) * scale,
      depth,
    }
  }).filter(({ depth }) => depth >= -0.1)
}).flat()

export function OrbitField() {
  const id = useId()
  return (
    <svg className="orbit-field" viewBox="0 0 400 340" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-halo`}>
          <stop stopColor="var(--orbit-field-halo)" stopOpacity=".6" />
          <stop
            offset=".55"
            stopColor="var(--orbit-field-glow)"
            stopOpacity=".14"
          />
          <stop
            offset="1"
            stopColor="var(--orbit-field-glow)"
            stopOpacity="0"
          />
        </radialGradient>
        <radialGradient id={`${id}-core`} cx=".38" cy=".32">
          <stop stopColor="var(--orbit-field-highlight)" stopOpacity=".65" />
          <stop
            offset=".48"
            stopColor="var(--orbit-field-glow)"
            stopOpacity=".35"
          />
          <stop
            offset="1"
            stopColor="var(--orbit-hero-gradient-end)"
            stopOpacity=".12"
          />
        </radialGradient>
      </defs>
      <circle cx={centerX} cy={centerY} r="155" fill={`url(#${id}-halo)`} />
      <g fill="none" stroke="currentColor">
        <circle
          cx={centerX}
          cy={centerY}
          r="137"
          opacity=".17"
          strokeDasharray="1 7"
        />
        <circle cx={centerX} cy={centerY} r="110" opacity=".19" />
        <path d="M200 20V320M48 170H352" opacity=".12" strokeDasharray="3 7" />
      </g>
      <circle cx={centerX} cy={centerY} r="88" fill={`url(#${id}-core)`} />
      {surface.map(({ key, x, y, depth }) => (
        <circle
          key={key}
          cx={x.toFixed(1)}
          cy={y.toFixed(1)}
          r={(0.65 + depth * 1.1).toFixed(2)}
          fill={depth > 0.8 ? 'var(--orbit-field-highlight)' : 'currentColor'}
          opacity={0.25 + depth * 0.65}
        />
      ))}
      <g className="orbit-field-rotation">
        <g fill="none" stroke="currentColor">
          <ellipse
            cx={centerX}
            cy={centerY}
            rx="148"
            ry="60"
            transform="rotate(-27 200 170)"
            opacity=".9"
          />
          <ellipse
            cx={centerX}
            cy={centerY}
            rx="130"
            ry="59"
            transform="rotate(55 200 170)"
            strokeDasharray="3 6"
          />
          <ellipse
            cx={centerX}
            cy={centerY}
            rx="133"
            ry="92"
            transform="rotate(15 200 170)"
            opacity=".45"
          />
        </g>
        <circle cx="322" cy="107" r="4.5" fill="var(--orbit-hero-action)" />
        <circle cx="119" cy="255" r="3" fill="var(--orbit-field-highlight)" />
        <circle cx="142" cy="74" r="2.8" fill="var(--orbit-field-cyan)" />
      </g>
    </svg>
  )
}
