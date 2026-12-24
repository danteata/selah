import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const listen = vi.hoisted(() => vi.fn(async () => () => {}))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }))
vi.mock('@tauri-apps/api/event', () => ({ listen, emit: vi.fn() }))
vi.mock('@tauri-apps/api/webviewWindow', () => ({ getCurrentWebviewWindow: () => ({ label: 'live-output' }) }))

describe('onLiveWindowEvent', () => {
    beforeEach(() => vi.stubGlobal('__TAURI__', {}))
    afterEach(() => vi.unstubAllGlobals())

    // Tauri gives a listener with no target every event, whichever window it
    // was addressed to: the projector would draw the stage display.
    it('listens only for what is addressed to its own window', async () => {
        const { nativeMultiMonitorService } = await import('../native-multi-monitor')
        await nativeMultiMonitorService.init()
        await nativeMultiMonitorService.onLiveWindowEvent('slide-update', () => {})
        expect(listen).toHaveBeenCalledWith('slide-update', expect.any(Function), { target: 'live-output' })
    })
})
