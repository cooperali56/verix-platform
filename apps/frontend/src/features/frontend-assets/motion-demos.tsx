import { type CSSProperties, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { LoadingState } from '@/components/ui/feedback'
import { Skeleton } from '@/components/ui/skeleton'

const easings = ['ease', 'ease-in', 'ease-out', 'ease-in-out', 'linear']
const presets: Record<
  string,
  { duration: number; easing: string; code: string }
> = {
  'dialog-enter-exit': {
    duration: 200,
    easing: 'ease',
    code: '<DialogContent /> // data-state: fade and zoom',
  },
  'dropdown-enter-exit': {
    duration: 150,
    easing: 'ease',
    code: '<DropdownMenuContent /> // data-side: slide',
  },
  'button-focus-hover': {
    duration: 150,
    easing: 'ease-out',
    code: '<Button /> // transition-all, focus-visible:ring',
  },
  'tool-row-hover': {
    duration: 140,
    easing: 'ease',
    code: '<button className="tool-row" />',
  },
  'loading-spin': {
    duration: 1000,
    easing: 'linear',
    code: '<LoadingState /> // animate-spin',
  },
  'skeleton-pulse': {
    duration: 2000,
    easing: 'ease-in-out',
    code: '<Skeleton className="h-4 w-48" /> // animate-pulse',
  },
  'task-progress': {
    duration: 400,
    easing: 'linear',
    code: '<progress value={completed} max={100} />',
  },
  'reduced-motion': {
    duration: 200,
    easing: 'ease',
    code: '@media (prefers-reduced-motion: reduce) {\n  *, ::before, ::after {\n    animation-duration: 0.01ms !important;\n    transition-duration: 0.01ms !important;\n  }\n}',
  },
}

export function MotionPreview({
  assetId,
  renderCode,
}: {
  assetId: string
  renderCode: (code: string) => React.ReactNode
}) {
  const { t } = useTranslation('frontendAssets')
  const name = assetId.replace('motion.', '')
  const preset = presets[name]
  const [playing, setPlaying] = useState(false)
  const [run, setRun] = useState(0)
  const [duration, setDuration] = useState(preset?.duration ?? 200)
  const [easing, setEasing] = useState(preset?.easing ?? 'ease')
  const [open, setOpen] = useState(false)
  const overlay = name === 'dialog-enter-exit' || name === 'dropdown-enter-exit'
  const progress = name === 'task-progress'
  if (!preset) return null
  const effectStyle = {
    animationDuration: `${duration}ms`,
    animationTimingFunction: easing,
  }
  const scopeStyle = {
    '--preview-duration': effectStyle.animationDuration,
    '--preview-easing': easing,
    '--preview-play': playing ? 'running' : 'paused',
  } as CSSProperties

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {!overlay && (
          <>
            <Button
              type="button"
              size="sm"
              onClick={() => setPlaying(!playing)}
            >
              {t(playing ? 'pause' : 'play')}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setRun(run + 1)
                setPlaying(true)
              }}
            >
              {t('replay')}
            </Button>
          </>
        )}
        {!progress && (
          <>
            <label className="flex flex-wrap items-center gap-2 text-sm">
              {t('duration')}
              <input
                type="range"
                min="100"
                max="2400"
                step="10"
                value={duration}
                onChange={(event) => setDuration(Number(event.target.value))}
              />
              <output>{duration}ms</output>
            </label>
            <label className="flex items-center gap-2 text-sm">
              {t('easing')}
              <select
                className="rounded-md border bg-background p-1.5"
                value={easing}
                onChange={(event) => setEasing(event.target.value)}
              >
                {easings.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
          </>
        )}
      </div>
      <div
        className="grid min-h-36 content-center gap-3 rounded-md border bg-card p-4"
        style={scopeStyle}
      >
        {name === 'dialog-enter-exit' && (
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button type="button" className="justify-self-start">
                {t('play')}
              </Button>
            </DialogTrigger>
            <DialogContent style={effectStyle}>
              <DialogTitle>{t('sampleTitle')}</DialogTitle>
              <DialogDescription>{t('demo')}</DialogDescription>
            </DialogContent>
          </Dialog>
        )}
        {name === 'dropdown-enter-exit' && (
          <DropdownMenu open={open} onOpenChange={setOpen}>
            <DropdownMenuTrigger asChild>
              <Button type="button" className="justify-self-start">
                {t('play')}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent style={effectStyle}>
              <DropdownMenuItem>{t('sampleTitle')}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        {!overlay && !progress && (
          <div
            key={run}
            className="[&_.animate-pulse]:[animation-duration:var(--preview-duration)] [&_.animate-pulse]:[animation-play-state:var(--preview-play)] [&_.animate-pulse]:[animation-timing-function:var(--preview-easing)] [&_.animate-spin]:[animation-duration:var(--preview-duration)] [&_.animate-spin]:[animation-play-state:var(--preview-play)] [&_.animate-spin]:[animation-timing-function:var(--preview-easing)]"
          >
            {name === 'loading-spin' && <LoadingState />}
            {name === 'skeleton-pulse' && (
              <Skeleton className="h-4 w-48 max-w-full" />
            )}
            {[
              'button-focus-hover',
              'tool-row-hover',
              'reduced-motion',
            ].includes(name) && (
              <Button
                className={name === 'tool-row-hover' ? 'tool-row' : undefined}
                variant={playing ? 'secondary' : 'default'}
                style={{
                  transitionDuration: effectStyle.animationDuration,
                  transitionTimingFunction: easing,
                }}
              >
                {t('sampleTitle')}
              </Button>
            )}
          </div>
        )}
        {progress && (
          <progress
            className="w-full"
            aria-label={t('taskProgress')}
            value={playing ? 75 : 25}
            max={100}
          />
        )}
      </div>
      {renderCode(preset.code)}
    </div>
  )
}
