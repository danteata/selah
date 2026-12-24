import { describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { useLiveSync } from '../useLiveSync'
import { useAppStore } from '../../store/appStore'
import { startSpeakerTimer } from '../../lib/stage/speakerTimer'
import { stageSceneFrom } from '../../lib/stage/stageScene'

const native = vi.hoisted(() => ({
    isDesktop: true,
    sendSlideToLive: vi.fn(), sendSettingsToLive: vi.fn(), clearLiveOutput: vi.fn(),
}))
vi.mock('../useNativeMultiMonitor', () => ({ useNativeMultiMonitor: () => native }))

describe('what the projector is sent', () => {
    it('never includes the stage message or the speaker timer', () => {
        const posted: unknown[] = []
        vi.spyOn(BroadcastChannel.prototype, 'postMessage').mockImplementation((message) => { posted.push(message) })
        renderHook(() => useLiveSync())
        const message = 'Wrap up now'
        act(() => useAppStore.setState({
            stageMessage: message,
            speakerTimer: startSpeakerTimer(37, 123_456_789),
            stageScene: stageSceneFrom({ live: null, queued: null, nextUp: null, cleared: false, message }),
        }))
        // Clearing sends the settings again, with the message up.
        act(() => useAppStore.setState({ liveOutputBlanked: true }))

        expect(native.sendSettingsToLive).toHaveBeenLastCalledWith(expect.objectContaining({ liveOutputBlanked: true }))
        const everything = JSON.stringify([
            posted, native.sendSettingsToLive.mock.calls, native.sendSlideToLive.mock.calls, { ...localStorage },
            localStorage.getItem('selah-live-state'), localStorage.getItem('app-storage'),
        ])
        expect(everything).toContain('liveOutputBlanked')
        expect(everything).not.toContain(message)
        expect(everything).not.toContain('speakerTimer')
        expect(everything).not.toContain('stageScene')
    })
})
