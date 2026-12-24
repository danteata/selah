import { describe, expect, it } from 'vitest'
import { DEFAULT_ALTERNATE_OUTPUT } from '../../../types/alternateOutput'
import { checkAlternateOutput, checkMainOutput, checkNdi } from '../outputs'

const laptop = { id: 'a', name: 'Laptop' }
const projector = { id: 'b', name: 'Projector' }

describe('the main output', () => {
    const base = { desktop: true, presenting: false, cleared: false, displays: [laptop, projector], displayId: 'b' }

    it.each([
        ['its display is connected', {}, 'ok', 'Projector is connected'],
        ['it is open', { presenting: true }, 'ok', 'Open on Projector'],
        ['it is open but cleared', { presenting: true, cleared: true }, 'attention', 'cleared'],
        ['its display is unplugged', { displays: [laptop] }, 'problem', "isn't connected"],
        ['there is one display and none chosen', { displays: [laptop], displayId: null }, 'attention', 'Only one display'],
        ['no display was chosen', { displayId: null }, 'attention', 'No display chosen'],
        ['it is closed in a browser', { desktop: false, displays: [], displayId: null }, 'off', 'Not open yet'],
    ])('when %s', (_when, over, status, words) => {
        const result = checkMainOutput({ ...base, ...over })
        expect(result.status).toBe(status)
        expect(result.detail).toContain(words)
    })
})

describe('the alternate output', () => {
    const config = { ...DEFAULT_ALTERNATE_OUTPUT, enabled: true, layout: 'stage' as const, destination: { kind: 'monitor' as const, monitorId: 'b' } }
    const base = { config, error: null, framesSent: 0, hasSlide: false, displays: [laptop, projector], mainDisplayId: 'c' }

    it('is open on its own display', () => {
        expect(checkAlternateOutput(base)).toEqual({ status: 'ok', detail: 'Open on Projector.' })
    })

    it('says what is wrong with it', () => {
        expect(checkAlternateOutput({ ...base, error: 'No permission' })).toEqual({ status: 'problem', detail: 'No permission' })
        expect(checkAlternateOutput({ ...base, displays: [laptop] })?.detail).toContain("isn't connected")
        expect(checkAlternateOutput({ ...base, mainDisplayId: 'b' })?.status).toBe('problem')
        expect(checkAlternateOutput({ ...base, config: { ...config, destination: { kind: 'ndi' } } })?.detail).toContain('no picture')
        expect(checkAlternateOutput({ ...base, config: { ...config, layout: 'follow', contentSource: 'independent' } })?.detail).toContain('nothing to show')
    })

    it('is only mentioned while off if it was set up', () => {
        expect(checkAlternateOutput({ ...base, config: { ...config, enabled: false } })?.status).toBe('off')
        expect(checkAlternateOutput({ ...base, config: DEFAULT_ALTERNATE_OUTPUT })).toBeNull()
    })
})

it('NDI that is on but sending nothing is a problem', () => {
    expect(checkNdi(0).status).toBe('problem')
    expect(checkNdi(12).status).toBe('ok')
})
