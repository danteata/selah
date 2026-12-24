import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { audioLevel } from '../../sermon-listener/audioLevel'
import { checkMicrophone, type MicrophoneChoice } from '../microphone'

const stop = vi.fn()
const stream = (label: string) => ({ getTracks: () => [{ stop }], getAudioTracks: () => [{ label }] })
const failure = (name: string) => Object.assign(new Error(name), { name })
const getUserMedia = vi.fn()
let level = 0

const check = (over: Partial<MicrophoneChoice> = {}) =>
    checkMicrophone({ source: 'microphone', listening: false, findAgain: async () => null, ...over }, new AbortController().signal)
/** Runs the check to its end without waiting for real seconds. */
async function finish(over?: Partial<MicrophoneChoice>) {
    const result = check(over)
    await vi.advanceTimersByTimeAsync(6000)
    return result
}

describe('checkMicrophone', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        stop.mockClear()
        getUserMedia.mockReset().mockResolvedValue(stream('Desk mic'))
        vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
        vi.stubGlobal('AudioContext', class {
            state = 'running'
            close = async () => {}
            createAnalyser = () => ({ fftSize: 0, getFloatTimeDomainData: (samples: Float32Array) => samples.fill(-level) })
            createMediaStreamSource = () => ({ connect: () => {} })
        })
    })
    afterEach(() => {
        vi.useRealTimers()
        vi.unstubAllGlobals()
        audioLevel.set(0)
    })

    it.each([
        [0.2, 'ok', 'Hearing sound from Desk mic'],
        [0.004, 'attention', 'very quiet'],
        [0, 'problem', 'silent'],
    ])('a peak of %s', async (peak, status, words) => {
        level = peak
        const result = await finish()
        expect(result.status).toBe(status)
        expect(result.detail).toContain(words)
        expect(stop).toHaveBeenCalled()
    })

    it('says why it could not open one', async () => {
        getUserMedia.mockRejectedValue(failure('NotAllowedError'))
        expect((await finish()).detail).toContain("isn't allowed")
        getUserMedia.mockRejectedValue(failure('NotFoundError'))
        expect((await finish()).detail).toBe('No microphone is connected.')
    })

    it('finds the chosen microphone again when its id has changed', async () => {
        level = 0.2
        getUserMedia.mockRejectedValueOnce(failure('OverconstrainedError'))
        expect((await finish({ deviceId: 'old', findAgain: async () => 'new' })).status).toBe('ok')
        expect(getUserMedia.mock.calls[1][0].audio.deviceId).toEqual({ exact: 'new' })
    })

    it('says when the chosen one is gone, even if another is working', async () => {
        level = 0.2
        getUserMedia.mockRejectedValueOnce(failure('OverconstrainedError'))
        const result = await finish({ deviceId: 'old' })
        expect(result.status).toBe('problem')
        expect(result.detail).toContain('would use Desk mic')
    })

    it('reads the listener, without a second microphone, while it is on', async () => {
        audioLevel.set(0.3)
        expect((await finish({ listening: true })).status).toBe('ok')
        audioLevel.set(0)
        expect((await finish({ listening: true })).status).toBe('attention')
        expect(getUserMedia).not.toHaveBeenCalled()
    })

    it("can't test the computer's own sound until the listener is on", async () => {
        expect((await finish({ source: 'system' })).status).toBe('off')
    })
})
