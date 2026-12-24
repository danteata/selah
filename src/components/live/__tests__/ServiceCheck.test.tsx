import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ServiceCheck } from '../ServiceCheck'
import { useAppStore } from '../../../store/appStore'
import { DEFAULT_ALTERNATE_OUTPUT } from '../../../types/alternateOutput'
import { useSermonListenerEnabled } from '../../sermon-listener/SermonListenerContext'
import { checkMicrophone } from '../../../services/serviceCheck/microphone'

vi.mock('convex/react', () => ({ useConvex: () => convex }))
const convex = vi.hoisted(() => ({}))
vi.mock('../../../platform', () => ({ isDesktop: () => true }))
vi.mock('../useOnAir', () => ({ useLiveDeck: () => ({ deck: [{ id: 's', name: 'Welcome', contents: [] }] }) }))
vi.mock('../../../hooks/useNativeMultiMonitor', () => ({ useNativeMultiMonitor: () => ({ isPresenting: false, selectedMonitorId: null }) }))
vi.mock('../../../hooks/useNdiOutput', () => ({ useNdiOutput: () => ({ isRunning: false, state: null }) }))
vi.mock('../../../hooks/useAlternateOutput', () => ({
    useAlternateOutput: () => ({ config: DEFAULT_ALTERNATE_OUTPUT, error: null, framesSent: 0, slide: null }),
}))
vi.mock('../../../hooks/useTemplates', () => ({ saveCloudFile: vi.fn() }))
vi.mock('../../../services/native-multi-monitor', () => ({
    nativeMultiMonitorService: { init: async () => {}, getMonitors: async () => [{ id: 'a', name: 'Laptop' }] },
}))
vi.mock('../../../services/serviceCheck/microphone', () => ({ checkMicrophone: vi.fn() }))
vi.mock('../../sermon-listener/SermonListenerContext', () => ({
    useSermonListenerContext: () => ({ isListening: false }),
    useSermonListenerEnabled: vi.fn(),
}))

describe('ServiceCheck', () => {
    beforeEach(() => {
        vi.mocked(checkMicrophone).mockReset().mockResolvedValue({ status: 'problem', detail: 'Desk mic is connected but silent.' })
        vi.mocked(useSermonListenerEnabled).mockReturnValue(true)
        const { settings } = useAppStore.getState()
        useAppStore.setState({ settings: { ...settings, liveOutputMonitorId: 'projector' } })
    })

    it('runs when opened, says what to fix, and leads to it', async () => {
        const onClose = vi.fn()
        render(<ServiceCheck onClose={onClose} />)
        expect(screen.getByRole('status')).toHaveTextContent('Checking…')

        expect(await screen.findByText('Desk mic is connected but silent.')).toBeInTheDocument()
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('2 to fix'))
        expect(screen.getByText(/The display you chose isn't connected/)).toBeInTheDocument()
        expect(screen.getByText('1 slide, none with pictures or videos to load.')).toBeInTheDocument()

        fireEvent.click(screen.getByRole('button', { name: 'Listener settings' }))
        expect(onClose).toHaveBeenCalled()
        expect(useAppStore.getState()).toMatchObject({ settingsInitialTab: 'sermon-listener', modals: { settings: true } })
    })

    it('checks again on request', async () => {
        render(<ServiceCheck onClose={() => {}} />)
        await screen.findByText('Desk mic is connected but silent.')
        vi.mocked(checkMicrophone).mockResolvedValue({ status: 'ok', detail: 'Hearing sound from Desk mic.' })
        await waitFor(() => expect(screen.getByRole('button', { name: 'Check again' })).toBeEnabled())
        fireEvent.click(screen.getByRole('button', { name: 'Check again' }))
        expect(await screen.findByText('Hearing sound from Desk mic.')).toBeInTheDocument()
    })

    it('leaves the microphone alone where the listener is turned off', async () => {
        vi.mocked(useSermonListenerEnabled).mockReturnValue(false)
        render(<ServiceCheck onClose={() => {}} />)
        await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('1 to fix'))
        expect(screen.queryByText('Microphone')).toBeNull()
        expect(checkMicrophone).not.toHaveBeenCalled()
    })
})
