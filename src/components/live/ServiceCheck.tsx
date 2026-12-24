import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useConvex } from 'convex/react'
import { AlertTriangle, CheckCircle2, CircleDashed, ClipboardCheck, Loader2, RefreshCw, X, XCircle } from 'lucide-react'
import { useAppStore } from '../../store/appStore'
import { useAlternateOutput } from '../../hooks/useAlternateOutput'
import { localBackgroundUrl } from '../../hooks/useLocalBackground'
import { localMediaUrl } from '../../hooks/useLocalMediaBlobUrl'
import { useNativeMultiMonitor } from '../../hooks/useNativeMultiMonitor'
import { useNdiOutput } from '../../hooks/useNdiOutput'
import { resolveSavedDevice } from '../../hooks/useAudioDevices'
import { saveCloudFile } from '../../hooks/useTemplates'
import { isDesktop } from '../../platform'
import { nativeMultiMonitorService, type MonitorInfo } from '../../services/native-multi-monitor'
import { checkMedia, loadMedia } from '../../services/serviceCheck/media'
import { checkMicrophone } from '../../services/serviceCheck/microphone'
import { checkAlternateOutput, checkMainOutput, checkNdi } from '../../services/serviceCheck/outputs'
import type { CheckResult } from '../../services/serviceCheck/result'
import type { SettingsTab } from '../../types'
import { Modal } from '../modals/Modal'
import { useSermonListenerContext, useSermonListenerEnabled } from '../sermon-listener/SermonListenerContext'
import { useLiveDeck } from './useOnAir'

/** One look, before the service, at what would otherwise go wrong during it. */
export function ServiceCheck({ onClose }: { onClose: () => void }) {
    const desktop = isDesktop()
    const convex = useConvex()
    const { deck } = useLiveDeck()
    const listener = useSermonListenerContext()
    const usesListener = useSermonListenerEnabled() !== false && !!listener
    const settings = useAppStore((state) => state.settings)
    const cleared = useAppStore((state) => state.liveOutputBlanked)
    const openSettings = useAppStore((state) => state.openSettings)
    const { isPresenting, selectedMonitorId } = useNativeMultiMonitor()
    const { isRunning: ndiRunning, state: ndiState } = useNdiOutput()
    const alternate = useAlternateOutput()

    const [displays, setDisplays] = useState<MonitorInfo[] | null>(null)
    const [microphone, setMicrophone] = useState<CheckResult | null>(null)
    const [media, setMedia] = useState<CheckResult | null>(null)
    const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)

    // The check describes the moment it was started, so it reads these once.
    const inputs = useRef({ deck, settings, usesListener, listening: !!listener?.isListening })
    useEffect(() => {
        inputs.current = { deck, settings, usesListener, listening: !!listener?.isListening }
    })

    const [run, setRun] = useState(0)
    useEffect(() => {
        const abort = new AbortController()
        const { signal } = abort
        const show = <T,>(set: (value: T) => void) => (value: T) => { if (!signal.aborted) set(value) }
        const { deck: slides, settings: now, usesListener: hears, listening } = inputs.current

        void findDisplays().then(show(setDisplays))
        if (hears) {
            void checkMicrophone({
                deviceId: now.sermonListener?.selectedMicrophoneId,
                source: now.sermonListener?.captureSource ?? 'microphone',
                listening,
                findAgain: findSavedMicrophone,
            }, signal).then(show(setMicrophone))
        }
        void checkMedia(slides, now.outputLogo, {
            cloud: (id) => saveCloudFile(convex, id),
            stored: localMediaUrl,
            address: localBackgroundUrl,
            load: loadMedia,
            online: () => navigator.onLine,
        }, signal, (done, total) => show(setProgress)({ done, total })).then(show(setMedia))

        return () => abort.abort()
    }, [run, convex])

    const checkAgain = useCallback(() => {
        setDisplays(null)
        setMicrophone(null)
        setMedia(null)
        setProgress(null)
        setRun((count) => count + 1)
    }, [])

    const fixIn = (tab: SettingsTab) => () => {
        onClose()
        openSettings(tab)
    }

    const mainDisplayId = (isPresenting && selectedMonitorId) || settings.liveOutputMonitorId || null
    const mainOutput = displays && checkMainOutput({ desktop, presenting: isPresenting, cleared, displays, displayId: mainDisplayId })
    const alternateResult = displays && checkAlternateOutput({
        config: alternate.config,
        error: alternate.error,
        framesSent: alternate.framesSent,
        hasSlide: !!alternate.slide,
        displays,
        mainDisplayId,
    })
    const ndi = ndiRunning ? checkNdi(ndiState?.framesSent ?? 0) : null

    const shown = [usesListener ? microphone : undefined, mainOutput, ndi ?? undefined, displays ? alternateResult ?? undefined : undefined, media]
        .filter((result) => result !== undefined)
    const running = shown.includes(null)
    const found = shown.filter((result) => result !== null)

    return (
        <Modal isOpen onClose={onClose} labelledBy="service-check-title">
            <div className="flex items-center gap-3 p-4 border-b border-[var(--border-subtle)]">
                <ClipboardCheck className="w-6 h-6 text-[var(--accent-teal)] flex-shrink-0" />
                <div className="min-w-0">
                    <h2 id="service-check-title" className="text-lg font-semibold">Service check</h2>
                    <p className="text-xs text-[var(--text-muted)]" role="status">{running ? 'Checking…' : summary(found)}</p>
                </div>
                <button
                    aria-label="Close"
                    onClick={onClose}
                    className="ml-auto p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-tertiary)]"
                >
                    <X className="w-5 h-5" />
                </button>
            </div>

            <ul className="max-h-[60vh] overflow-y-auto divide-y divide-[var(--border-subtle)]">
                {usesListener && (
                    <Row title="Microphone" result={microphone} waiting="Listening. Say something into the microphone."
                        fix={{ label: 'Listener settings', onClick: fixIn('sermon-listener') }} />
                )}
                <Row title="Main output" result={mainOutput} waiting="Looking for displays."
                    fix={{ label: 'Display settings', onClick: fixIn('display') }} />
                {ndi && <Row title="NDI" result={ndi} />}
                {alternateResult && (
                    <Row title={alternate.config.layout === 'stage' ? 'Stage display' : 'Alternate output'} result={alternateResult}
                        fix={{ label: 'Display settings', onClick: fixIn('display') }} />
                )}
                <Row title="Service order" result={media}
                    waiting={progress ? `Loading pictures and videos, ${progress.done} of ${progress.total}.` : 'Loading pictures and videos.'} />
            </ul>

            <div className="flex justify-end p-4 border-t border-[var(--border-subtle)]">
                <button
                    onClick={checkAgain}
                    disabled={running}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium bg-[var(--bg-tertiary)] hover:brightness-95 disabled:opacity-50"
                >
                    <RefreshCw className="w-4 h-4" />
                    Check again
                </button>
            </div>
        </Modal>
    )
}

const LOOK: Record<CheckResult['status'], { icon: ReactNode; label: string }> = {
    ok: { icon: <CheckCircle2 className="w-5 h-5 text-emerald-500" />, label: 'Ready' },
    attention: { icon: <AlertTriangle className="w-5 h-5 text-amber-500" />, label: 'Worth a look' },
    problem: { icon: <XCircle className="w-5 h-5 text-red-500" />, label: 'Needs fixing' },
    off: { icon: <CircleDashed className="w-5 h-5 text-[var(--text-muted)]" />, label: 'Off' },
}

function Row({ title, result, waiting, fix }: {
    title: string
    result: CheckResult | null
    waiting?: string
    fix?: { label: string; onClick: () => void }
}) {
    return (
        <li className="flex items-start gap-3 px-4 py-3">
            <span className="mt-0.5 flex-shrink-0" title={result ? LOOK[result.status].label : 'Checking'}>
                {result ? LOOK[result.status].icon : <Loader2 className="w-5 h-5 animate-spin text-[var(--text-muted)]" />}
            </span>
            <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold">
                    {title}
                    {result && <span className="sr-only">: {LOOK[result.status].label}</span>}
                </h3>
                <p className="text-sm text-[var(--text-secondary)]">{result ? result.detail : waiting}</p>
                {result?.items && (
                    <ul className="mt-2 space-y-1.5">
                        {result.items.map((item, index) => (
                            <li key={index} className="text-xs text-[var(--text-secondary)]">
                                <span className="font-medium text-[var(--text-primary)]">{item.name}</span>: {item.why}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            {fix && result && result.status !== 'ok' && (
                <button onClick={fix.onClick} className="flex-shrink-0 text-xs font-medium text-[var(--accent-teal)] hover:underline">
                    {fix.label}
                </button>
            )}
        </li>
    )
}

function summary(results: CheckResult[]): string {
    const count = (status: CheckResult['status']) => results.filter((result) => result.status === status).length
    const parts = [
        count('problem') && `${count('problem')} to fix`,
        count('attention') && `${count('attention')} worth a look`,
    ].filter(Boolean)
    return parts.length > 0 ? parts.join(', ') : 'Nothing needs fixing.'
}

async function findDisplays(): Promise<MonitorInfo[]> {
    if (!isDesktop()) return []
    try {
        await nativeMultiMonitorService.init()
        return await nativeMultiMonitorService.getMonitors()
    } catch (err) {
        console.warn('[ServiceCheck] could not list displays:', err)
        return []
    }
}

/** The microphone chosen in settings, by its name: its id changes between runs. */
async function findSavedMicrophone(): Promise<string | null> {
    const inputs = (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === 'audioinput')
    return resolveSavedDevice(inputs.map((device) => ({
        id: device.deviceId,
        label: device.label,
        isDefault: device.deviceId === 'default',
    })))
}
