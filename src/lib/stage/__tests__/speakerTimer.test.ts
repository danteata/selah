import { describe, expect, it } from 'vitest'
import {
    extendSpeakerTimer, MINUTE_MS, pauseSpeakerTimer, resetSpeakerTimer, resumeSpeakerTimer, speakerTimerReading, startSpeakerTimer,
} from '../speakerTimer'

const T0 = 1_000_000
const reading = (timer: Parameters<typeof speakerTimerReading>[0], afterMs: number) => speakerTimerReading(timer, T0 + afterMs)

describe('speaker timer', () => {
    const timer = startSpeakerTimer(30, T0)

    it('counts down, then up past zero', () => {
        expect(reading(timer, 0)).toEqual({ text: '30:00', over: false })
        expect(reading(timer, 1_000)).toEqual({ text: '29:59', over: false })
        expect(reading(timer, 30 * MINUTE_MS)).toEqual({ text: '00:00', over: true })
        expect(reading(timer, 30 * MINUTE_MS + 72_000)).toEqual({ text: '+01:12', over: true })
    })

    it('holds while paused and carries on from there', () => {
        const paused = pauseSpeakerTimer(timer, T0 + 10 * MINUTE_MS)
        expect(reading(paused, 25 * MINUTE_MS).text).toBe('20:00')
        const resumed = resumeSpeakerTimer(paused, T0 + 25 * MINUTE_MS)
        expect(reading(resumed, 26 * MINUTE_MS).text).toBe('19:00')
        expect(resumeSpeakerTimer(resumed, T0 + 40 * MINUTE_MS)).toBe(resumed)
    })

    it('holds how far over it was while paused', () => {
        expect(reading(pauseSpeakerTimer(timer, T0 + 31 * MINUTE_MS), 50 * MINUTE_MS)).toEqual({ text: '+01:00', over: true })
    })

    it('adds a minute, running, paused or over', () => {
        expect(reading(extendSpeakerTimer(timer, MINUTE_MS), 0).text).toBe('31:00')
        expect(reading(extendSpeakerTimer(pauseSpeakerTimer(timer, T0), MINUTE_MS), 0).text).toBe('31:00')
        expect(reading(extendSpeakerTimer(timer, MINUTE_MS), 30 * MINUTE_MS + 30_000)).toEqual({ text: '00:30', over: false })
    })

    it('goes back to the time first given, waiting', () => {
        const reset = resetSpeakerTimer(extendSpeakerTimer(timer, MINUTE_MS))
        expect(reset.endsAt).toBeNull()
        expect(reading(reset, 99 * MINUTE_MS).text).toBe('30:00')
    })
})
