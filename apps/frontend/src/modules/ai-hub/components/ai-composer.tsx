import { ArrowRight, Boxes, CornerDownLeft, Sparkles } from 'lucide-react'
import { useId, useState } from 'react'

import { Button, Icon } from '@/design-system'

import styles from '../ai-hub.module.css'

export type AiComposerProps = {
  canUse: boolean
  canBuild: boolean
  onStartBuild?: (intent: string) => void
}

type Mode = 'use' | 'build'

// Target pages are intentionally not simulated. Flip these gates only after the
// real Capability directory / Execution Studio and Builder Studio are delivered.
const USE_TARGET_DELIVERED = false
const BUILD_TARGET_DELIVERED = true

const EXAMPLES: Record<Mode, string[]> = {
  use: [
    '为登录功能生成边界值测试用例',
    '分析接口参数约束与测试风险',
    '审查需求的歧义与可测性',
  ],
  build: [
    '创建测试设计 Agent',
    '创建边界值分析 Skill',
    '创建接口测试 Workflow',
  ],
}

export function AiComposer({
  canUse,
  canBuild,
  onStartBuild,
}: AiComposerProps) {
  const [mode, setMode] = useState<Mode>('use')
  const [intent, setIntent] = useState('')
  const inputId = useId()
  const hintId = useId()

  const inputDisabled = mode === 'use' ? !canUse : !canBuild
  const targetDelivered =
    mode === 'use' ? USE_TARGET_DELIVERED : BUILD_TARGET_DELIVERED
  const actionDisabled = inputDisabled || !targetDelivered

  const hint =
    mode === 'use'
      ? !canUse
        ? '当前账号缺少 ai:run:submit，无法发起执行。'
        : '能力目录与 Execution Studio 尚未交付，本页不会发起模拟执行。'
      : !canBuild
        ? '当前账号缺少 ai:builder:use，无法创建构建工作空间。'
        : '进入真实 Builder Studio；需求仅预填，由你确认后才会发送。'

  function switchMode(next: Mode) {
    // Switching never clears the drafted intent.
    if (next === mode) return
    if (next === 'build' && !canBuild) return
    if (next === 'use' && !canUse) return
    setMode(next)
  }

  return (
    <div className={styles.composer}>
      <div
        className={styles.composerModes}
        role="group"
        aria-label="AI 使用模式"
      >
        <button
          type="button"
          className={styles.composerMode}
          aria-pressed={mode === 'use'}
          onClick={() => switchMode('use')}
          disabled={!canUse}
          title={!canUse ? '当前账号缺少 ai:run:submit。' : undefined}
        >
          <Icon icon={Sparkles} size="sm" />
          使用 AI
        </button>
        <button
          type="button"
          className={styles.composerMode}
          aria-pressed={mode === 'build'}
          onClick={() => switchMode('build')}
          disabled={!canBuild}
          title={!canBuild ? '当前账号缺少 ai:builder:use。' : undefined}
        >
          <Icon icon={Boxes} size="sm" />
          创建 AI
        </button>
      </div>

      <label className={styles.visuallyHidden} htmlFor={inputId}>
        {mode === 'use' ? '任务描述' : '构建需求'}
      </label>
      <textarea
        id={inputId}
        className={styles.composerInput}
        value={intent}
        onChange={(event) => setIntent(event.target.value)}
        rows={3}
        maxLength={2000}
        disabled={inputDisabled}
        placeholder={
          mode === 'use'
            ? '描述任务，例如：为登录功能生成边界值测试用例…'
            : '描述想创建的 Agent、Skill、Tool 或 Workflow…'
        }
        aria-describedby={hintId}
      />

      <div className={styles.composerFooter}>
        {mode === 'use' ? (
          <span className={styles.capabilityGate}>
            <Icon icon={Sparkles} size="sm" />
            能力目录接入中
          </span>
        ) : (
          <span className={styles.capabilityGate}>
            <Icon icon={Boxes} size="sm" />
            草稿优先 · 人工确认发布
          </span>
        )}
        <span className={styles.composerCount}>{intent.length}/2000</span>
        <Button
          trailingIcon={mode === 'use' ? ArrowRight : CornerDownLeft}
          disabled={actionDisabled}
          title={hint}
          onClick={() => {
            if (mode === 'build') onStartBuild?.(intent.trim())
          }}
        >
          {mode === 'use' ? '选择能力' : '进入 Builder Studio'}
        </Button>
      </div>

      <p id={hintId} className={styles.composerHint}>
        {hint}
      </p>

      <div className={styles.examples} aria-label="示例需求">
        <span className={styles.examplesLabel}>试试</span>
        {EXAMPLES[mode].map((example) => (
          <button
            key={example}
            type="button"
            className={styles.exampleChip}
            onClick={() => setIntent(example)}
            disabled={inputDisabled}
          >
            {example}
          </button>
        ))}
      </div>
    </div>
  )
}
