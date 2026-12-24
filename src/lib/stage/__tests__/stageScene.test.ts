import { describe, expect, it } from 'vitest'
import { stageCountdownText, stageSceneFrom, stageSlideFrom, stageTick, textLines } from '../stageScene'
import { startSpeakerTimer } from '../speakerTimer'
import type { Slide } from '../../../types'

const slide = (over: Partial<Slide> = {}) =>
    ({ id: 's', name: 'Slide', type: 'text', layout: 'full-text', contents: ['x'], ...over }) as unknown as Slide

describe('textLines', () => {
    it('keeps the lines as written, from plain text or HTML', () => {
        expect(textLines('Amazing grace\nhow sweet the sound')).toEqual(['Amazing grace', 'how sweet the sound'])
        expect(textLines('<p>Amazing <strong>grace</strong></p><p>how sweet<br>the sound</p>')).toEqual(['Amazing grace', 'how sweet', 'the sound'])
        expect(textLines('<p>Peace &amp; joy</p><p></p>')).toEqual(['Peace & joy'])
        expect(textLines('Fish & <chips')).toEqual(['Fish & <chips'])
        expect(textLines(undefined)).toEqual([])
    })
})

describe('stageSlideFrom', () => {
    it('names the song and its part', () => {
        expect(stageSlideFrom(slide({ type: 'song', songId: 'g', title: 'Amazing Grace', verseLabel: 'Verse 2' })).label).toBe('Amazing Grace · Verse 2')
    })

    it("carries a verse's reference, and doesn't name it twice", () => {
        const verse = stageSlideFrom(slide({ type: 'bible', title: 'John 3:16', contents: ['For God so loved', 'John 3:16 · KJV'] }))
        expect(verse).toMatchObject({ label: '', lines: ['For God so loved'], caption: 'John 3:16 · KJV' })
    })

    it('shows both lines of a lower third', () => {
        expect(stageSlideFrom(slide({ layout: 'lower-third', contents: ['Ama Mensah', 'Pastor'] }))).toMatchObject({ lines: ['Ama Mensah'], caption: 'Pastor' })
    })

    it('names a slide that has no words', () => {
        expect(stageSlideFrom(slide({ type: 'media', name: 'Harvest.jpg', contents: [''] }))).toMatchObject({ lines: ['Harvest.jpg'], wordless: true })
        expect(stageSlideFrom(slide({ name: 'Deck 3', contents: ['<p></p>'] }))).toMatchObject({ lines: ['Deck 3'], wordless: true })
    })

    it('carries the speaker notes of an imported PowerPoint slide, as written', () => {
        const pptx = (notes?: string) => stageSlideFrom(slide({ data: { source: 'pptx', deckName: 'd', slideNumber: 1, notes } })).notes
        expect(pptx('Greet everyone\n\nAges <12 to the hall')).toEqual(['Greet everyone', 'Ages <12 to the hall'])
        expect(pptx()).toEqual([])
        expect(stageSlideFrom(slide()).notes).toEqual([])
    })

    it("never carries the slide's background, which can be megabytes", () => {
        expect(JSON.stringify(stageSlideFrom(slide({ background: 'data:image/png;base64,AAAA' })))).not.toContain('AAAA')
    })
})

describe('stageSceneFrom', () => {
    const live = slide({ contents: ['now'] })
    const nextUp = slide({ contents: ['after'] })

    it('puts a queued slide ahead of the one that follows', () => {
        expect(stageSceneFrom({ live, queued: null, nextUp, cleared: false })).toMatchObject({ next: { lines: ['after'] }, nextIsQueued: false })
        expect(stageSceneFrom({ live, queued: slide({ contents: ['picked'] }), nextUp, cleared: false }))
            .toMatchObject({ next: { lines: ['picked'] }, nextIsQueued: true })
    })

    it('keeps its place while cleared', () => {
        expect(stageSceneFrom({ live, queued: null, nextUp, cleared: true })).toMatchObject({ current: { lines: ['now'] }, cleared: true })
    })

    it('copes with an empty service order', () => {
        expect(stageSceneFrom({ live: undefined, queued: undefined, nextUp: undefined, cleared: false }))
            .toEqual({ current: null, next: null, nextIsQueued: false, cleared: false, message: '', timer: null })
    })
})

describe('the speaker timer', () => {
    it('asks for a new picture each second it runs', () => {
        const scene = stageSceneFrom({ live: null, queued: null, nextUp: null, cleared: false, timer: startSpeakerTimer(5, 60_000) })
        expect(stageTick(scene, 61_000)).not.toBe(stageTick(scene, 62_000))
    })
})

describe('countdowns', () => {
    const countdown = (slideStyle: Slide['slideStyle']) =>
        stageSlideFrom(slide({ type: 'countdown', contents: ['Soon', '00:05:00'], slideStyle })).countdown!

    it("follows the slide's own clock", () => {
        expect(stageCountdownText(countdown({ countdownEndsAt: 100_000 }), 40_000)).toBe('01:00')
        expect(stageCountdownText(countdown({ countdownEndsAt: 100_000 }), 200_000)).toBe('00:00')
        expect(stageCountdownText(countdown({ countdownPausedRemainingMs: 30_000 }), 999_999)).toBe('00:30')
        expect(stageCountdownText(countdown({}), 0)).toBe('05:00')
    })

    it('asks for a new picture only when the time shown changes', () => {
        const still = stageSceneFrom({ live: slide(), queued: null, nextUp: null, cleared: false })
        expect(stageTick(still, 60_000)).toBe(stageTick(still, 61_000))
        expect(stageTick(still, 60_000)).not.toBe(stageTick(still, 120_000))
        const counting = stageSceneFrom({ live: slide({ type: 'countdown', contents: ['Soon', '00:05:00'], slideStyle: { countdownEndsAt: 100_000 } }), queued: null, nextUp: null, cleared: false })
        expect(stageTick(counting, 60_000)).not.toBe(stageTick(counting, 61_000))
    })
})
