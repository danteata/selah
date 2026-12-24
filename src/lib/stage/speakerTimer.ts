/**
 * The speaker timer (GLOSSARY.md): one clock for whoever is speaking, shown on
 * the stage display and never to the congregation. It holds when it ends, not
 * a number that ticks, so the desk and the stage display work out the same
 * time on their own. After zero it keeps going and counts how far over it is.
 */
import { formatCountdownTime } from '../../utils/countdown'

export interface SpeakerTimer {
    durationMs: number
    /** When it reaches zero, while it runs; null while it doesn't. */
    endsAt: number | null
    /** What is left while it isn't running. Below zero when it is over. */
    remainingMs: number
}

export const MINUTE_MS = 60_000

export function startSpeakerTimer(minutes: number, nowMs: number): SpeakerTimer {
    const durationMs = minutes * MINUTE_MS
    return { durationMs, endsAt: nowMs + durationMs, remainingMs: durationMs }
}

export function speakerTimeLeftMs(timer: SpeakerTimer, nowMs: number): number {
    return timer.endsAt === null ? timer.remainingMs : timer.endsAt - nowMs
}

export function pauseSpeakerTimer(timer: SpeakerTimer, nowMs: number): SpeakerTimer {
    return { ...timer, endsAt: null, remainingMs: speakerTimeLeftMs(timer, nowMs) }
}

export function resumeSpeakerTimer(timer: SpeakerTimer, nowMs: number): SpeakerTimer {
    return timer.endsAt === null ? { ...timer, endsAt: nowMs + timer.remainingMs } : timer
}

/** More time for this speaker. Reset still goes back to the time first given. */
export function extendSpeakerTimer(timer: SpeakerTimer, ms: number): SpeakerTimer {
    return timer.endsAt === null
        ? { ...timer, remainingMs: timer.remainingMs + ms }
        : { ...timer, endsAt: timer.endsAt + ms }
}

/** Back to the full time, waiting to be started. */
export function resetSpeakerTimer(timer: SpeakerTimer): SpeakerTimer {
    return { ...timer, endsAt: null, remainingMs: timer.durationMs }
}

/** The time as shown: what is left, or "+" and how far over. */
export function speakerTimerReading(timer: SpeakerTimer, nowMs: number): { text: string; over: boolean } {
    const leftMs = speakerTimeLeftMs(timer, nowMs)
    if (leftMs > 0) return { text: formatCountdownTime(Math.ceil(leftMs / 1000)), over: false }
    const overSeconds = Math.floor(-leftMs / 1000)
    return { text: `${overSeconds > 0 ? '+' : ''}${formatCountdownTime(overSeconds)}`, over: true }
}
