import {
  AlertTriangle,
  CheckCircle2,
  CircleStop,
  LoaderCircle,
  Send,
  Sparkles,
} from 'lucide-react'
import { useRef, type KeyboardEvent } from 'react'

import { Button, EmptyState, Icon, StatusBadge } from '@/design-system'

import { runStatus } from '../../labels'
import type {
  AiAsset,
  BuilderMessage,
  BuilderRunAccepted,
} from '../builder-api'
import type { RunStreamState } from '../use-run-stream'
import { shortId } from '../builder-utils'
import styles from '../builder-studio.module.css'

const QUICK_PROMPTS = [
  '增加 test_data 字段，并保留原有步骤和预期结果。',
  '复用现有边界值分析 Skill。',
  '检查当前草稿配置，给出修正建议。',
]

export type StudioConversationProps = {
  messages: BuilderMessage[]
  assets: AiAsset[]
  prompt: string
  onPromptChange: (value: string) => void
  onSend: () => void
  onCancel: () => void
  sending: boolean
  canUse: boolean
  archived: boolean
  activeRun: BuilderRunAccepted | null
  stream: RunStreamState
  sendError?: string | null
  onOpenAsset?: (assetId: string) => void
}

export function StudioConversation({
  messages,
  assets,
  prompt,
  onPromptChange,
  onSend,
  onCancel,
  sending,
  canUse,
  archived,
  activeRun,
  stream,
  sendError,
  onOpenAsset,
}: StudioConversationProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const terminal =
    stream.phase === 'closed' ||
    stream.closeStatus === 'succeeded' ||
    stream.closeStatus === 'failed' ||
    stream.closeStatus === 'cancelled' ||
    stream.closeStatus === 'timed_out'
  const cancelRequested =
    activeRun?.status === 'cancel_requested' ||
    stream.events.some((event) => event.type === 'run.cancel_requested')
  const disabled = archived || !canUse
  const inputDisabled = disabled || Boolean(activeRun && !terminal) || sending

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault()
      if (!inputDisabled && prompt.trim()) onSend()
    }
  }

  return (
    <section className={styles.conversation} aria-label="构建对话">
      <header className={styles.panelHead}>
        <div className={styles.panelHeadTitle}>
          <Icon icon={Sparkles} size="sm" />
          <h2>构建对话</h2>
        </div>
        <span className={styles.panelMeta}>Builder Agent · 受控工具</span>
      </header>

      <div
        ref={scrollRef}
        className={styles.messages}
        aria-live="polite"
        aria-label="构建消息"
      >
        {messages.length === 0 && !activeRun ? (
          <div className={styles.conversationEmpty}>
            <EmptyState
              icon={Sparkles}
              title="描述你想创建的 AI"
              description="Builder 会先搜索已有资产，再创建可验证的草稿。正式发布始终由用户确认。"
            />
          </div>
        ) : (
          messages.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
              assets={assets}
              onOpenAsset={onOpenAsset}
            />
          ))
        )}

        {activeRun ? (
          <div className={styles.activeRun} data-phase={stream.phase}>
            <div className={styles.activeRunHead}>
              <span className={styles.activeRunIcon} aria-hidden="true">
                {stream.phase === 'failed' ? (
                  <Icon icon={AlertTriangle} size="sm" />
                ) : stream.phase === 'closed' ? (
                  <Icon icon={CheckCircle2} size="sm" />
                ) : (
                  <Icon icon={LoaderCircle} size="sm" className={styles.spin} />
                )}
              </span>
              <div>
                <strong>
                  Builder Run {activeRun.business_number}
                  <span> · {shortId(activeRun.run_id)}</span>
                </strong>
                <small>
                  {stream.error
                    ? stream.error
                    : stream.closeStatus
                      ? `终态：${runStatus(stream.closeStatus).label}`
                      : `状态：${runStatus(activeRun.status).label}`}
                </small>
              </div>
              <StatusBadge
                tone={runStatus(stream.closeStatus ?? activeRun.status).tone}
              >
                {runStatus(stream.closeStatus ?? activeRun.status).label}
              </StatusBadge>
              {!terminal && !cancelRequested ? (
                <Button
                  variant="ghost"
                  size="sm"
                  leadingIcon={CircleStop}
                  onClick={onCancel}
                >
                  停止
                </Button>
              ) : null}
              {cancelRequested && !terminal ? (
                <span className={styles.runNotice}>
                  取消请求已提交，等待服务端终态
                </span>
              ) : null}
            </div>
            {stream.events.length > 0 ? (
              <ol className={styles.liveEvents} aria-label="实时构建事件">
                {stream.events.slice(-6).map((event) => (
                  <li key={`${event.seq}-${event.type}`}>
                    <span>#{event.seq}</span>
                    <code>{event.type}</code>
                    <span>{summarizeEvent(event.data)}</span>
                  </li>
                ))}
              </ol>
            ) : stream.phase === 'connecting' ||
              stream.phase === 'reconnecting' ? (
              <p className={styles.liveHint}>
                {stream.phase === 'reconnecting'
                  ? '事件流中断，正在按已确认序号恢复…'
                  : '正在连接真实事件流…'}
              </p>
            ) : null}
          </div>
        ) : null}

        {activeRun &&
        terminal &&
        (stream.closeStatus === 'failed' ||
          stream.closeStatus === 'timed_out') ? (
          <div className={styles.runFailure} role="alert">
            <Icon icon={AlertTriangle} size="sm" />
            <div>
              <strong>Builder Run 未成功</strong>
              <p>
                {stream.closeStatus === 'timed_out'
                  ? '服务端报告执行超时。'
                  : '服务端报告执行失败。'}
                失败原因以 Run 详情和事件为准；本页不会用模拟结果替代。
              </p>
            </div>
          </div>
        ) : null}
      </div>

      <div className={styles.composeWrap}>
        <div className={styles.composer}>
          <label className={styles.visuallyHidden} htmlFor="builder-prompt">
            构建需求
          </label>
          <textarea
            id="builder-prompt"
            value={prompt}
            onChange={(event) => onPromptChange(event.target.value)}
            onKeyDown={handleKeyDown}
            rows={3}
            maxLength={3000}
            placeholder="继续描述你的需求，例如：增加 test_data 字段…"
            disabled={inputDisabled}
            aria-describedby="builder-prompt-hint"
          />
          <div className={styles.composerFoot}>
            <div className={styles.builderModel}>
              <span>Builder 模型</span>
              <strong>平台配置 · 只读</strong>
            </div>
            <span className={styles.sendHint} id="builder-prompt-hint">
              Ctrl / ⌘ + Enter 发送 · 不自动发布
            </span>
            <Button
              size="sm"
              leadingIcon={Send}
              loading={sending}
              onClick={onSend}
              disabled={inputDisabled || !prompt.trim()}
            >
              发送
            </Button>
          </div>
        </div>
        {sendError ? (
          <p className={styles.inlineError} role="alert">
            {sendError}
          </p>
        ) : null}
        {disabled ? (
          <p className={styles.composerDisabled}>
            {archived
              ? '工作空间已归档，构建对话只读。'
              : '当前账号缺少 ai:builder:use，无法发送构建任务。'}
          </p>
        ) : null}
        <div className={styles.quickPrompts} aria-label="快捷构建提示">
          {QUICK_PROMPTS.map((text) => (
            <button
              key={text}
              type="button"
              onClick={() => onPromptChange(text)}
              disabled={inputDisabled}
            >
              {text}
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}

function MessageBubble({
  message,
  assets,
  onOpenAsset,
}: {
  message: BuilderMessage
  assets: AiAsset[]
  onOpenAsset?: (assetId: string) => void
}) {
  if (message.role === 'user') {
    return (
      <div className={styles.messageUser}>
        <div className={styles.userBubble}>{message.content}</div>
      </div>
    )
  }
  const touched = message.metadata?.touched_assets ?? []
  const debugRuns = message.metadata?.debug_runs ?? []
  return (
    <div className={styles.messageAssistant}>
      <span className={styles.botIcon} aria-hidden="true">
        <Icon icon={Sparkles} size="sm" />
      </span>
      <div className={styles.botBody}>
        <div className={styles.botHead}>
          <strong>AI Builder</strong>
          <span>持久化消息</span>
        </div>
        <p className={styles.messageText}>{message.content}</p>
        {touched.length > 0 ? (
          <div className={styles.messageEvents}>
            <strong>本次触及的工作集资产</strong>
            {touched.map((assetId) => {
              const asset = assets.find((item) => item.id === assetId)
              return (
                <button
                  key={assetId}
                  type="button"
                  onClick={() => onOpenAsset?.(assetId)}
                  disabled={!asset}
                >
                  <Icon icon={Sparkles} size="sm" />
                  <span>{asset?.name ?? shortId(assetId)}</span>
                  <small>{asset ? '查看资产' : '资产详情不可读'}</small>
                </button>
              )
            })}
          </div>
        ) : null}
        {debugRuns.length > 0 ? (
          <div className={styles.messageEvents}>
            <strong>Debug Run</strong>
            {debugRuns.map((runId) => (
              <div key={runId} className={styles.eventStatic}>
                <Icon icon={CheckCircle2} size="sm" />
                <span>{shortId(runId)}</span>
                <small>可在 Debug Console 查看</small>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}

function summarizeEvent(data: Record<string, unknown>): string {
  const keys = Object.keys(data)
  if (keys.length === 0) return '无附加字段'
  return keys
    .slice(0, 2)
    .map((key) => `${key}=${String(data[key])}`)
    .join(' · ')
}
