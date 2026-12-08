import styles from './orbit-visual.module.css'

export type OrbitPhase = {
  id: string
  index: string
  label: string
  description: string
}

export const ORBIT_PHASES: readonly OrbitPhase[] = [
  {
    id: 'discover',
    index: '01 / DISCOVER',
    label: '理解',
    description: '理解业务上下文，为后续验证建立清晰的起点。',
  },
  {
    id: 'design',
    index: '02 / DESIGN',
    label: '设计',
    description: '把验证目标组织成可执行、可复用的测试设计。',
  },
  {
    id: 'execute',
    index: '03 / EXECUTE',
    label: '执行',
    description: '让执行过程与验证证据形成可追踪的记录。',
  },
  {
    id: 'insight',
    index: '04 / INSIGHT',
    label: '洞察',
    description: '通过结果和证据理解质量变化，支持下一次决策。',
  },
]

export type OrbitVisualProps = {
  activePhase: number
  motion: 'on' | 'off'
}

/**
 * Conceptual verification orbit. It visualises the four-phase model and is
 * explicitly not live service data; the caption says so for every viewer.
 */
export function OrbitVisual({ activePhase, motion }: OrbitVisualProps) {
  return (
    <svg
      className={styles.orbit}
      data-motion={motion}
      viewBox="0 0 620 330"
      role="img"
      aria-label="软件验证流程概念图，包含理解、设计、执行、洞察四个阶段；非实时运行数据"
    >
      <defs>
        <radialGradient id="orbit-halo">
          <stop offset="0" className={styles.haloStart} />
          <stop offset="1" className={styles.haloEnd} />
        </radialGradient>
        <linearGradient id="orbit-ring" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" className={styles.ringStart} />
          <stop offset="1" className={styles.ringEnd} />
        </linearGradient>
      </defs>

      <circle cx="310" cy="158" r="150" fill="url(#orbit-halo)" />

      <g className={styles.staticRings}>
        <circle cx="310" cy="158" r="136" />
        <circle cx="310" cy="158" r="108" />
        <circle cx="310" cy="158" r="78" />
        <path d="M110 158H510M310 4V312" className={styles.axis} />
      </g>

      <g className={styles.orbital}>
        <circle
          cx="310"
          cy="158"
          r="120"
          className={styles.orbitTrack}
          strokeDasharray="2 10"
        />
        <circle cx="310" cy="38" r="4" className={styles.satelliteLime} />
        <circle cx="310" cy="278" r="3" className={styles.satelliteBlue} />
      </g>

      <circle
        cx="310"
        cy="158"
        r="95"
        className={styles.progressRing}
        strokeDasharray="35 65"
      />

      <g className={styles.connectors}>
        <path d="M227 112H185L157 84H78" />
        <path d="M393 112H435L463 84H542" />
        <path d="M227 204H185L157 232H78" />
        <path d="M393 204H435L463 232H542" />
      </g>

      <g
        className={styles.node}
        data-active={activePhase === 0}
        data-phase="discover"
      >
        <rect x="18" y="58" width="146" height="52" rx="9" />
        <circle cx="34" cy="75" r="4" className={styles.dotDiscover} />
        <text x="45" y="79" className={styles.nodeIndex}>
          01 DISCOVER
        </text>
        <text x="34" y="97" className={styles.nodeLabel}>
          理解与采集
        </text>
      </g>

      <g
        className={styles.node}
        data-active={activePhase === 1}
        data-phase="design"
      >
        <rect x="456" y="58" width="146" height="52" rx="9" />
        <circle cx="472" cy="75" r="4" className={styles.dotDesign} />
        <text x="483" y="79" className={styles.nodeIndex}>
          02 DESIGN
        </text>
        <text x="472" y="97" className={styles.nodeLabel}>
          设计验证
        </text>
      </g>

      <g
        className={styles.node}
        data-active={activePhase === 2}
        data-phase="execute"
      >
        <rect x="456" y="206" width="146" height="52" rx="9" />
        <circle cx="472" cy="223" r="4" className={styles.dotExecute} />
        <text x="483" y="227" className={styles.nodeIndex}>
          03 EXECUTE
        </text>
        <text x="472" y="245" className={styles.nodeLabel}>
          执行与证据
        </text>
      </g>

      <g
        className={styles.node}
        data-active={activePhase === 3}
        data-phase="insight"
      >
        <rect x="18" y="206" width="146" height="52" rx="9" />
        <circle cx="34" cy="223" r="4" className={styles.dotInsight} />
        <text x="45" y="227" className={styles.nodeIndex}>
          04 INSIGHT
        </text>
        <text x="34" y="245" className={styles.nodeLabel}>
          质量洞察
        </text>
      </g>

      <circle cx="310" cy="158" r="60" className={styles.pulse} />
      <rect
        x="267"
        y="115"
        width="86"
        height="86"
        rx="24"
        className={styles.core}
      />
      <path
        d="M289 144l21 27 22-27"
        className={styles.coreGlyph}
        strokeWidth="10"
        strokeLinecap="square"
      />
      <text x="310" y="222" className={styles.coreLabel}>
        VERIFY / CORE
      </text>
      <text x="20" y="318" className={styles.caption}>
        CONCEPT VISUALIZATION
      </text>
      <text x="600" y="318" className={styles.captionEnd}>
        NOT LIVE DATA
      </text>
    </svg>
  )
}
