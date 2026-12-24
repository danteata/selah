import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import LiveView from '../LiveView'
import type { Slide } from '../../types'

const { listeners, announce } = vi.hoisted(() => ({ listeners: new Map<string, (payload: unknown) => void>(), announce: vi.fn() }))
vi.mock('convex/react', () => ({ useQuery: () => undefined }))
vi.mock('@clerk/clerk-react', () => ({ useAuth: () => ({ isSignedIn: false }) }))
vi.mock('../../hooks', () => ({ useAnalytics: () => ({ trackPage: () => {} }) }))
vi.mock('../../hooks/useSlideBackgroundUrl', () => ({ useSlideBackgroundUrl: () => null }))
vi.mock('../../hooks/useOutputLogoUrl', () => ({ useOutputLogoUrl: (logo: unknown) => (logo ? 'blob:logo' : null) }))
vi.mock('../../components/live/AudioReactiveBackground', () => ({ AudioReactiveBackground: () => null }))
vi.mock('../../services/visualizer/nativeAudioFeatures', () => ({ startNativeAudioFeatures: async () => () => {} }))
vi.mock('../../services/native-multi-monitor', () => ({
    nativeMultiMonitorService: {
        isDesktop: async () => true,
        announceAlternateReady: announce,
        onLiveWindowEvent: async (event: string, callback: (payload: unknown) => void) => {
            listeners.set(event, callback)
            return () => listeners.delete(event)
        },
    },
}))

const slide = { id: 's1', index: 0, name: 'x', type: 'text', layout: 'full-text', contents: ['Hello'] } as unknown as Slide
const settings = {
    liveWindowFullscreen: false, songAndHymnLabelsVisibility: true, defaultFont: 'Inter',
    outputLogo: { name: 'logo.png', localMediaId: 'l' },
}

async function open(url: string, state: { liveSlideId: string | null; blanked?: boolean }) {
    localStorage.setItem('selah-live-state', JSON.stringify({
        slides: [slide], liveSlideId: state.liveSlideId, settings: { ...settings, liveOutputBlanked: !!state.blanked },
    }))
    const view = render(<MemoryRouter initialEntries={[url]}><LiveView /></MemoryRouter>)
    await waitFor(() => expect(listeners.has('settings-update')).toBe(true))
    return view
}
const emit = (event: string, payload: unknown) => act(() => listeners.get(event)!(payload))
const logoShown = (container: HTMLElement) => !!container.querySelector('img[src="blob:logo"]')

describe('LiveView with nothing to show', () => {
    beforeEach(() => {
        listeners.clear()
        localStorage.clear()
    })

    it('shows the logo on the projector before anything is on air', async () => {
        const { container } = await open('/live', { liveSlideId: null })
        expect(logoShown(container)).toBe(true)
    })

    it('covers the slide while cleared, and brings it back', async () => {
        const { container } = await open('/live', { liveSlideId: 's1' })
        expect(screen.getByText('Hello')).toBeInTheDocument()
        emit('settings-update', { settings: { ...settings, liveOutputBlanked: true } })
        expect(logoShown(container)).toBe(true)
        expect(screen.queryByText('Hello')).toBeNull()
        emit('settings-update', { settings: { ...settings, liveOutputBlanked: false } })
        expect(logoShown(container)).toBe(false)
        expect(screen.getByText('Hello')).toBeInTheDocument()
    })

    it('rests the alternate output on the logo only when told to', async () => {
        const { container } = await open('/live?output=alternate', { liveSlideId: 's1' })
        expect(logoShown(container)).toBe(false)
        emit('clear-output', { mode: 'logo' })
        expect(logoShown(container)).toBe(true)
        emit('clear-output', { mode: 'black' })
        expect(logoShown(container)).toBe(false)
    })

    it('never lets the projector hear the stage display', async () => {
        await open('/live', { liveSlideId: 's1' })
        expect(listeners.has('slide-update')).toBe(true)
        expect(listeners.has('stage-update')).toBe(false)
    })

    it('becomes the stage display when sent a stage scene, and goes back', async () => {
        await open('/live?output=alternate', { liveSlideId: null })
        expect(announce).toHaveBeenCalled()
        emit('stage-update', { scene: { current: null, next: null, nextIsQueued: false, cleared: false, message: '', timer: null } })
        expect(screen.getByTestId('stage-view')).toBeInTheDocument()
        emit('slide-update', { slideId: 's1', slideData: slide })
        expect(screen.queryByTestId('stage-view')).toBeNull()
        expect(screen.getByText('Hello')).toBeInTheDocument()
    })

    it("doesn't clear an alternate output showing its own slide", async () => {
        const { container } = await open('/live?output=alternate', { liveSlideId: null, blanked: true })
        emit('slide-update', { slideId: 's1', slideData: slide })
        expect(screen.getByText('Hello')).toBeInTheDocument()
        expect(logoShown(container)).toBe(false)
    })
})
