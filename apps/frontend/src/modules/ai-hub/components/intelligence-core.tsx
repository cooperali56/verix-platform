import styles from '../ai-hub.module.css'

/**
 * AI Hub's module-level识别符号. It is decorative only: the concept map does
 * not represent real dependencies, run state, or evaluation results.
 */
export function IntelligenceCore() {
  return (
    <div className={styles.coreVisual} aria-hidden="true">
      <svg
        className={styles.coreSvg}
        viewBox="0 0 400 270"
        focusable="false"
        role="presentation"
      >
        <defs>
          <radialGradient id="ai-hub-core-halo">
            <stop
              offset="0%"
              stopColor="var(--vx-color-action-default)"
              stopOpacity="0.16"
            />
            <stop
              offset="100%"
              stopColor="var(--vx-color-action-default)"
              stopOpacity="0"
            />
          </radialGradient>
        </defs>

        <circle cx="200" cy="134" r="128" fill="url(#ai-hub-core-halo)" />

        <g
          fill="none"
          stroke="var(--ai-node-line)"
          strokeWidth="1"
          opacity="0.72"
        >
          <circle cx="200" cy="134" r="103" strokeDasharray="2 6" />
          <circle cx="200" cy="134" r="74" opacity="0.55" />
          <path
            d="M200 134 L83 50 M200 134 L317 50 M200 134 L73 188 M200 134 L327 188 M200 134 V246"
            strokeDasharray="4 5"
          />
        </g>

        <g
          fill="var(--ai-node-surface)"
          stroke="var(--ai-node-line)"
          strokeWidth="1"
        >
          <rect x="36" y="27" width="94" height="42" rx="9" />
          <rect x="270" y="27" width="94" height="42" rx="9" />
          <rect x="19" y="167" width="108" height="42" rx="9" />
          <rect x="273" y="167" width="108" height="42" rx="9" />
          <rect x="145" y="227" width="110" height="34" rx="9" />
        </g>

        <g
          fill="none"
          stroke="var(--ai-node-ink)"
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m51 47 9-5 9 5-9 5zM51 52l9 5 9-5" />
          <path d="M286 41h17v15h-17zM290 46h9m-9 5h6" />
          <path d="M35 178v10m-4-6h8m0 9h8m-4-4v8" />
          <path d="M287 180h10v10h-10zM297 185h8v9h-8" />
          <path d="m160 243 4 4 8-9" />
        </g>

        <g
          fill="var(--ai-node-ink)"
          fontFamily="var(--vx-font-sans)"
          fontSize="12"
          fontWeight="600"
        >
          <text x="76" y="52">
            Skill
          </text>
          <text x="309" y="52">
            Prompt
          </text>
          <text x="51" y="193">
            Tool
          </text>
          <text x="310" y="193">
            Workflow
          </text>
          <text x="181" y="248">
            Evaluate
          </text>
        </g>

        <g
          fill="var(--ai-core-fill)"
          stroke="var(--ai-core-stroke)"
          strokeWidth="1"
        >
          <rect
            x="155"
            y="89"
            width="90"
            height="90"
            rx="24"
            transform="rotate(45 200 134)"
            strokeOpacity="0.35"
          />
          <rect
            x="162"
            y="96"
            width="76"
            height="76"
            rx="20"
            transform="rotate(45 200 134)"
          />
        </g>

        <path
          d="M200 103l7 18 18 7-18 7-7 18-7-18-18-7 18-7z"
          fill="var(--vx-color-action-default)"
        />
        <text
          x="200"
          y="166"
          fill="var(--ai-core-ink)"
          fontFamily="var(--vx-font-sans)"
          fontSize="10"
          fontWeight="650"
          letterSpacing="2"
          textAnchor="middle"
        >
          AGENT
        </text>

        <g fill="var(--ai-core-ink)">
          <circle cx="134" cy="87" r="3" />
          <circle cx="266" cy="87" r="3" />
          <circle cx="135" cy="162" r="3" />
          <circle cx="265" cy="162" r="3" />
          <circle cx="200" cy="207" r="3" />
        </g>
      </svg>
      <p className={styles.coreCaption}>AI 资产协同 · 概念示意</p>
    </div>
  )
}
