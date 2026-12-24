/**
 * What the stage display shows: the words on air, the words that come next,
 * and the time. Built on the desk and sent whole to wherever the stage display
 * is, so it carries plain text rather than slides: no backgrounds, no media.
 */
import type { PptxSlideData, Slide } from '../../types'
import { countdownDurationSeconds, formatCountdownTime } from '../../utils/countdown'
import { isCaptionedSlideType, slideCaptionHtml } from '../../utils/slideCaption'
import { slideBodyHtml } from '../../utils/slideHtml'
import { speakerTimerReading, type SpeakerTimer } from './speakerTimer'

/** A countdown's own clock, so the stage display counts with the projector. */
export interface StageCountdown {
    durationSeconds: number
    endsAt: number | null
    pausedRemainingMs: number | null
}

export interface StageSlide {
    /** Song and part, or the slide's title. Empty when it has neither. */
    label: string
    /** The words, one entry per line as written. */
    lines: string[]
    /** A verse's reference, or the second line of a lower third. */
    caption: string
    /** There are no words to read (a photo, say): `lines` holds the slide's name. */
    wordless: boolean
    /** Speaker notes from an imported PowerPoint, one entry per line. */
    notes: string[]
    countdown: StageCountdown | null
}

export interface StageScene {
    current: StageSlide | null
    next: StageSlide | null
    /** `next` was picked by the operator, rather than simply coming after. */
    nextIsQueued: boolean
    /** The congregation's screen is cleared; `current` keeps its place. */
    cleared: boolean
    /** The operator's stage message; empty when there is none. */
    message: string
    timer: SpeakerTimer | null
}

/** The text of some slide HTML, one entry per line, blank lines dropped. */
export function textLines(html: string | null | undefined): string[] {
    const marked = slideBodyHtml(html)
        .replace(/\s*\n\s*/g, ' ')
        .replace(/<br\s*\/?>|<\/(?:p|div|li|h[1-6])>/gi, '\n')
    const text = new DOMParser().parseFromString(`<body>${marked}</body>`, 'text/html').body.textContent ?? ''
    return text.split('\n').map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean)
}

/** Notes are plain text, so anything that looks like a tag is part of them. */
function speakerNotes(slide: Slide): string[] {
    const data = slide.data as Partial<PptxSlideData> | undefined
    if (data?.source !== 'pptx' || !data.notes) return []
    return data.notes.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
}

export function stageSlideFrom(slide: Slide): StageSlide {
    const isLowerThird = slide.layout === 'lower-third' || slide.layout === 'lower_third'
    const captionHtml = slideCaptionHtml(slide) || (isLowerThird ? slide.contents?.[1] : '')
    const lines = slide.type === 'media' ? [] : textLines(slide.contents?.[0])
    const isCountdown = slide.type === 'countdown'
    return {
        // A verse's caption already says where it is from.
        label: isCaptionedSlideType(slide.type)
            ? ''
            : [slide.title, slide.songId && slide.verseLabel].filter(Boolean).join(' · '),
        lines: lines.length > 0 || isCountdown ? lines : [slide.name || 'Slide without words'],
        caption: textLines(captionHtml).join(' '),
        wordless: lines.length === 0 && !isCountdown,
        notes: speakerNotes(slide),
        countdown: isCountdown
            ? {
                durationSeconds: countdownDurationSeconds(slide),
                endsAt: slide.slideStyle?.countdownEndsAt ?? null,
                pausedRemainingMs: slide.slideStyle?.countdownPausedRemainingMs ?? null,
            }
            : null,
    }
}

export function stageSceneFrom(desk: {
    live: Slide | null | undefined
    /** The operator's queued slide; it wins over the one that simply follows. */
    queued: Slide | null | undefined
    nextUp: Slide | null | undefined
    cleared: boolean
    message?: string
    timer?: SpeakerTimer | null
}): StageScene {
    const next = desk.queued ?? desk.nextUp
    return {
        current: desk.live ? stageSlideFrom(desk.live) : null,
        next: next ? stageSlideFrom(next) : null,
        nextIsQueued: !!desk.queued,
        cleared: desk.cleared,
        message: desk.message ?? '',
        timer: desk.timer ?? null,
    }
}

/** The time left on a countdown, as shown. Its full length before it starts. */
export function stageCountdownText(countdown: StageCountdown, nowMs: number): string {
    const remainingMs = countdown.pausedRemainingMs
        ?? (countdown.endsAt != null ? countdown.endsAt - nowMs : countdown.durationSeconds * 1000)
    return formatCountdownTime(Math.max(0, Math.ceil(remainingMs / 1000)))
}

/** The time of day, the way this computer writes it. */
export function stageClockText(nowMs: number): string {
    return new Date(nowMs).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

/** Changes whenever the passing of time changes the picture, and only then. */
export function stageTick(scene: StageScene, nowMs: number): string {
    const countdown = scene.current?.countdown
    return [
        stageClockText(nowMs),
        countdown ? stageCountdownText(countdown, nowMs) : '',
        scene.timer ? speakerTimerReading(scene.timer, nowMs).text : '',
    ].join('|')
}
