import { useEffect, useState, type FormEvent } from 'react'
import { MessageSquare, Pause, Play, RotateCcw, Timer, X } from 'lucide-react'
import {
    extendSpeakerTimer,
    MINUTE_MS,
    pauseSpeakerTimer,
    resetSpeakerTimer,
    resumeSpeakerTimer,
    speakerTimerReading,
    startSpeakerTimer,
    type SpeakerTimer,
} from '../../lib/stage/speakerTimer'
import { useAppStore } from '../../store/appStore'

const MAX_MINUTES = 240
const button = 'flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:bg-[var(--border-default)] disabled:opacity-50 flex-shrink-0'
const field = 'rounded-lg border border-[var(--border-default)] bg-[var(--bg-tertiary)] px-2 py-1.5 text-xs text-[var(--text-primary)]'

/**
 * The private side of the stage display: a message for the people on the
 * platform and the speaker's time. Only there while a stage display is on.
 */
export function StageControls() {
    const isOn = useAppStore((state) => state.alternateOutput.enabled && state.alternateOutput.layout === 'stage')
    if (!isOn) return null
    return (
        <section aria-label="Stage display" className="flex-shrink-0 space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-tertiary)]/45 p-2.5">
            <StageMessageControl />
            <SpeakerTimerControl />
        </section>
    )
}

function StageMessageControl() {
    const message = useAppStore((state) => state.stageMessage)
    const setMessage = useAppStore((state) => state.setStageMessage)
    const [draft, setDraft] = useState('')

    const send = (e: FormEvent) => {
        e.preventDefault()
        if (!draft.trim()) return
        setMessage(draft.trim())
        setDraft('')
    }

    return (
        <div className="space-y-1.5">
            <form onSubmit={send} className="flex items-center gap-2">
                <MessageSquare className="h-3.5 w-3.5 flex-shrink-0 text-[var(--text-muted)]" />
                <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    maxLength={120}
                    aria-label="Stage message"
                    placeholder="Message to the platform"
                    className={`${field} min-w-0 flex-1`}
                />
                <button type="submit" disabled={!draft.trim()} className={button}>{message ? 'Replace' : 'Show'}</button>
            </form>
            {message && (
                <div className="flex items-center gap-2 rounded-lg bg-yellow-400 px-2 py-1 text-xs font-semibold text-black">
                    <span className="min-w-0 flex-1 truncate" title={message}>{message}</span>
                    <button type="button" onClick={() => setMessage('')} aria-label="Clear stage message" className="rounded p-0.5 hover:bg-black/10">
                        <X className="h-3.5 w-3.5" />
                    </button>
                </div>
            )}
        </div>
    )
}

function SpeakerTimerControl() {
    const timer = useAppStore((state) => state.speakerTimer)
    const setTimer = useAppStore((state) => state.setSpeakerTimer)
    const [minutes, setMinutes] = useState('30')
    const wanted = Number(minutes)
    const isValid = Number.isInteger(wanted) && wanted >= 1 && wanted <= MAX_MINUTES

    const start = (e: FormEvent) => {
        e.preventDefault()
        if (isValid) setTimer(startSpeakerTimer(wanted, Date.now()))
    }

    if (!timer) {
        return (
            <form onSubmit={start} className="flex items-center gap-2">
                <Timer className="h-3.5 w-3.5 flex-shrink-0 text-[var(--text-muted)]" />
                <input
                    type="number"
                    min={1}
                    max={MAX_MINUTES}
                    value={minutes}
                    onChange={(e) => setMinutes(e.target.value)}
                    aria-label="Speaker timer minutes"
                    className={`${field} w-16`}
                />
                <span className="flex-1 text-xs text-[var(--text-muted)]">minutes for the speaker</span>
                <button type="submit" disabled={!isValid} className={button}><Play className="h-3 w-3" />Start</button>
            </form>
        )
    }

    const running = timer.endsAt !== null
    return (
        <div className="flex flex-wrap items-center gap-2">
            <Timer className="h-3.5 w-3.5 flex-shrink-0 text-[var(--text-muted)]" />
            {/* Keyed so that resuming reads the time afresh, not as of the pause. */}
            <SpeakerTime key={timer.endsAt ?? 'held'} timer={timer} />
            <button
                type="button"
                onClick={() => setTimer(running ? pauseSpeakerTimer(timer, Date.now()) : resumeSpeakerTimer(timer, Date.now()))}
                className={button}
            >
                {running ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                {running ? 'Pause' : timer.remainingMs === timer.durationMs ? 'Start' : 'Resume'}
            </button>
            <button type="button" onClick={() => setTimer(extendSpeakerTimer(timer, MINUTE_MS))} className={button}>+1 min</button>
            <button type="button" onClick={() => setTimer(resetSpeakerTimer(timer))} className={button}><RotateCcw className="h-3 w-3" />Reset</button>
            <button type="button" onClick={() => setTimer(null)} aria-label="Remove speaker timer" title="Remove" className={button}><X className="h-3 w-3" /></button>
        </div>
    )
}

/** Ticks on its own, so the buttons beside it don't re-render with it. */
function SpeakerTime({ timer }: { timer: SpeakerTimer }) {
    const [now, setNow] = useState(() => Date.now())
    useEffect(() => {
        if (timer.endsAt === null) return
        const interval = setInterval(() => setNow(Date.now()), 200)
        return () => clearInterval(interval)
    }, [timer])
    const { text, over } = speakerTimerReading(timer, now)
    return (
        <span role="timer" className={`min-w-[4.5rem] flex-1 font-mono text-lg font-bold tabular-nums ${over ? 'text-red-500' : timer.endsAt === null ? 'text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
            {text}
        </span>
    )
}
