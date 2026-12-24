import { audioLevel } from '../sermon-listener/audioLevel'
import type { CheckResult } from './result'

const LISTEN_MS = 5000
const POLL_MS = 50
/** Peaks of the raw signal, where 1 is full scale. */
const HEARD = 0.02
/** Even a quiet room has some noise. Less than this is a muted or dead input. */
const SILENT = 0.0005

export interface MicrophoneChoice {
    /** The browser's id for the microphone chosen in settings. */
    deviceId?: string
    /** Finds that microphone again by name, since its id can change. */
    findAgain: () => Promise<string | null>
    source: 'microphone' | 'system'
    /** The sermon listener is on, so its own level can be read. */
    listening: boolean
}

/** Whether Selah can hear anything, listening for up to five seconds. */
export async function checkMicrophone(choice: MicrophoneChoice, signal: AbortSignal): Promise<CheckResult> {
    if (choice.listening) {
        const peak = await highest(() => audioLevel.get(), signal)
        return peak > HEARD
            ? { status: 'ok', detail: 'Listening now, and hearing sound.' }
            : { status: 'attention', detail: "Listening now, but it hasn't heard anything. Say something and check again." }
    }
    if (choice.source === 'system') {
        return { status: 'off', detail: "Set to listen to this computer's own sound. Start listening, then check again to test it." }
    }

    let opened: { stream: MediaStream; isChosen: boolean }
    try {
        opened = await openMicrophone(choice)
    } catch (err) {
        return { status: 'problem', detail: whyClosed(err) }
    }

    const { stream, isChosen } = opened
    let peak: number
    try {
        peak = await peakOf(stream, signal)
    } catch {
        return { status: 'problem', detail: "The microphone opened, but its sound couldn't be read." }
    } finally {
        stream.getTracks().forEach((track) => track.stop())
    }

    const name = stream.getAudioTracks()[0]?.label || 'The microphone'
    if (!isChosen) {
        return { status: 'problem', detail: `The microphone you chose isn't connected, so Selah would use ${name}.` }
    }
    if (peak > HEARD) return { status: 'ok', detail: `Hearing sound from ${name}.` }
    return peak > SILENT
        ? { status: 'attention', detail: `${name} is connected but very quiet. Speak into it and check again, or turn it up.` }
        : { status: 'problem', detail: `${name} is connected but silent. It may be muted.` }
}

async function openMicrophone({ deviceId, findAgain }: MicrophoneChoice): Promise<{ stream: MediaStream; isChosen: boolean }> {
    const open = (id?: string) => navigator.mediaDevices.getUserMedia({
        // The sound as it arrives: levelled or cleaned up, a dead input could pass.
        audio: { ...(id ? { deviceId: { exact: id } } : {}), autoGainControl: false, noiseSuppression: false, echoCancellation: false },
    })
    if (!deviceId) return { stream: await open(), isChosen: true }
    try {
        return { stream: await open(deviceId), isChosen: true }
    } catch (err) {
        if (!isMissing(err)) throw err
        const found = await findAgain()
        if (found && found !== deviceId) return { stream: await open(found), isChosen: true }
        return { stream: await open(), isChosen: false }
    }
}

const errorName = (err: unknown) => (err as { name?: string } | null)?.name
const isMissing = (err: unknown) => errorName(err) === 'OverconstrainedError' || errorName(err) === 'NotFoundError'

function whyClosed(err: unknown): string {
    if (isMissing(err)) return 'No microphone is connected.'
    if (errorName(err) === 'NotAllowedError') return "Selah isn't allowed to use the microphone. Allow it in this computer's privacy settings."
    return "The microphone couldn't be opened. Another app may be using it."
}

async function peakOf(stream: MediaStream, signal: AbortSignal): Promise<number> {
    const context = new AudioContext()
    try {
        if (context.state === 'suspended') await context.resume()
        const analyser = context.createAnalyser()
        analyser.fftSize = 4096
        context.createMediaStreamSource(stream).connect(analyser)
        const samples = new Float32Array(analyser.fftSize)
        return await highest(() => {
            analyser.getFloatTimeDomainData(samples)
            return samples.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0)
        }, signal)
    } finally {
        void context.close().catch(() => {})
    }
}

/** The highest level read, stopping as soon as something is clearly heard. */
function highest(read: () => number, signal: AbortSignal): Promise<number> {
    return new Promise((resolve) => {
        let peak = 0
        const started = Date.now()
        const timer = setInterval(() => {
            peak = Math.max(peak, read())
            if (peak <= HEARD && Date.now() - started < LISTEN_MS && !signal.aborted) return
            clearInterval(timer)
            resolve(peak)
        }, POLL_MS)
    })
}
