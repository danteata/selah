import { hasOwnContent, type AlternateOutputConfig } from '../../types/alternateOutput'
import type { MonitorInfo } from '../native-multi-monitor'
import type { CheckResult } from './result'

type Display = Pick<MonitorInfo, 'id' | 'name'>

interface MainOutput {
    desktop: boolean
    presenting: boolean
    cleared: boolean
    displays: Display[]
    /** The display the output is open on, or the one it will open on. */
    displayId: string | null
}

export function checkMainOutput({ desktop, presenting, cleared, displays, displayId }: MainOutput): CheckResult {
    const display = displays.find((d) => d.id === displayId)
    if (presenting) {
        const where = display?.name ? `Open on ${display.name}` : 'Open'
        return cleared
            ? { status: 'attention', detail: `${where}, but cleared. Press B to bring the slide back.` }
            : { status: 'ok', detail: `${where}.` }
    }
    if (!desktop) return { status: 'off', detail: 'Not open yet. Press Present to open it.' }
    if (displayId && !display) {
        return { status: 'problem', detail: "The display you chose isn't connected. Connect it, or press Present to pick another." }
    }
    if (displays.length < 2) {
        return { status: 'attention', detail: 'Only one display was found. Connect the projector, and set it to extend this screen, not mirror it.' }
    }
    if (!display) return { status: 'attention', detail: 'No display chosen yet. Press Present to pick one.' }
    return { status: 'ok', detail: `${display.name} is connected. Press Present to open it.` }
}

export function checkNdi(framesSent: number): CheckResult {
    return framesSent > 0
        ? { status: 'ok', detail: 'Sending.' }
        : { status: 'problem', detail: 'On, but no picture is going out.' }
}

interface AlternateOutput {
    config: AlternateOutputConfig
    error: string | null
    framesSent: number
    hasSlide: boolean
    displays: Display[]
    mainDisplayId: string | null
}

/** Null when the alternate output has never been set up, so there is nothing to say. */
export function checkAlternateOutput({ config, error, framesSent, hasSlide, displays, mainDisplayId }: AlternateOutput): CheckResult | null {
    const { destination, enabled, layout } = config
    if (!enabled) {
        return destination.kind === 'monitor' || layout === 'stage'
            ? { status: 'off', detail: 'Set up, but switched off.' }
            : null
    }
    if (error) return { status: 'problem', detail: error }
    const empty = hasOwnContent(config) && !hasSlide ? ' It has nothing to show yet.' : ''
    if (destination.kind === 'ndi') {
        if (framesSent === 0) return { status: 'problem', detail: 'On, but no picture is going out.' }
        return { status: empty ? 'attention' : 'ok', detail: `Sending over NDI as "${config.sourceName}".${empty}` }
    }
    const display = displays.find((d) => d.id === destination.monitorId)
    if (!display) return { status: 'problem', detail: "Its display isn't connected." }
    if (destination.monitorId === mainDisplayId) {
        return { status: 'problem', detail: `${display.name} is also the main output's display, so one covers the other.` }
    }
    return { status: empty ? 'attention' : 'ok', detail: `Open on ${display.name}.${empty}` }
}
