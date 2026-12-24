import { describe, expect, it } from 'vitest'
import { fitStageLines, renderStage } from '../renderStage'
import { startSpeakerTimer } from '../speakerTimer'
import { stageSceneFrom, type StageScene } from '../stageScene'
import type { Canvas2DLike } from '../../graphics/renderRuns'
import type { Slide } from '../../../types'

const slide = (lines: string, over: Partial<Slide> = {}) =>
    ({ id: 's', name: 'Slide', type: 'text', layout: 'full-text', contents: [lines], ...over }) as unknown as Slide

interface Drawn { text: string; x: number; y: number; px: number; color: string }

/** Records text; every character is half as wide as it is tall. */
function recorder() {
    const drawn: Drawn[] = []
    const px = (): number => Number(/(\d+)px/.exec(ctx.font)?.[1] ?? 0)
    const ctx: Canvas2DLike = {
        canvas: { width: 1920, height: 1080 },
        save() {}, restore() {}, clearRect() {}, fillRect() {}, strokeText() {},
        fillText(text: string, x: number, y: number) { drawn.push({ text, x, y, px: px(), color: String(ctx.fillStyle) }) },
        measureText: (text: string) => ({ width: text.length * px() * 0.5 }),
        createLinearGradient: () => ({ addColorStop() {} }),
        fillStyle: '', strokeStyle: '', lineWidth: 0, font: '',
        textAlign: 'left', textBaseline: 'middle',
    }
    return { ctx, drawn }
}

function draw(scene: Partial<Parameters<typeof stageSceneFrom>[0]>) {
    const { ctx, drawn } = recorder()
    const full: StageScene = stageSceneFrom({ live: null, queued: null, nextUp: null, cleared: false, ...scene })
    renderStage(ctx, full, { width: 1920, height: 1080, nowMs: 0, clockText: '10:42' })
    const find = (text: string) => drawn.find((d) => d.text.includes(text))
    return { drawn, find }
}

describe('renderStage', () => {
    it('draws the words on air larger than the next ones, and the time', () => {
        const { find } = draw({ live: slide('Amazing grace'), nextUp: slide('How sweet the sound') })
        expect(find('Amazing')!.px).toBeGreaterThan(find('How sweet')!.px * 1.5)
        expect(find('Amazing')!.y).toBeLessThan(find('How sweet')!.y)
        expect(find('10:42')).toBeDefined()
        expect(find('NEXT')).toBeDefined()
        expect(find('CLEARED')).toBeUndefined()
    })

    it('says when the next slide was picked', () => {
        expect(draw({ queued: slide('Psalm') }).find('QUEUED')).toBeDefined()
    })

    it('keeps the words while cleared, marked and dimmed', () => {
        const { find } = draw({ live: slide('Amazing grace'), cleared: true })
        expect(find('CLEARED')).toBeDefined()
        expect(find('Amazing')!.color).not.toBe('#ffffff')
        expect(find('Amazing')!.y).toBe(draw({ live: slide('Amazing grace') }).find('Amazing')!.y)
    })

    it('says so when there is nothing on air or nothing after', () => {
        const { find } = draw({})
        expect(find('Nothing on air')).toBeDefined()
        expect(find('Nothing after this')).toBeDefined()
    })

    const withNotes = slide('Welcome', { data: { source: 'pptx', deckName: 'd', slideNumber: 1, notes: 'Greet everyone' } })

    it('shows speaker notes in place of the next slide', () => {
        const { find } = draw({ live: withNotes, nextUp: slide('Psalm') })
        expect(find('NOTES')).toBeDefined()
        expect(find('Greet everyone')!.y).toBeGreaterThan(find('Welcome')!.y)
        expect(find('Psalm')).toBeUndefined()
        expect(find('NEXT')).toBeUndefined()
    })

    it('puts a message above the words, which make room for it', () => {
        const { find } = draw({ live: slide('Amazing grace'), message: 'Please wrap up' })
        const message = find('Please wrap up')!
        const words = find('Amazing')!
        expect(message.y + message.px / 2).toBeLessThan(words.y - words.px / 2)
    })

    it("draws the speaker's time larger than the clock, and red once it is over", () => {
        const timer = startSpeakerTimer(1, -30_000)
        const running = draw({ timer })
        expect(running.find('00:30')!.px).toBeGreaterThan(running.find('10:42')!.px)
        expect(running.find('00:30')!.color).toBe('#ffffff')
        expect(running.find('10:42')!.x + 5 * running.find('10:42')!.px * 0.5).toBeLessThan(running.find('00:30')!.x)
        expect(draw({ timer: startSpeakerTimer(1, -90_000) }).find('+00:30')!.color).toBe('#ff5252')
    })

    it('fits with everything on screen at once', () => {
        const long = Array.from({ length: 200 }, (_, i) => `word${i}`).join(' ')
        const { drawn } = draw({
            live: slide(long, { title: long, data: { source: 'pptx', deckName: 'd', slideNumber: 1, notes: long } }),
            cleared: true, message: long.slice(0, 120), timer: startSpeakerTimer(90, 0),
        })
        for (const d of drawn) {
            expect(d.x).toBeGreaterThanOrEqual(0)
            expect(d.x + d.text.trimEnd().length * d.px * 0.5).toBeLessThanOrEqual(1920)
            expect(d.y + d.px / 2).toBeLessThanOrEqual(1080)
        }
        const rows = [...new Map(drawn.map((d) => [d.y, d])).values()].filter((d) => d.y > 1080 * 0.13).sort((a, b) => a.y - b.y)
        for (let i = 1; i < rows.length; i++) {
            expect(rows[i].y - rows[i].px * 0.45).toBeGreaterThanOrEqual(rows[i - 1].y + rows[i - 1].px * 0.45)
        }
    })

    it('keeps everything inside the frame, however long the reading', () => {
        const long = Array.from({ length: 400 }, (_, i) => `word${i}`).join(' ')
        const { drawn } = draw({ live: slide(long, { type: 'bible', contents: [long, 'Psalm 119 · KJV'] }), nextUp: slide(long) })
        for (const d of drawn) {
            expect(d.x + d.text.trimEnd().length * d.px * 0.5).toBeLessThanOrEqual(1920)
            expect(d.y + d.px / 2).toBeLessThanOrEqual(1080)
        }
        const nextTop = 1080 * 0.7
        const current = drawn.filter((d) => d.y < nextTop)
        expect(Math.max(...current.map((d) => d.y + d.px / 2))).toBeLessThan(nextTop)
        expect(drawn.some((d) => d.text.endsWith('…'))).toBe(true)
    })
})

describe('fitStageLines', () => {
    const box = { width: 1000, height: 400, maxPx: 100, minPx: 20, weight: '600' }

    it('shrinks a word that is too wide for the box', () => {
        const { fontPx } = fitStageLines(recorder().ctx, ['x'.repeat(40)], box)
        expect(40 * fontPx * 0.5).toBeLessThanOrEqual(1010)
    })

    it('leaves short text at its largest', () => {
        expect(fitStageLines(recorder().ctx, ['Hi'], box)).toMatchObject({ fontPx: 100 })
    })
})
