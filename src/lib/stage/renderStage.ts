/**
 * Draws the stage display. One renderer for both places it goes: its window on
 * a monitor (StageView) and the NDI feed (canvasFeed), so they can't drift.
 *
 * It is read from metres away by someone who is speaking or singing: plain
 * words on black, as large as they fit, with the next slide smaller below. A
 * slide with speaker notes shows those below instead.
 */
import { drawRunLines, wrapRuns, type Canvas2DLike } from '../graphics/renderRuns'
import type { TextRun } from '../graphics/textRuns'
import { DEFAULT_SLIDE_FONT } from '../fonts'
import { speakerTimerReading } from './speakerTimer'
import { stageClockText, stageCountdownText, type StageScene, type StageSlide } from './stageScene'

export interface StageRenderOptions {
    width: number
    height: number
    nowMs: number
    /** The time of day, when the caller has to fix how it is written (tests). */
    clockText?: string
}

const WHITE = '#ffffff'
const GREY = '#9ca3af'
const TEAL = '#5eead4'
const AMBER = '#f59e0b'
const RED = '#ff5252'
const YELLOW = '#facc15'
const LINE_HEIGHT = 1.2

type Lines = ReturnType<typeof wrapRuns>

const run = (text: string): TextRun[] => [{ text, bold: false, italic: false, color: null }]

/** Wrap each written line on its own, so a song keeps the lines it is sung in. */
function wrapAll(ctx: Canvas2DLike, lines: string[], fontPx: number, weight: string, maxWidth: number): Lines {
    return lines.flatMap((line) => wrapRuns(ctx, run(line), { fontPx, fontFamily: DEFAULT_SLIDE_FONT, weight, maxWidth }))
}

/** Whether one word alone is wider than the box; wrapping handles the rest. */
const overflows = (line: Lines[number], width: number) =>
    line.width > width && !line.runs.map((r) => r.text).join('').trim().includes(' ')

/** The largest size the lines fit at; at the smallest, what doesn't fit is cut with "…". */
export function fitStageLines(ctx: Canvas2DLike, lines: string[], box: {
    width: number
    height: number
    maxPx: number
    minPx: number
    weight: string
}): { lines: Lines; fontPx: number } {
    let fontPx = box.maxPx
    for (;;) {
        const wrapped = wrapAll(ctx, lines, fontPx, box.weight, box.width)
        const fits = wrapped.length * fontPx * LINE_HEIGHT <= box.height && !wrapped.some((line) => overflows(line, box.width))
        if (fits) return { lines: wrapped, fontPx }
        if (fontPx <= box.minPx) {
            const room = Math.max(1, Math.floor(box.height / (fontPx * LINE_HEIGHT)))
            if (wrapped.length <= room) return { lines: wrapped, fontPx }
            const kept = wrapped.slice(0, room)
            const words = kept[room - 1].runs.map((r) => r.text).join('').trim().split(' ')
            let last = wrapAll(ctx, [`${words.join(' ')}…`], fontPx, box.weight, Infinity)[0]
            while (last.width > box.width && words.length > 1) {
                words.pop()
                last = wrapAll(ctx, [`${words.join(' ')}…`], fontPx, box.weight, Infinity)[0]
            }
            kept[room - 1] = last
            return { lines: kept, fontPx }
        }
        fontPx = Math.max(box.minPx, fontPx * 0.94)
    }
}

export function renderStage(ctx: Canvas2DLike, scene: StageScene, options: StageRenderOptions): void {
    const { width, height, nowMs } = options
    const margin = width * 0.04
    const inner = width - margin * 2

    const draw = (lines: Lines, fontPx: number, x: number, firstY: number, color: string, weight: string, align: CanvasTextAlign = 'left') =>
        drawRunLines(ctx, lines, {
            fontPx, fontFamily: DEFAULT_SLIDE_FONT, weight, align, x,
            firstBaselineY: firstY, lineHeight: fontPx * LINE_HEIGHT, color, outlined: false,
        })
    /** One line, cut to `maxWidth`. Returns how wide it came out. */
    const drawLine = (text: string, fontPx: number, x: number, y: number, maxWidth: number, color: string, weight: string, align: CanvasTextAlign = 'left') => {
        if (!text || maxWidth <= 0) return 0
        const { lines } = fitStageLines(ctx, [text], { width: maxWidth, height: fontPx * LINE_HEIGHT, maxPx: fontPx, minPx: fontPx, weight })
        draw(lines, fontPx, x, y, color, weight, align)
        return lines[0]?.width ?? 0
    }

    ctx.save()
    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, width, height)

    // Top: what this is, the speaker's time when there is one, and the time of day.
    const topY = height * 0.065
    let clockWidth = 0
    if (scene.timer) {
        const { text, over } = speakerTimerReading(scene.timer, nowMs)
        const color = over ? RED : scene.timer.endsAt === null ? GREY : WHITE
        clockWidth = drawLine(text, height * 0.1, width - margin, topY, inner, color, '700', 'right') + height * 0.05
    }
    clockWidth += drawLine(
        options.clockText ?? stageClockText(nowMs), height * (scene.timer ? 0.05 : 0.075),
        width - margin - clockWidth, topY, inner, scene.timer ? GREY : WHITE, '700', 'right',
    )
    let labelX = margin
    if (scene.cleared) {
        const px = height * 0.042
        const padding = px * 0.6
        const [line] = wrapAll(ctx, ['CLEARED'], px, '700', Infinity)
        ctx.fillStyle = AMBER
        ctx.fillRect(margin, topY - px, line.width + padding * 2, px * 2)
        draw([line], px, margin + padding, topY, '#000000', '700')
        labelX += line.width + padding * 3
    }
    drawLine(scene.current?.label ?? '', height * 0.04, labelX, topY, width - margin * 2 - clockWidth - labelX, GREY, '600')

    // The operator's message, across the whole screen so it can't be missed.
    let top = height * 0.14
    if (scene.message) {
        const band = { top: height * 0.135, height: height * 0.14 }
        ctx.fillStyle = YELLOW
        ctx.fillRect(0, band.top, width, band.height)
        const { lines, fontPx } = fitStageLines(ctx, [scene.message], {
            width: inner, height: band.height * 0.9, maxPx: height * 0.08, minPx: height * 0.035, weight: '700',
        })
        const firstY = band.top + (band.height - lines.length * fontPx * LINE_HEIGHT) / 2 + (fontPx * LINE_HEIGHT) / 2
        draw(lines, fontPx, margin, firstY, '#000000', '700')
        top = height * 0.295
    }

    const notes = scene.current?.notes ?? []
    // Notes are read, not glanced at, so they get more of the screen.
    const split = height * (notes.length > 0 ? 0.48 : 0.7)
    drawCurrent(scene.current, split - height * 0.03)

    ctx.fillStyle = '#374151'
    ctx.fillRect(margin, split, inner, Math.max(1, height * 0.002))
    const nextY = split + height * 0.045
    const headingPx = height * 0.032
    const belowTop = split + height * 0.08
    const belowHeight = height * 0.97 - belowTop
    if (notes.length > 0) {
        drawLine('NOTES', headingPx, margin, nextY, inner, TEAL, '700')
        const fitted = fitStageLines(ctx, notes, { width: inner, height: belowHeight, maxPx: height * 0.055, minPx: height * 0.034, weight: '600' })
        draw(fitted.lines, fitted.fontPx, margin, belowTop + (fitted.fontPx * LINE_HEIGHT) / 2, '#e5e7eb', '600')
        ctx.restore()
        return
    }

    // Below: what comes next.
    const heading = scene.nextIsQueued ? 'QUEUED' : 'NEXT'
    const headingWidth = drawLine(heading, headingPx, margin, nextY, inner, TEAL, '700')
    const next = scene.next
    const nextLabelX = margin + headingWidth + headingPx
    drawLine(next ? next.label || next.caption : '', headingPx, nextLabelX, nextY, width - margin - nextLabelX, GREY, '600')
    const nextLines = next?.countdown
        ? [...next.lines, stageCountdownText(next.countdown, nowMs)]
        : next?.lines ?? ['Nothing after this']
    const fitted = fitStageLines(ctx, nextLines, { width: inner, height: belowHeight, maxPx: height * 0.062, minPx: height * 0.042, weight: '600' })
    draw(fitted.lines, fitted.fontPx, margin, belowTop + (fitted.fontPx * LINE_HEIGHT) / 2, next && !next.wordless ? '#d1d5db' : GREY, '600')
    ctx.restore()

    function drawCurrent(current: StageSlide | null, bottom: number) {
        const color = !current || current.wordless || scene.cleared ? GREY : WHITE
        if (current?.countdown) {
            drawLine(current.lines.join(' '), height * 0.07, margin, top + height * 0.05, inner, color, '600')
            const timeTop = top + height * 0.1
            const px = Math.min(height * 0.34, (bottom - timeTop) * 0.9)
            drawLine(stageCountdownText(current.countdown, nowMs), px, margin, (timeTop + bottom) / 2, inner, color, '700')
            return
        }
        const captionPx = height * 0.05
        const captionRoom = current?.caption ? captionPx * 1.6 : 0
        const { lines, fontPx } = fitStageLines(ctx, current?.lines ?? ['Nothing on air'], {
            width: inner,
            height: bottom - top - captionRoom,
            maxPx: height * 0.13,
            minPx: height * 0.04,
            weight: '600',
        })
        const block = lines.length * fontPx * LINE_HEIGHT
        const start = top + (bottom - top - captionRoom - block) / 2
        draw(lines, fontPx, margin, start + (fontPx * LINE_HEIGHT) / 2, color, '600')
        if (current?.caption) {
            drawLine(current.caption, captionPx, margin, start + block + captionPx, inner, scene.cleared ? GREY : TEAL, '600')
        }
    }
}
