import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'
import { OutputFeeds } from '../OutputFeeds'
import { useAppStore } from '../../../store/appStore'
import { DEFAULT_ALTERNATE_OUTPUT } from '../../../types/alternateOutput'
import type { Slide } from '../../../types'

vi.mock('../../../hooks/useAlternateOutput', () => ({
    useAlternateOutput: () => ({ config: useAppStore((state) => state.alternateOutput) }),
}))
const session = { sessionScheduleId: null, isConnected: false }
vi.mock('../../../hooks', () => ({ useLiveSession: () => session }))
vi.mock('../../../hooks/useLiveSession', () => ({ useLiveSession: () => session }))

const slide = (id: string) => ({ id, name: id, type: 'text', layout: 'full-text', contents: [id] }) as unknown as Slide
const scene = () => useAppStore.getState().stageScene

describe('the stage display scene', () => {
    beforeEach(() => {
        useAppStore.setState({
            activeSchedule: null,
            activeSlides: [slide('one'), slide('two'), slide('three')],
            liveOutputSlidesId: ['one', 'two', 'three'],
            liveSlideId: 'one',
            stagedSlideId: null,
            liveOutputBlanked: false,
            stageScene: null,
            alternateOutput: { ...DEFAULT_ALTERNATE_OUTPUT, enabled: true, layout: 'stage' },
        })
    })

    it('follows what is on air, what is next, the queued slide and Clear', () => {
        render(<OutputFeeds />)
        expect(scene()).toMatchObject({ current: { lines: ['one'] }, next: { lines: ['two'] }, nextIsQueued: false, cleared: false })
        act(() => useAppStore.setState({ stagedSlideId: 'three' }))
        expect(scene()).toMatchObject({ next: { lines: ['three'] }, nextIsQueued: true })
        act(() => useAppStore.setState({ liveOutputBlanked: true }))
        expect(scene()).toMatchObject({ current: { lines: ['one'] }, cleared: true })
        act(() => useAppStore.setState({ liveSlideId: 'three' }))
        expect(scene()).toMatchObject({ current: { lines: ['three'] }, next: null, nextIsQueued: false })
    })

    it('carries the message and the timer', () => {
        render(<OutputFeeds />)
        act(() => {
            useAppStore.getState().setStageMessage('Wrap up')
            useAppStore.getState().setSpeakerTimer({ durationMs: 60_000, endsAt: 5, remainingMs: 60_000 })
        })
        expect(scene()).toMatchObject({ message: 'Wrap up', timer: { endsAt: 5 } })
        act(() => useAppStore.getState().clearUserSession())
        expect(scene()).toMatchObject({ message: '', timer: null })
    })

    it('is not resent when only the look of a slide changes', () => {
        render(<OutputFeeds />)
        const before = scene()
        act(() => useAppStore.setState({ activeSlides: [{ ...slide('one'), background: '#123456' }, slide('two'), slide('three')] }))
        expect(scene()).toBe(before)
    })

    it('goes when the stage display is off', () => {
        render(<OutputFeeds />)
        act(() => useAppStore.getState().updateAlternateOutput({ enabled: false }))
        expect(scene()).toBeNull()
    })
})
