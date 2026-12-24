import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useAlternateOutput } from '../useAlternateOutput'
import { useAppStore } from '../../store/appStore'
import { CanvasFeed, type FeedScene } from '../../services/ndi-output/canvasFeed'
import { DEFAULT_ALTERNATE_OUTPUT, type AlternateOutputConfig } from '../../types/alternateOutput'
import { stageSceneFrom } from '../../lib/stage/stageScene'
import type { Slide } from '../../types'

const { emit, open, close, ndiOpen, ndiClose, ready } = vi.hoisted(() => ({
    emit: vi.fn(), open: vi.fn(), close: vi.fn(), ndiOpen: vi.fn(), ndiClose: vi.fn(),
    ready: { announce: () => {} },
}))
vi.mock('../../services/native-multi-monitor', () => ({
    nativeMultiMonitorService: {
        emitToAlternateWindow: emit,
        openAlternateWindow: open,
        closeAlternateWindow: close,
        onLiveWindowEvent: async (_event: string, callback: () => void) => {
            ready.announce = callback
            return () => {}
        },
    },
}))
vi.mock('../../services/ndi-output/pushChannel', async (original) => ({
    ...(await original<object>()),
    ndiPushChannelService: { open: ndiOpen, close: ndiClose, stats: async () => ({ sent: 0 }), sendFrame: async () => {} },
}))
vi.mock('../useNativeMultiMonitor', () => ({ useNativeMultiMonitor: () => ({ isDesktop: false }) }))
vi.mock('../useTemplates', () => ({ useTemplates: () => ({ templates: [] }), useFileUrl: () => null }))
vi.mock('../useSlideBackgroundUrl', () => ({ useSlideBackgroundUrl: () => null }))
vi.mock('../useOutputLogoUrl', () => ({ useOutputLogoUrl: (logo: unknown) => (logo ? 'blob:logo' : null) }))
vi.mock('../../lib/fonts', async (original) => ({ ...(await original<object>()), loadSlideFont: () => Promise.resolve() }))

const slide = (id: string) => ({ id, type: 'text', layout: 'full-text', contents: ['x'] }) as unknown as Slide

function setUp(output: Partial<AlternateOutputConfig>, cleared: boolean) {
    useAppStore.setState((state) => ({
        settings: { ...state.settings, outputLogo: { name: 'logo.png', localMediaId: 'l' } },
        activeSlides: [slide('live')],
        liveSlideId: 'live',
        alternateSlide: slide('own'),
        liveOutputBlanked: cleared,
        alternateOutput: { ...DEFAULT_ALTERNATE_OUTPUT, contentSource: 'follow', ...output },
    }))
}

describe('useAlternateOutput', () => {
    let scenes: FeedScene[]
    const lastScene = () => scenes[scenes.length - 1]

    beforeEach(() => {
        vi.useFakeTimers()
        for (const mock of [emit, open, close, ndiOpen, ndiClose]) mock.mockReset().mockResolvedValue(undefined)
        useAppStore.setState({ stageScene: null })
        scenes = []
        vi.spyOn(CanvasFeed.prototype, 'setScene').mockImplementation((scene) => { scenes.push(scene) })
        vi.spyOn(CanvasFeed.prototype, 'start').mockImplementation(() => {})
    })
    afterEach(() => {
        vi.useRealTimers()
        vi.restoreAllMocks()
    })

    describe('on a monitor', () => {
        const monitor = { enabled: true, destination: { kind: 'monitor', monitorId: 'm' } } as const
        const sentContent = () => emit.mock.calls.filter(([event]) => event !== 'settings-update').pop()

        it('rests on the logo with the main output, and brings the slide back', async () => {
            setUp(monitor, true)
            const { result } = renderHook(() => useAlternateOutput())
            await act(() => vi.advanceTimersByTimeAsync(500))
            expect(sentContent()).toEqual(['clear-output', { mode: 'logo' }])
            expect(result.current.cleared).toBe(true)

            act(() => useAppStore.setState({ liveOutputBlanked: false }))
            await act(() => vi.advanceTimersByTimeAsync(500))
            expect(sentContent()).toEqual(['slide-update', expect.objectContaining({ slideId: 'live' })])
        })

        it('rests on black as a lower third', async () => {
            setUp({ ...monitor, layout: 'lower-third' }, true)
            renderHook(() => useAlternateOutput())
            await act(() => vi.advanceTimersByTimeAsync(500))
            expect(sentContent()).toEqual(['clear-output', { mode: 'black' }])
        })

        it('keeps its own content', async () => {
            setUp({ ...monitor, contentSource: 'independent' }, true)
            const { result } = renderHook(() => useAlternateOutput())
            await act(() => vi.advanceTimersByTimeAsync(500))
            expect(sentContent()).toEqual(['slide-update', expect.objectContaining({ slideId: 'own' })])
            expect(result.current.cleared).toBe(false)
        })

        it('sends the window its settings before its first slide', async () => {
            setUp(monitor, false)
            renderHook(() => useAlternateOutput())
            await act(() => vi.advanceTimersByTimeAsync(500))
            expect(emit.mock.calls.slice(0, 2).map(([event]) => event)).toEqual(['settings-update', 'slide-update'])
            expect(emit.mock.calls[0][1].settings.outputLogo.name).toBe('logo.png')
        })
    })

    describe('as the stage display', () => {
        const stage = { enabled: true, destination: { kind: 'monitor', monitorId: 'm' }, layout: 'stage' } as const
        const scene = (cleared: boolean) => stageSceneFrom({ live: slide('live'), queued: null, nextUp: null, cleared })

        it('keeps its place while the congregation sees the logo', async () => {
            setUp(stage, true)
            useAppStore.setState({ stageScene: scene(true) })
            const { result } = renderHook(() => useAlternateOutput())
            await act(() => vi.advanceTimersByTimeAsync(500))
            const sent = emit.mock.calls.filter(([event]) => event !== 'settings-update')
            expect(new Set(sent.map(([event]) => event))).toEqual(new Set(['stage-update']))
            expect(sent[0][1].scene.current.lines).toEqual(['x'])
            expect(result.current.cleared).toBe(false)
        })

        it('sends a change at once, and everything again when the window says it is ready', async () => {
            setUp(stage, false)
            useAppStore.setState({ stageScene: scene(false) })
            renderHook(() => useAlternateOutput())
            await act(() => vi.advanceTimersByTimeAsync(500))
            emit.mockClear()

            await act(async () => useAppStore.setState({ stageScene: scene(true) }))
            expect(emit.mock.calls.map(([event]) => event)).toEqual(['stage-update'])

            emit.mockClear()
            await act(async () => ready.announce())
            expect(emit.mock.calls.map(([event]) => event)).toEqual(['settings-update', 'stage-update'])
        })

        it('follows the main output even if it was set to its own content', async () => {
            setUp({ ...stage, contentSource: 'independent' }, false)
            const { result } = renderHook(() => useAlternateOutput())
            expect(result.current.slide?.id).toBe('live')
        })

        it('is what the NDI feed draws', () => {
            setUp({ layout: 'stage' }, true)
            useAppStore.setState({ stageScene: scene(true) })
            renderHook(() => useAlternateOutput())
            expect(lastScene().slide).toBeNull()
            expect(lastScene().stage?.cleared).toBe(true)
        })
    })

    describe('moved while it is on', () => {
        it('closes where it was and opens where it is going', async () => {
            setUp({ enabled: true, destination: { kind: 'ndi' } }, false)
            const { result } = renderHook(() => useAlternateOutput())
            let failure: string | null = 'unset'
            await act(async () => { failure = await result.current.setDestination({ kind: 'monitor', monitorId: 'm2' }) })
            expect(failure).toBeNull()
            expect(ndiClose).toHaveBeenCalled()
            expect(open).toHaveBeenCalledWith('m2')
            expect(useAppStore.getState().alternateOutput).toMatchObject({ enabled: true, destination: { kind: 'monitor', monitorId: 'm2' } })
        })

        it('is left off when it cannot open there', async () => {
            open.mockRejectedValue(new Error('unplugged'))
            setUp({ enabled: true, destination: { kind: 'ndi' } }, false)
            const { result } = renderHook(() => useAlternateOutput())
            let failure: string | null = null
            await act(async () => { failure = await result.current.setDestination({ kind: 'monitor', monitorId: 'm2' }) })
            expect(failure).toBe('unplugged')
            expect(useAppStore.getState().alternateOutput.enabled).toBe(false)
        })

        it('only remembers the choice while it is off', async () => {
            setUp({ enabled: false }, false)
            const { result } = renderHook(() => useAlternateOutput())
            await act(async () => { await result.current.setDestination({ kind: 'monitor', monitorId: 'm2' }) })
            expect(open).not.toHaveBeenCalled()
            expect(useAppStore.getState().alternateOutput).toMatchObject({ enabled: false, destination: { monitorId: 'm2' } })
        })
    })

    describe('over NDI', () => {
        it('takes the slide off a feed that follows the main output', () => {
            setUp({ alpha: false }, true)
            renderHook(() => useAlternateOutput())
            expect(lastScene().slide).toBeNull()
            expect(lastScene().options).toMatchObject({ opaqueBackground: true, logoUrl: 'blob:logo' })
        })

        it('has no logo on a lower third', () => {
            setUp({ alpha: false, layout: 'lower-third' }, true)
            renderHook(() => useAlternateOutput())
            expect(lastScene().slide).toBeNull()
            expect(lastScene().options.logoUrl).toBeNull()
        })

        it('keeps its own content', () => {
            setUp({ contentSource: 'independent' }, true)
            renderHook(() => useAlternateOutput())
            expect(lastScene().slide?.id).toBe('own')
        })
    })
})
