import { useEffect, useState, useCallback, useMemo } from 'react'
import { useConfirmDialog } from '../modals/ConfirmDialog'
import { X, Settings, User, Monitor, Palette, Book, HardDrive, Keyboard, Check, Mic, Users, Upload, Zap, RefreshCw, Radio, RadioTower, Shield, ChevronDown, Cast, Bold, Italic, Underline, ZoomIn, ZoomOut, CreditCard, Layers } from 'lucide-react'
import { useAppStore } from '../../store/appStore'
import type { AppSettings, SlideStyle, SettingsTab } from '../../types'
import { useTemplates } from '../../hooks/useTemplates'
import { DEFAULT_TEMPLATE_SLOTS, useDefaultTemplates } from '../../hooks/useDefaultTemplates'
import { useNativeMultiMonitor } from '../../hooks/useNativeMultiMonitor'
import { useNdiOutput } from '../../hooks/useNdiOutput'
import { useAlternateOutput } from '../../hooks/useAlternateOutput'
import { alternateNeedsPro, hasOwnContent, OUTPUT_FORMATS, formatLabel, type AlternateLayout, type AlternateOutputConfig } from '../../types/alternateOutput'
import { isLowerThirdTemplate } from '../../lib/graphics/templateStyle'
import { proGateMessage } from '../../providers/entitlementState'
import type { TemplateItem, SlideType } from '../../hooks/useTemplates'
import { useEntitlements, type PromoValidation } from '../../providers/LicenseProvider'
import { toast } from 'sonner'
import { BibleVersionSettings } from './BibleVersionSettings'
import { SermonListenerSettings } from '../sermon-listener'
import { TeamManagementPanel } from '../team/TeamManagementPanel'
import { SongMigrationWizard } from '../admin/SongMigrationWizard'
import { BibleVersionUploader, GlobalSermonListenerSettingsPanel } from '../admin'
import { useUserRole } from '../../hooks/useUserRole'
import { useAppUpdater } from '../../hooks/useAppUpdater'
import { isDesktop, isDesktop as isDesktopApp } from '../../platform'
import {
    listGlobalShortcuts,
    DEFAULT_DICTATION_HOTKEY,
} from '../../services/dictation/globalShortcuts'
import {
    listNativeModels,
    formatModelSize,
    type NativeModelStatus,
} from '../../services/sermon-listener/nativeModelManager'
import { useAudioDevices, saveSelectedDeviceLabel } from '../../hooks/useAudioDevices'
import { getVersion } from '@tauri-apps/api/app'
import { useAnalytics } from '../../hooks'
import { AnalyticsEventType } from '../../services/analytics/types'
import { Modal } from '../modals/Modal'
import { SLIDE_FONTS, cssFontStack } from '../../lib/fonts'
import { OutputLogoSetting } from './OutputLogoSetting'
import { ClassicWorkspaceSetting } from '../desk/ClassicWorkspaceSetting'
import { findTemplate } from '../../constants/motionTemplates'


interface SettingsModalProps {
    isOpen: boolean
    onClose: () => void
    initialTab?: SettingsTab
}

export function SettingsModal({ isOpen, onClose, initialTab = 'display' }: SettingsModalProps) {
    const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab)
    const { isAdmin, isSuperadmin, currentUser } = useUserRole()
    const { trackEvent } = useAnalytics()

    const settings = useAppStore((state) => state.settings)
    const setAppSettings = useAppStore((state) => state.setAppSettings)
    const setSlideStyles = useAppStore((state) => state.setSlideStyles)
    const setDefaultBibleVersion = useAppStore((state) => state.setDefaultBibleVersion)
    const setDefaultFont = useAppStore((state) => state.setDefaultFont)
    const setAnimations = useAppStore((state) => state.setAnimations)
    const setFootnotes = useAppStore((state) => state.setFootnotes)
    const setLinesPerSlide = useAppStore((state) => state.setLinesPerSlide)
    const setTransitionInterval = useAppStore((state) => state.setTransitionInterval)
    const setSlideTransition = useAppStore((state) => state.setSlideTransition)
    const setVerseRefPosition = useAppStore((state) => state.setVerseRefPosition)
    const setVerseRefColor = useAppStore((state) => state.setVerseRefColor)
    const setVerseRefBold = useAppStore((state) => state.setVerseRefBold)
    const setVerseRefItalic = useAppStore((state) => state.setVerseRefItalic)
    const setVerseRefUnderline = useAppStore((state) => state.setVerseRefUnderline)
    const setVerseRefSizePercent = useAppStore((state) => state.setVerseRefSizePercent)

    // Follow a new initialTab from the caller (adjusted during render)
    const [prevInitialTab, setPrevInitialTab] = useState(initialTab)
    if (initialTab !== prevInitialTab) {
        setPrevInitialTab(initialTab)
        if (initialTab) {
            setActiveTab(initialTab)
        }
    }

    // Track settings opened
    useEffect(() => {
        if (isOpen) {
            trackEvent(AnalyticsEventType.SETTINGS_OPENED, { initial_tab: initialTab })
        }
    }, [isOpen, initialTab, trackEvent])

    // Track tab changes
    const handleTabChange = useCallback((tab: SettingsTab) => {
        setActiveTab(tab)
        trackEvent(AnalyticsEventType.SETTINGS_TAB_CHANGED, { tab })
    }, [trackEvent])

    if (!isOpen) return null

    const tabs = [
        { id: 'display' as const, label: 'Display', icon: Monitor },
        { id: 'live' as const, label: 'Live Session', icon: Cast },
        { id: 'templates' as const, label: 'Templates', icon: Palette },
        { id: 'bible' as const, label: 'Bible', icon: Book },
        { id: 'migration' as const, label: 'Import Songs', icon: Upload },
        { id: 'sermon-listener' as const, label: 'Sermon Listener', icon: Mic },
        ...(isAdmin && currentUser?.churchId ? [{ id: 'team' as const, label: 'Team', icon: Users }] : []),
        { id: 'profile' as const, label: 'Profile', icon: User },
        // Billing is managed by the account admin / church creator only.
        ...(isAdmin ? [{ id: 'billing' as const, label: 'Plan & Billing', icon: CreditCard }] : []),
        { id: 'storage' as const, label: 'Storage', icon: HardDrive },
        { id: 'updates' as const, label: 'Updates', icon: RefreshCw },
        { id: 'shortcuts' as const, label: 'Shortcuts', icon: Keyboard },
    ]

    const adminTabs = isSuperadmin
        ? [
            { id: 'admin-bible' as const, label: 'Bible Versions', icon: Book },
            { id: 'admin-sermon' as const, label: 'Sermon Settings', icon: Mic },
        ]
        : []

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            labelledBy="settings-modal-title"
            // Fits short windows, and on narrow ones the page list becomes a
            // scrolling strip above the page instead of a sidebar beside it.
            className="w-full max-w-4xl h-[min(600px,90vh)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl shadow-2xl overflow-hidden flex flex-col sm:flex-row"
        >
                {/* Sidebar */}
                <div className="sm:w-56 flex-shrink-0 bg-[var(--bg-secondary)] border-b sm:border-b-0 sm:border-r border-[var(--border-subtle)] flex flex-col min-h-0">
                    <div className="hidden sm:flex items-center gap-2 p-4 border-b border-[var(--border-subtle)] flex-shrink-0">
                        <Settings className="w-5 h-5 text-[var(--text-secondary)]" />
                        <h2 className="font-semibold text-[var(--text-primary)]">Settings</h2>
                    </div>
                    <nav className="p-2 flex gap-1 sm:block sm:flex-1 overflow-x-auto sm:overflow-x-visible sm:overflow-y-auto">
                        {tabs.map((tab) => (
                            <button
                                key={tab.id}
                                onClick={() => handleTabChange(tab.id)}
                                className={`flex items-center gap-2 flex-shrink-0 whitespace-nowrap sm:w-full px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === tab.id
                                    ? 'bg-[var(--accent-teal)]/15 text-[var(--accent-teal)]'
                                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]'
                                    }`}
                            >
                                <tab.icon className="w-4 h-4" />
                                {tab.label}
                            </button>
                        ))}

                        {adminTabs.length > 0 && (
                            <>
                                <div className="hidden sm:block my-3 border-t border-[var(--border-subtle)]" />
                                <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 mb-1">
                                    <Shield className="w-3.5 h-3.5 text-amber-500" />
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Admin</span>
                                </div>
                                {adminTabs.map((tab) => (
                                    <button
                                        key={tab.id}
                                        onClick={() => handleTabChange(tab.id)}
                                        className={`flex items-center gap-2 flex-shrink-0 whitespace-nowrap sm:w-full px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === tab.id
                                            ? 'bg-[var(--accent-amber)]/15 text-[var(--accent-amber)]'
                                            : 'text-[var(--text-secondary)] hover:bg-[var(--accent-amber)]/10'
                                            }`}
                                    >
                                        <tab.icon className="w-4 h-4" />
                                        {tab.label}
                                    </button>
                                ))}
                            </>
                        )}
                    </nav>
                </div>

                {/* Content */}
                <div className="flex-1 flex flex-col min-h-0 min-w-0">
                    <div className="flex items-center justify-between p-4 border-b border-[var(--border-subtle)]">
                        <h3 id="settings-modal-title" className="text-lg font-semibold text-[var(--text-primary)]">
                            {activeTab.startsWith('admin-') ? 'Admin — ' : ''}{tabs.find((t) => t.id === activeTab)?.label || adminTabs.find((t) => t.id === activeTab)?.label || ''} Settings
                        </h3>
                        <button
                            aria-label="Close"
                            onClick={onClose}
                            className="p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-tertiary)]"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="flex-1 p-4 sm:p-6 overflow-y-auto">
                        {activeTab === 'display' && (
                            <DisplaySettings
                                settings={settings}
                                onUpdate={{
                                    setSlideStyles,
                                    setDefaultFont,
                                    setAnimations,
                                    setLinesPerSlide,
                                    setTransitionInterval,
                                    setSlideTransition,
                                }}
                            />
                        )}
                        {activeTab === 'display' && <ClassicWorkspaceSetting />}
                        {activeTab === 'live' && (
                            <LiveSessionSettings
                                settings={settings}
                                setAppSettings={setAppSettings}
                            />
                        )}
                        {activeTab === 'templates' && <TemplatesSettings onClose={onClose} />}
                        {activeTab === 'bible' && (
                            <BibleSettings
                                settings={settings}
                                onUpdate={{
                                    setDefaultBibleVersion,
                                    setFootnotes,
                                    setVerseRefPosition,
                                    setVerseRefColor,
                                    setVerseRefBold,
                                    setVerseRefItalic,
                                    setVerseRefUnderline,
                                    setVerseRefSizePercent,
                                }}
                            />
                        )}
                        {activeTab === 'migration' && <SongMigrationWizard onClose={onClose} />}
                        {activeTab === 'sermon-listener' && <SermonListenerSettings onClose={onClose} />}
                        {activeTab === 'team' && isAdmin && currentUser?.churchId && (
                            <TeamManagementPanel churchId={currentUser.churchId} isAdmin={isAdmin} />
                        )}
                        {activeTab === 'profile' && <ProfileSettings />}
                        {activeTab === 'billing' && isAdmin && <BillingSettings />}
                        {activeTab === 'storage' && <StorageSettings />}
                        {activeTab === 'updates' && <UpdatesSettings />}
                        {activeTab === 'shortcuts' && <ShortcutsSettings />}
                        {activeTab === 'admin-bible' && isSuperadmin && <BibleVersionUploader onClose={onClose} />}
                        {activeTab === 'admin-sermon' && isSuperadmin && <GlobalSermonListenerSettingsPanel onClose={onClose} />}
                    </div>
                </div>
        </Modal>
    )
}

// Display Settings Tab
function DisplaySettings({
    settings,
    onUpdate,
}: {
    settings: AppSettings
    onUpdate: {
        setSlideStyles: (styles: SlideStyle) => void
        setDefaultFont: (font: string) => void
        setAnimations: (animations: boolean) => void
        setLinesPerSlide: (lines: number) => void
        setTransitionInterval: (interval: number) => void
        setSlideTransition: (transition: 'fade' | 'morph') => void
    }
}) {
    const setLiveOutputMonitorId = useAppStore((state) => state.setLiveOutputMonitorId)
    const savedMonitorId = useAppStore((state) => state.settings.liveOutputMonitorId)
    const {
        monitors,
        isLoading: monitorsLoading,
        isDesktop,
        detectMonitors,
        identifyScreen,
    } = useNativeMultiMonitor()
    const {
        isAvailable: ndiAvailable,
        isSupported: ndiSupported,
        isRunning: ndiRunning,
        isLoading: ndiLoading,
        startOutput: ndiStart,
        stopOutput: ndiStop,
        state: ndiState,
    } = useNdiOutput()
    const { isPro, isUnverified, startProCheckout, refresh: refreshEntitlements } = useEntitlements()

    // Same two-case gate as Program Output: offer a retry when the licence simply
    // couldn't be checked, rather than selling Pro to someone who has it.
    const showProGate = useCallback((feature: string) => {
        const { title, description, retryable } = proGateMessage(
            isUnverified ? 'unverified' : 'verified',
            feature,
        )
        toast.warning(title, {
            description,
            duration: retryable ? 14000 : 10000,
            action: retryable
                ? { label: 'Try again', onClick: () => void refreshEntitlements() }
                : { label: 'Upgrade', onClick: () => void startProCheckout() },
        })
    }, [isUnverified, refreshEntitlements, startProCheckout])
    const [localMonitorId, setLocalMonitorId] = useState<string | null>(null)
    const [flashingId, setFlashingId] = useState<string | null>(null)

    const selectedMonitorId = localMonitorId ?? savedMonitorId

    // NDI network streaming is a Pro feature. Free/expired-trial users see an
    // upsell instead of starting the output.
    const handleNdiStart = useCallback(() => {
        if (!isPro) {
            showProGate('NDI output')
            return
        }
        // Same refusals as the Program Output toggle — say them out loud instead
        // of letting the promise reject into the console.
        void ndiStart().then((refusal) => {
            if (!refusal) return
            toast.error('NDI output could not start', {
                description: refusal.message,
                duration: 12000,
            })
        })
    }, [isPro, showProGate, ndiStart])

    const alternate = useAlternateOutput()
    // Only lower-third templates can style a lower-third output, so the list is
    // filtered on the layout the template actually declares.
    const { templates: allTemplates } = useTemplates()
    const lowerThirdTemplates = useMemo(
        () => (allTemplates ?? []).filter(isLowerThirdTemplate),
        [allTemplates],
    )

    const handleAlternateStart = useCallback(() => {
        const { destination, layout } = alternate.config
        if (!isPro && alternateNeedsPro(alternate.config)) {
            showProGate(layout === 'stage' ? 'The stage display over NDI' : 'The alternate output')
            return
        }
        if (destination.kind === 'ndi' && !ndiAvailable) {
            toast.info('Choose a display first', { description: 'NDI is not installed on this computer, so pick a connected display under "Output to".' })
            return
        }
        void alternate.enable().then((error: string | null) => {
            if (error) toast.error('Alternate output could not start', { description: error, duration: 12000 })
        })
    }, [alternate, isPro, ndiAvailable, showProGate])

    // A free stage display that is already running can't be turned into an
    // output that needs Pro.
    const handleAlternateChange = useCallback((patch: Partial<AlternateOutputConfig>) => {
        const { config } = alternate
        if (config.enabled && !isPro && alternateNeedsPro({ ...config, ...patch })) {
            showProGate(patch.destination ? 'The stage display over NDI' : 'This layout')
            return
        }
        if (!patch.destination) {
            alternate.update(patch)
            return
        }
        void alternate.setDestination(patch.destination).then((error) => {
            if (error) toast.error('Alternate output could not start', { description: error, duration: 12000 })
        })
    }, [alternate, isPro, showProGate])
    const isStage = alternate.config.layout === 'stage'

    const handleIdentify = useCallback(async (monitorId: string) => {
        if (flashingId) return
        setFlashingId(monitorId)
        try {
            await identifyScreen(monitorId)
            setTimeout(() => setFlashingId(null), 3500)
        } catch (error) {
            console.error('[SettingsModal] Failed to identify monitor:', error)
            setFlashingId(null)
        }
    }, [identifyScreen, flashingId])

    const fonts = SLIDE_FONTS.map((f) => f.family)

    return (
        <div className="space-y-6">
            {/* Default Output Display */}
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Default Output Display
                </label>
                <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                    Pre-select a display for quick presenting. Shows the Screen Picker only if not set.
                </p>
                {monitors.length > 0 ? (
                    <div className="space-y-1">
                        <button
                            onClick={() => { setLocalMonitorId(null); setLiveOutputMonitorId(null) }}
                            className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg border text-left text-sm transition-all ${
                                !selectedMonitorId
                                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                                    : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                            }`}
                        >
                            <div className="w-4 h-4 rounded-sm bg-gray-300 dark:bg-gray-600 flex items-center justify-center flex-shrink-0">
                                <Monitor className="w-3 h-3 text-gray-500" />
                            </div>
                            <span className="flex-1 text-gray-700 dark:text-gray-300">Auto (ask each time)</span>
                            {!selectedMonitorId && <Check className="w-4 h-4 text-[var(--accent-teal)]" />}
                        </button>
                        {monitors.map((monitor) => {
                            const color = monitor.color || '#6B7280'
                            const isSelected = selectedMonitorId === monitor.id
                            const isFlashing = flashingId === monitor.id
                            return (
                                <div
                                    key={monitor.id}
                                    role="button"
                                    tabIndex={0}
                                    onClick={() => {
                                        setLocalMonitorId(monitor.id)
                                        setLiveOutputMonitorId(monitor.id)
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                            e.preventDefault()
                                            setLocalMonitorId(monitor.id)
                                            setLiveOutputMonitorId(monitor.id)
                                        }
                                    }}
                                    className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg border text-left text-sm transition-all cursor-pointer ${
                                        isSelected
                                            ? ''
                                            : 'border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600'
                                    }`}
                                    style={isSelected ? { borderColor: color, backgroundColor: color + '10' } : undefined}
                                >
                                    <div
                                        className="w-4 h-4 rounded-sm flex items-center justify-center flex-shrink-0"
                                        style={{ backgroundColor: color + '30', border: `1.5px solid ${color}` }}
                                    >
                                        <Monitor className="w-3 h-3" style={{ color }} />
                                    </div>
                                    <span className="flex-1 font-medium" style={isSelected ? { color } : undefined}>
                                        {monitor.name}
                                    </span>
                                    <span className="text-xs text-gray-400">
                                        {monitor.width}×{monitor.height}
                                    </span>
                                    {monitor.is_primary && (
                                        <span className="px-1.5 py-0.5 text-[10px] bg-gray-200 dark:bg-gray-700 rounded">
                                            Primary
                                        </span>
                                    )}
                                    <button
                                        onClick={(e) => { e.stopPropagation(); handleIdentify(monitor.id) }}
                                        disabled={isFlashing}
                                        className="p-1.5 bg-[var(--accent-teal)] text-white rounded-lg hover:brightness-110 transition-all shadow-sm"
                                        title={`Identify ${monitor.name}`}
                                    >
                                        <Zap className={`w-3.5 h-3.5 ${isFlashing ? 'animate-pulse' : ''}`} style={{ color }} />
                                    </button>
                                    {isSelected && <Check className="w-4 h-4" style={{ color: 'var(--accent-teal)' }} />}
                                </div>
                            )
                        })}
                    </div>
                ) : (
                    <div className="text-center py-3 text-gray-500">
                        <Monitor className="w-6 h-6 mx-auto mb-1 opacity-50" />
                        <p className="text-xs">
                            {isDesktop ? 'No displays detected' : 'Display detection requires desktop app'}
                        </p>
                        {isDesktop && (
                            <button
                                onClick={detectMonitors}
                                disabled={monitorsLoading}
                                className="mt-1 text-xs text-[var(--accent-teal)] hover:underline"
                            >
                                <RefreshCw className={`w-3 h-3 inline mr-1 ${monitorsLoading ? 'animate-spin' : ''}`} />
                                Detect displays
                            </button>
                        )}
                    </div>
                )}
            </div>

            <OutputLogoSetting />

            {/* NDI Output — the MAIN output's network destination, so it belongs with
                the main output display rather than down with the general preferences. */}
            <div>
                <div className="flex items-center justify-between mb-2">
                    <div>
                        <label className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                            <Radio className="w-4 h-4" />
                            Main Output over NDI
                        </label>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                            Stream the main output over the network, captured from the live output window
                        </p>
                    </div>
                    {ndiAvailable && (
                        ndiRunning ? (
                            <button
                                onClick={ndiStop}
                                disabled={ndiLoading}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm bg-[var(--accent-teal)] text-white rounded-lg hover:brightness-110 disabled:opacity-50"
                            >
                                <RadioTower className="w-3.5 h-3.5" />
                                <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
                                Stop
                            </button>
                        ) : (
                            <button
                                onClick={handleNdiStart}
                                disabled={ndiLoading}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm border border-[var(--accent-teal)] text-[var(--accent-teal)] rounded-lg hover:bg-[var(--accent-teal)]/10 disabled:opacity-50"
                            >
                                <Radio className="w-3.5 h-3.5" />
                                Start NDI
                                {!isPro && (
                                    <span className="ml-1 rounded bg-amber-500 px-1 py-0.5 text-[9px] font-semibold uppercase leading-none text-white">
                                        Pro
                                    </span>
                                )}
                            </button>
                        )
                    )}
                </div>
                {!ndiAvailable && (
                    <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg text-xs text-gray-500 dark:text-gray-400">
                        {!isDesktop ? (
                            <p>NDI output is only available in the desktop app.</p>
                        ) : !ndiSupported ? (
                            // Installing NDI Tools cannot help here, so don't ask
                            // for it: this build has NDI compiled out.
                            <>
                                <p>This build of Selah was made without NDI support.</p>
                                <p className="mt-1">
                                    Releases include it, so this is an unusual build — reinstall from
                                    the standard download.
                                </p>
                            </>
                        ) : (
                            <>
                                <p>NDI runtime not found.</p>
                                <p className="mt-1">Install <a href="https://ndi.video/tools/" target="_blank" rel="noreferrer" className="text-[var(--accent-teal)] hover:underline">NDI Tools</a> and restart Selah.</p>
                            </>
                        )}
                    </div>
                )}
                {ndiAvailable && ndiState && (
                    <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg text-xs text-gray-500 dark:text-gray-400 space-y-1">
                        <div className="flex items-center justify-between">
                            <span>Status</span>
                            <span className={ndiRunning ? 'text-green-600 dark:text-green-400 font-medium' : ''}>
                                {ndiRunning ? 'Streaming' : 'Idle'}
                            </span>
                        </div>
                        {ndiRunning && (
                            <div className="flex items-center justify-between">
                                <span>Source name</span>
                                <span className="font-mono">{ndiState.sourceName}</span>
                            </div>
                        )}
                        {ndiState.error && (
                            <div className="text-red-600 dark:text-red-400">
                                {ndiState.error}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Alternate Output Display — sits with the main output, since it is the
                same kind of setting. */}
            {isDesktop && (
                <div>
                    <div className="flex items-center justify-between mb-3">
                        <div>
                            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                                <Layers className="w-4 h-4" />
                                Alternate Output Display
                            </label>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                A second output alongside the main one, on its own monitor or on the
                                network as an NDI source. Choose the Stage display layout for the
                                people on the platform; it is free on a monitor.
                            </p>
                        </div>
                        {alternate.config.enabled ? (
                            <button
                                onClick={() => void alternate.disable()}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm bg-[var(--accent-indigo)] text-white rounded-lg hover:brightness-110"
                            >
                                <span className="w-1.5 h-1.5 bg-white rounded-full animate-pulse" />
                                Stop
                            </button>
                        ) : (
                            <button
                                onClick={handleAlternateStart}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 text-sm border border-[var(--accent-indigo)] text-[var(--accent-indigo)] rounded-lg hover:bg-[var(--accent-indigo)]/10"
                            >
                                <Layers className="w-3.5 h-3.5" />
                                Enable
                                {!isPro && alternateNeedsPro(alternate.config) && (
                                    <span className="ml-1 rounded bg-amber-500 px-1 py-0.5 text-[9px] font-semibold uppercase leading-none text-white">
                                        Pro
                                    </span>
                                )}
                            </button>
                        )}
                    </div>

                    <div className="space-y-3">
                        {/* Destination — monitors and NDI are peers here, the way
                            other presentation software treats them. */}
                        <div className="flex items-center justify-between gap-3">
                            <label className="text-sm text-gray-600 dark:text-gray-400">Output to</label>
                            <select
                                value={alternate.config.destination.kind === 'ndi'
                                    ? 'ndi'
                                    : `monitor:${alternate.config.destination.monitorId}`}
                                onChange={(e) => {
                                    const value = e.target.value
                                    handleAlternateChange(value === 'ndi'
                                        ? { destination: { kind: 'ndi' } }
                                        : { destination: { kind: 'monitor', monitorId: value.slice('monitor:'.length) } })
                                }}
                                className="w-56 px-2 py-1.5 text-sm rounded-lg border border-[var(--border-default)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]"
                            >
                                <option value="ndi" disabled={!ndiAvailable}>
                                    {ndiAvailable ? 'NDI stream' : 'NDI stream (not installed)'}
                                </option>
                                {monitors.map((monitor, index) => (
                                    <option key={monitor.id} value={`monitor:${monitor.id}`}>
                                        {monitor.name || `Monitor ${index + 1}`}
                                        {monitor.is_primary ? ' (primary)' : ''}
                                    </option>
                                ))}
                            </select>
                        </div>
                        {alternate.config.destination.kind === 'monitor' && alternate.config.destination.monitorId === selectedMonitorId && (
                            <p className="text-xs text-amber-600 dark:text-amber-400">
                                The main output uses this display too, so one will cover the other. Choose a different one.
                            </p>
                        )}

                        {alternate.config.destination.kind === 'ndi' && (
                            <>
                                <div className="flex items-center justify-between gap-3">
                                    <label className="text-sm text-gray-600 dark:text-gray-400">Output format</label>
                                    <select
                                        value={formatLabel(alternate.config.format)}
                                        onChange={(e) => {
                                            const chosen = OUTPUT_FORMATS.find((f) => formatLabel(f) === e.target.value)
                                            if (chosen) alternate.update({ format: chosen })
                                        }}
                                        className="w-56 px-2 py-1.5 text-sm rounded-lg border border-[var(--border-default)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]"
                                    >
                                        {OUTPUT_FORMATS.map((format) => (
                                            <option key={formatLabel(format)} value={formatLabel(format)}>
                                                {formatLabel(format)}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {!isStage && <div className="flex items-center justify-between gap-3">
                                    <div>
                                        <label className="text-sm text-gray-600 dark:text-gray-400">Alpha channel</label>
                                        <p className="text-xs text-gray-500 dark:text-gray-400">
                                            Keep transparency so a switcher can key this over video
                                        </p>
                                    </div>
                                    <select
                                        value={alternate.config.alpha ? 'enabled' : 'disabled'}
                                        onChange={(e) => alternate.update({ alpha: e.target.value === 'enabled' })}
                                        className="w-56 px-2 py-1.5 text-sm rounded-lg border border-[var(--border-default)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]"
                                    >
                                        <option value="enabled">Enabled</option>
                                        <option value="disabled">Disabled</option>
                                    </select>
                                </div>}
                            </>
                        )}

                        {!isStage && <div className="flex items-center justify-between gap-3">
                            <div>
                                <label className="text-sm text-gray-600 dark:text-gray-400">Content</label>
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    {alternate.config.contentSource === 'follow'
                                        ? 'Shows whatever is live on the main output'
                                        : 'Shows only what you send to it, so the two outputs can differ'}
                                </p>
                            </div>
                            <select
                                value={alternate.config.contentSource}
                                onChange={(e) => alternate.update({ contentSource: e.target.value as 'follow' | 'independent' })}
                                className="w-56 px-2 py-1.5 text-sm rounded-lg border border-[var(--border-default)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]"
                            >
                                <option value="follow">Follow main output</option>
                                <option value="independent">Its own content</option>
                            </select>
                        </div>}

                        <div className="flex items-center justify-between gap-3">
                            <div>
                                <label className="text-sm text-gray-600 dark:text-gray-400">Layout</label>
                                <p className="text-xs text-gray-500 dark:text-gray-400">
                                    {isStage
                                        ? 'Shows the words on air, what comes next and the time. The congregation never sees it.'
                                        : alternate.config.layout === 'lower-third'
                                        ? 'Draws every slide as a lower third, whatever the slide itself says'
                                        : "Uses each slide's own layout, like the projector"}
                                </p>
                            </div>
                            <select
                                value={alternate.config.layout}
                                onChange={(e) => handleAlternateChange({ layout: e.target.value as AlternateLayout })}
                                className="w-56 px-2 py-1.5 text-sm rounded-lg border border-[var(--border-default)] bg-[var(--bg-tertiary)] text-[var(--text-primary)]"
                            >
                                <option value="follow">Follow the slide</option>
                                <option value="lower-third">Lower third</option>
                                <option value="stage">Stage display</option>
                            </select>
                        </div>

                        {alternate.config.layout === 'lower-third' && (
                            <div className="flex items-center justify-between gap-3">
                                <div>
                                    <label className="text-sm text-gray-600 dark:text-gray-400">Lower third design</label>
                                    <p className="text-xs text-gray-500 dark:text-gray-400">
                                        {lowerThirdTemplates.length > 0
                                            ? "This output's own styling, whatever is live"
                                            : 'Create a template with the lower-third layout to use it here'}
                                    </p>
                                </div>
                                <select
                                    value={alternate.config.styleTemplateId ?? ''}
                                    onChange={(e) => alternate.update({ styleTemplateId: e.target.value || null })}
                                    disabled={lowerThirdTemplates.length === 0}
                                    className="w-56 px-2 py-1.5 text-sm rounded-lg border border-[var(--border-default)] bg-[var(--bg-tertiary)] text-[var(--text-primary)] disabled:opacity-50"
                                >
                                    <option value="">Default bar</option>
                                    {lowerThirdTemplates.map((template: TemplateItem) => (
                                        <option key={template._id} value={template._id}>{template.name}</option>
                                    ))}
                                </select>
                            </div>
                        )}

                        {alternate.config.destination.kind === 'ndi' && <div className="flex items-center justify-between gap-3">
                            <label className="text-sm text-gray-600 dark:text-gray-400">NDI source name</label>
                            <input
                                value={alternate.config.sourceName}
                                onChange={(e) => alternate.update({ sourceName: e.target.value })}
                                className="w-56 px-2 py-1.5 text-sm rounded-lg border border-[var(--border-default)] bg-[var(--bg-tertiary)] text-[var(--text-primary)] font-mono"
                            />
                        </div>}

                        <div className="p-3 bg-gray-50 dark:bg-gray-800 rounded-lg text-xs text-gray-500 dark:text-gray-400 space-y-1">
                            <div className="flex items-center justify-between">
                                <span>Showing</span>
                                <span className={alternate.slide ? 'text-gray-700 dark:text-gray-300' : ''}>
                                    {isStage ? 'Stage display' : alternate.cleared ? 'Cleared with the main output' : alternate.slide ? (alternate.slide.title || 'Untitled slide') : 'Nothing'}
                                </span>
                            </div>
                            {alternate.config.enabled && alternate.config.destination.kind === 'ndi' && (
                                <div className="flex items-center justify-between">
                                    <span>Frames sent</span>
                                    <span className={alternate.framesSent > 0 ? 'text-green-600 dark:text-green-400 font-medium' : 'text-amber-600 dark:text-amber-400'}>
                                        {alternate.framesSent.toLocaleString()}
                                    </span>
                                </div>
                            )}
                            {alternate.textOnly && (
                                <p className="text-amber-600 dark:text-amber-400">
                                    Text only: this slide's image or video background isn't drawn on
                                    <em> this </em> feed, because it renders its own frames to keep
                                    transparency. Fliers, photos and video do go out over NDI on the
                                    main output above, which captures the live output window — and this
                                    output carries them too if you send it to a monitor.
                                </p>
                            )}
                            {alternate.error && (
                                <div className="text-red-600 dark:text-red-400">{alternate.error}</div>
                            )}
                            {hasOwnContent(alternate.config) && (
                                <p className="pt-1">
                                    Send a slide to this output with the layers button in the queue, or
                                    from the Bible and dictionary panels. Songs and hymns are groups of
                                    slides, so set this output to follow the main one for those.
                                </p>
                            )}
                            <p className="pt-1">
                                {alternate.config.destination.kind === 'monitor'
                                    ? 'On a monitor this output renders exactly like the projector, backgrounds included.'
                                    : 'Over NDI this output draws text only — a monitor carries backgrounds and media.'}
                            </p>
                        </div>
                    </div>
                </div>
            )}
            {/* Font Selection */}
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Default Font
                </label>
                <SettingsSelect
                    value={settings.defaultFont || 'Inter'}
                    onChange={(v) => onUpdate.setDefaultFont(v)}
                >
                    {fonts.map((font) => (
                        <option key={font} value={font} style={{ fontFamily: cssFontStack(font) }}>
                            {font}
                        </option>
                    ))}
                </SettingsSelect>
            </div>

            {/* Lines Per Slide */}
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Lines Per Slide
                </label>
                <input
                    type="range"
                    min="2"
                    max="8"
                    value={settings.slideStyles?.linesPerSlide || 4}
                    onChange={(e) => onUpdate.setLinesPerSlide(parseInt(e.target.value))}
                    className="w-full accent-[var(--accent-teal)]"
                />
                <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mt-1">
                    <span>2</span>
                    <span>{settings.slideStyles?.linesPerSlide || 4} lines</span>
                    <span>8</span>
                </div>
            </div>

            {/* Slide Transition */}
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Slide Transition
                </label>
                <SettingsSelect
                    value={settings.slideTransition ?? 'fade'}
                    onChange={(v) => onUpdate.setSlideTransition(v === 'morph' ? 'morph' : 'fade')}
                >
                    <option value="fade">Fade</option>
                    <option value="morph">Word morph: shared words glide to their new place</option>
                </SettingsSelect>
            </div>

            {/* Transition Duration */}
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Transition Duration
                </label>
                <input
                    type="range"
                    min="0"
                    max="2"
                    step="0.1"
                    value={settings.transitionInterval || 0.7}
                    onChange={(e) => onUpdate.setTransitionInterval(parseFloat(e.target.value))}
                    className="w-full accent-[var(--accent-teal)]"
                />
                <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mt-1">
                    <span>Instant</span>
                    <span>{settings.transitionInterval || 0.7}s</span>
                    <span>2s</span>
                </div>
            </div>

            {/* Animations Toggle */}
            <div className="flex items-center justify-between">
                <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        Enable Animations
                    </label>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                        Show transition animations between slides
                    </p>
                </div>
                <button
                    role="switch"
                    aria-checked={!!(settings.animations)}
                    aria-label="Enable Animations"
                    onClick={() => onUpdate.setAnimations(!settings.animations)}
                    className={`relative w-12 h-6 rounded-full transition-colors ${settings.animations ? 'bg-[var(--accent-teal)]' : 'bg-gray-300 dark:bg-gray-600'}`}
                >
                    <span
                        className="absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform duration-200"
                        style={{ transform: settings.animations ? 'translateX(28px)' : 'translateX(0)' }}
                    />
                </button>
            </div>

        </div>
    )
}

// Live Session Settings Tab — settings that govern a live presentation
// (collaboration mode, live window behavior). Display/monitor/NDI stay in Display.
function LiveSessionSettings({
    settings,
    setAppSettings,
}: {
    settings: AppSettings
    setAppSettings: (s: AppSettings) => void
}) {
    type CollabMode = 'strict' | 'moderated' | 'open'
    const currentMode: CollabMode = settings.defaultCollaborationMode || 'moderated'

    const COLLAB_INFO: Record<CollabMode, { label: string; description: string }> = {
        strict: { label: 'Strict', description: 'Only the operator can advance slides or change the live output.' },
        moderated: { label: 'Review', description: 'Team members can suggest slides; operator approves each one.' },
        open: { label: 'Open', description: 'All team members can advance slides directly.' },
    }

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-1">
                    Live Session
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                    Defaults that apply each time you start a collaborative presentation. You can override these per session.
                </p>
            </div>

            {/* Default Collaboration Mode */}
            <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Default Collaboration Mode
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(Object.keys(COLLAB_INFO) as CollabMode[]).map((mode) => {
                        const info = COLLAB_INFO[mode]
                        const isSelected = currentMode === mode
                        return (
                            <button
                                key={mode}
                                onClick={() => setAppSettings({ ...settings, defaultCollaborationMode: mode })}
                                className={`text-left px-3 py-2.5 rounded-lg border text-xs transition-all ${
                                    isSelected
                                        ? 'border-[var(--accent-teal)] bg-[var(--accent-teal)]/10 text-[var(--text-primary)]'
                                        : 'border-gray-200 dark:border-gray-700 text-[var(--text-secondary)] hover:border-[var(--accent-teal)]/40'
                                }`}
                            >
                                <div className="font-medium flex items-center gap-1.5">
                                    {isSelected && <Check className="w-3.5 h-3.5 text-[var(--accent-teal)]" />}
                                    {info.label}
                                </div>
                                <div className="mt-0.5 text-[10px] text-[var(--text-muted)] leading-snug">
                                    {info.description}
                                </div>
                            </button>
                        )
                    })}
                </div>
                <p className="text-[10px] text-[var(--text-muted)] mt-2">
                    The TopBar shows your selection as soon as you start a session. Operators can change the mode mid-session by clicking the active mode pill.
                </p>
            </div>
        </div>
    )
}

function SettingsSelect({ value, onChange, children }: {
    value: string
    onChange: (value: string) => void
    children: React.ReactNode
}) {
    return (
        <div className="relative">
            <select
                value={value}
                onChange={(e) => onChange(e.target.value)}
                className="w-full pl-3 pr-8 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white appearance-none focus:outline-none focus:ring-2 focus:ring-[var(--accent-teal)] focus:border-transparent cursor-pointer"
            >
                {children}
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none" />
        </div>
    )
}

// Templates Settings Tab
function TemplatesSettings({ onClose }: { onClose: () => void }) {
    const setDefaultTemplate = useAppStore((state) => state.setDefaultTemplate)
    const settings = useAppStore((state) => state.settings)
    const setActiveNavSection = useAppStore((state) => state.setActiveNavSection)
    const { inSession } = useDefaultTemplates()
    const { templates, getTemplatesForSlideType } = useTemplates()

    // Exactly the slide types whose creation path consults
    // `settings.defaultTemplates` (DEFAULT_TEMPLATE_SLOTS, shared with the
    // templates panel, which sets the same defaults from each card).
    const templateCategories = DEFAULT_TEMPLATE_SLOTS.map(({ slot, slideType, label }) => ({ key: slot, slideType, label }))

    const getTemplateName = (templateId: string | null | undefined) => findTemplate(templates, templateId)?.name ?? null

    const getFilteredTemplates = (slideType: SlideType) => {
        if (!templates) return []
        return getTemplatesForSlideType(slideType)
    }

    const browseTemplates = () => {
        setActiveNavSection('templates')
        onClose()
    }

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-1">
                    Default Templates
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                    Every new slide of each kind gets its template automatically. You can also set these from the
                    templates panel, where you can see each one first.
                </p>
                <button
                    type="button"
                    onClick={browseTemplates}
                    className="mt-2 mb-4 text-xs font-semibold text-[var(--accent-teal)] hover:underline"
                >
                    Browse templates →
                </button>
                {inSession && (
                    <p className="mb-4 text-xs text-gray-500 dark:text-gray-400">
                        You're in someone's live session: their defaults come first, and these fill in where they haven't set one.
                    </p>
                )}
            </div>

            <div className="space-y-3">
                {templateCategories.map(({ key, label, slideType }) => {
                    const selectedId = settings.defaultTemplates?.[key] || ''
                    const filteredTemplates = getFilteredTemplates(slideType)

                    return (
                        <div key={key} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                            <div className="min-w-0 flex-1 mr-3">
                                <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                                    {label}
                                </label>
                                <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                    {!selectedId
                                        ? 'Using default background'
                                        : getTemplateName(selectedId)
                                            ? `Using: ${getTemplateName(selectedId)}`
                                            // Set to a template this device can't
                                            // list (offline, made on another
                                            // computer): it read "Using: null".
                                            : "Its template isn't available here, so the default background is used"}
                                </p>
                            </div>
                            <div className="w-48 flex-shrink-0">
                                <SettingsSelect
                                    value={selectedId}
                                    onChange={(v) => setDefaultTemplate(key, v || null)}
                                >
                                    <option value="">Default</option>
                                    {/* Only templates that actually apply to this
                                        slide type. This used to fall back to
                                        listing every template when the filter
                                        matched none, which contradicted the
                                        filter it had just applied and offered
                                        choices that would never be used. */}
                                    {filteredTemplates.map(template => (
                                        <option key={template._id} value={template._id}>
                                            {template.name}
                                        </option>
                                    ))}
                                </SettingsSelect>
                            </div>
                        </div>
                    )
                })}
            </div>

            {templates && templates.length === 0 && (
                <div className="text-center py-6 text-gray-500 dark:text-gray-400">
                    <Palette className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No templates yet.</p>
                    <p className="text-xs mt-1">Create templates from the slide panel to see them here.</p>
                </div>
            )}
        </div>
    )
}

// Bible Settings Tab
const REF_COLOR_PRESETS = [
    '#f59e0b', // amber
    '#0d9488', // teal
    '#3b82f6', // blue
    '#ef4444', // red
]

function BibleSettings({
    settings,
    onUpdate,
}: {
    settings: AppSettings
    onUpdate: {
        setDefaultBibleVersion: (version: string) => void
        setFootnotes: (footnotes: boolean) => void
        setVerseRefPosition: (position: 'top' | 'bottom') => void
        setVerseRefColor: (color: string | undefined) => void
        setVerseRefBold: (bold: boolean) => void
        setVerseRefItalic: (italic: boolean) => void
        setVerseRefUnderline: (underline: boolean) => void
        setVerseRefSizePercent: (percent: number) => void
    }
}) {
    const currentRefPos: 'top' | 'bottom' = settings.slideStyles?.verseRefPosition ?? 'bottom'
    const refColor: string | undefined = settings.slideStyles?.verseRefColor
    const refBold: boolean = settings.slideStyles?.verseRefBold ?? false
    const refItalic: boolean = settings.slideStyles?.verseRefItalic ?? false
    const refUnderline: boolean = settings.slideStyles?.verseRefUnderline ?? false
    const refSizePercent: number = settings.slideStyles?.verseRefSizePercent ?? 100

    return (
        <div className="space-y-6">
            {/* Footnotes Toggle */}
            <div className="flex items-center justify-between">
                <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        Show Footnotes
                    </label>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                        Display footnote references in scripture
                    </p>
                </div>
                <button
                    role="switch"
                    aria-checked={!!(settings.footnotes)}
                    aria-label="Show Footnotes"
                    onClick={() => onUpdate.setFootnotes(!settings.footnotes)}
                    className={`relative w-12 h-6 rounded-full transition-colors ${settings.footnotes ? 'bg-[var(--accent-teal)]' : 'bg-gray-300 dark:bg-gray-600'}`}
                >
                    <span
                        className="absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform duration-200"
                        style={{ transform: settings.footnotes ? 'translateX(28px)' : 'translateX(0)' }}
                    />
                </button>
            </div>

            {/* Verse reference position — applies to every bible slide unless explicitly overridden */}
            <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Verse Reference Position
                </label>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 mb-3">
                    Default position of the verse reference (e.g. "John 11:32 · KJV") for all bible slides.
                    Individual slides can override this in the slide editor.
                </p>
                <div className="inline-flex bg-gray-100 dark:bg-gray-800 rounded-lg p-0.5">
                    <button
                        onClick={() => onUpdate.setVerseRefPosition('top')}
                        className={`px-4 py-1.5 text-xs font-medium rounded transition-colors ${
                            currentRefPos === 'top'
                                ? 'bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-white'
                                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700/50'
                        }`}
                    >
                        Above the verse
                    </button>
                    <button
                        onClick={() => onUpdate.setVerseRefPosition('bottom')}
                        className={`px-4 py-1.5 text-xs font-medium rounded transition-colors ${
                            currentRefPos === 'bottom'
                                ? 'bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-white'
                                : 'text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700/50'
                        }`}
                    >
                        Below the verse
                    </button>
                </div>
            </div>

            {/* Verse reference style — color/weight/style/underline/size, applies to every
                bible slide unless explicitly overridden in the slide editor. */}
            <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Verse Reference Style
                </label>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 mb-3">
                    Color, weight, and size of the verse reference caption for all bible slides.
                    Individual slides can override this in the slide editor.
                </p>
                <div className="flex items-center gap-3 flex-wrap">
                    {/* Color */}
                    <div className="flex items-center gap-1.5">
                        <button
                            onClick={() => onUpdate.setVerseRefColor(undefined)}
                            title="Default"
                            className={`w-6 h-6 rounded-full bg-white/85 transition-all ${refColor === undefined ? 'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-gray-900 ring-gray-400 scale-110' : 'hover:scale-105'
                                }`}
                        />
                        {REF_COLOR_PRESETS.map((color) => (
                            <button
                                key={color}
                                onClick={() => onUpdate.setVerseRefColor(color)}
                                title={color}
                                className={`w-6 h-6 rounded-full transition-all ${refColor === color ? 'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-gray-900' : 'hover:scale-105'
                                    }`}
                                style={{ backgroundColor: color, ...(refColor === color ? { boxShadow: `0 0 0 2px ${color}` } : {}) }}
                            />
                        ))}
                        <input
                            type="color"
                            value={refColor && refColor.startsWith('#') ? refColor : '#ffffff'}
                            onChange={(e) => onUpdate.setVerseRefColor(e.target.value)}
                            title="Custom color"
                            className="w-6 h-6 rounded-full border-0 cursor-pointer"
                        />
                    </div>

                    <div className="w-px h-6 bg-gray-300 dark:bg-gray-600" />

                    {/* Bold / Italic / Underline */}
                    <div className="flex items-center gap-1">
                        <button
                            onClick={() => onUpdate.setVerseRefBold(!refBold)}
                            title="Bold"
                            className={`p-1.5 rounded transition-colors ${refBold ? 'bg-[var(--accent-teal)]/15 text-[var(--accent-teal)]' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700'}`}
                        >
                            <Bold className="w-4 h-4" />
                        </button>
                        <button
                            onClick={() => onUpdate.setVerseRefItalic(!refItalic)}
                            title="Italic"
                            className={`p-1.5 rounded transition-colors ${refItalic ? 'bg-[var(--accent-teal)]/15 text-[var(--accent-teal)]' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700'}`}
                        >
                            <Italic className="w-4 h-4" />
                        </button>
                        <button
                            onClick={() => onUpdate.setVerseRefUnderline(!refUnderline)}
                            title="Underline"
                            className={`p-1.5 rounded transition-colors ${refUnderline ? 'bg-[var(--accent-teal)]/15 text-[var(--accent-teal)]' : 'text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700'}`}
                        >
                            <Underline className="w-4 h-4" />
                        </button>
                    </div>

                    <div className="w-px h-6 bg-gray-300 dark:bg-gray-600" />

                    {/* Size */}
                    <div className="flex items-center gap-1">
                        <button
                            onClick={() => onUpdate.setVerseRefSizePercent(Math.max(50, refSizePercent - 10))}
                            className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500"
                            title="Smaller"
                        >
                            <ZoomOut className="w-4 h-4" />
                        </button>
                        <span className="text-xs font-mono text-gray-600 dark:text-gray-400 w-10 text-center">
                            {refSizePercent}%
                        </span>
                        <button
                            onClick={() => onUpdate.setVerseRefSizePercent(Math.min(200, refSizePercent + 10))}
                            className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500"
                            title="Larger"
                        >
                            <ZoomIn className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Bible Version Settings */}
            <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                <BibleVersionSettings />
            </div>
        </div>
    )
}

// Profile Settings Tab
// Plan & Billing Tab — shows the user's current plan/trial/subscription and the
// actions to upgrade, manage (Paystack-hosted), or redeem a code. All data comes
// from useEntitlements(); there's no billing state local to this component.
function BillingSettings() {
    const {
        isPro,
        isTrial,
        trialDaysLeft,
        inGrace,
        expiresAt,
        status,
        startProCheckout,
        manageSubscription,
        redeemComp,
        validatePromo,
    } = useEntitlements()

    const [busy, setBusy] = useState<null | 'checkout' | 'manage'>(null)
    const [error, setError] = useState<string | null>(null)

    const [showPromo, setShowPromo] = useState(false)
    const [code, setCode] = useState('')
    const [checking, setChecking] = useState(false)
    const [promo, setPromo] = useState<PromoValidation | null>(null)

    const planLabel = isTrial ? 'Pro — Free trial' : isPro ? 'Pro' : 'Free'
    const badgeTone = isTrial
        ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
        : isPro
          ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400'
          : 'bg-gray-400/15 text-gray-600 dark:text-gray-300'

    const fmtDate = (iso: string | null) =>
        iso
            ? new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
            : '—'

    // What the "when does it end" row means depends on the plan.
    const periodRow = isTrial
        ? { label: 'Trial ends', value: `${fmtDate(expiresAt)}${trialDaysLeft !== null ? ` (${trialDaysLeft} day${trialDaysLeft === 1 ? '' : 's'} left)` : ''}` }
        : isPro
          ? { label: status === 'non-renewing' ? 'Access until' : 'Renews on', value: fmtDate(expiresAt) }
          : null

    async function checkout() {
        setBusy('checkout')
        setError(null)
        try {
            await startProCheckout(promo?.valid && promo.kind === 'discount' ? code.trim() : undefined)
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not open checkout')
        } finally {
            setBusy(null)
        }
    }

    async function manage() {
        setBusy('manage')
        setError(null)
        try {
            await manageSubscription()
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not open the manage page')
        } finally {
            setBusy(null)
        }
    }

    async function applyPromo() {
        const trimmed = code.trim()
        if (!trimmed) return
        setChecking(true)
        setError(null)
        try {
            setPromo(await validatePromo(trimmed))
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not check that code')
        } finally {
            setChecking(false)
        }
    }

    async function redeem() {
        setBusy('checkout')
        setError(null)
        try {
            await redeemComp(code.trim())
            setPromo(null)
            setCode('')
            setShowPromo(false)
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Could not redeem that code')
        } finally {
            setBusy(null)
        }
    }

    const isComp = promo?.valid && promo.kind === 'comp'

    return (
        <div className="space-y-5">
            {/* Current plan */}
            <div className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800 space-y-3">
                <div className="flex items-center justify-between">
                    <span className="text-sm text-[var(--text-muted)]">Current plan</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeTone}`}>
                        {planLabel}
                    </span>
                </div>
                <dl className="text-sm space-y-2">
                    {periodRow && (
                        <div className="flex justify-between border-t border-gray-100 dark:border-gray-700 pt-2">
                            <dt className="text-[var(--text-muted)]">{periodRow.label}</dt>
                            <dd className="font-medium">{periodRow.value}</dd>
                        </div>
                    )}
                    {isPro && !isTrial && (
                        <div className="flex justify-between border-t border-gray-100 dark:border-gray-700 pt-2">
                            <dt className="text-[var(--text-muted)]">Status</dt>
                            <dd className="font-medium capitalize">{status.replace('_', ' ')}</dd>
                        </div>
                    )}
                </dl>
                {inGrace && (
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                        Your subscription has expired but Pro is still active during the offline grace window. Reconnect to renew.
                    </p>
                )}
                {!isPro && (
                    <p className="text-xs text-[var(--text-muted)]">
                        You’re on the Free plan. Sermon sessions are capped at 40 minutes, teams at 2 members, and NDI output is off.
                    </p>
                )}
            </div>

            {/* Primary actions */}
            <div className="flex flex-wrap gap-2">
                {!isPro || isTrial ? (
                    <button
                        onClick={checkout}
                        disabled={busy !== null}
                        className="flex items-center gap-2 rounded-lg bg-[var(--accent-teal)] px-4 py-2 text-sm font-semibold text-white hover:brightness-110 disabled:opacity-60"
                    >
                        <Zap className="w-4 h-4" />
                        {busy === 'checkout' ? 'Opening…' : 'Upgrade to Pro'}
                    </button>
                ) : null}
                {isPro && !isTrial && (
                    <button
                        onClick={manage}
                        disabled={busy !== null}
                        className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-60 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
                    >
                        {busy === 'manage' ? 'Opening…' : 'Manage subscription'}
                    </button>
                )}
            </div>

            {/* Promo / comp code */}
            {showPromo ? (
                <div className="space-y-2">
                    <div className="flex gap-2">
                        <input
                            value={code}
                            onChange={(e) => {
                                setCode(e.target.value)
                                setPromo(null)
                            }}
                            onKeyDown={(e) => e.key === 'Enter' && applyPromo()}
                            placeholder="Promo code"
                            className="min-w-0 flex-1 rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-sm uppercase tracking-wide text-gray-800 placeholder:normal-case placeholder:tracking-normal dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
                        />
                        <button
                            onClick={applyPromo}
                            disabled={checking || !code.trim()}
                            className="rounded-md bg-gray-200 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-300 disabled:opacity-60 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600"
                        >
                            {checking ? '…' : 'Apply'}
                        </button>
                    </div>
                    {promo &&
                        (promo.valid ? (
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-xs text-green-600 dark:text-green-400">
                                    {promo.kind === 'comp'
                                        ? `Free Pro for ${promo.compDays} days${promo.description ? ` — ${promo.description}` : ''}`
                                        : `Discount applied${promo.introCycles ? ` for ${promo.introCycles} billing cycles` : ''}${promo.description ? ` — ${promo.description}` : ''}`}
                                </p>
                                <button
                                    onClick={isComp ? redeem : checkout}
                                    disabled={busy !== null}
                                    className="whitespace-nowrap rounded-md bg-[var(--accent-teal)] px-3 py-1.5 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-60"
                                >
                                    {busy ? 'Working…' : isComp ? `Activate ${promo.compDays ?? ''} days` : 'Upgrade with discount'}
                                </button>
                            </div>
                        ) : (
                            <p className="text-xs text-red-600 dark:text-red-400">{promo.reason}</p>
                        ))}
                </div>
            ) : (
                <button
                    onClick={() => setShowPromo(true)}
                    className="text-xs font-medium text-[var(--accent-teal)] underline-offset-2 hover:underline"
                >
                    Have a promo code?
                </button>
            )}

            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
        </div>
    )
}

function ProfileSettings() {
    const { currentUser } = useUserRole()
    return (
        <div className="space-y-4">
            <div className="p-4 rounded-lg bg-gray-50 dark:bg-gray-800 text-sm text-gray-700 dark:text-gray-300">
                Profile settings (name, email, avatar, password) are managed through your Clerk account.
            </div>
            {currentUser && (
                <dl className="text-sm space-y-2">
                    <div className="flex justify-between border-b border-gray-100 dark:border-gray-700 pb-2">
                        <dt className="text-[var(--text-muted)]">Name</dt>
                        <dd className="font-medium">{currentUser.fullname || '—'}</dd>
                    </div>
                    <div className="flex justify-between border-b border-gray-100 dark:border-gray-700 pb-2">
                        <dt className="text-[var(--text-muted)]">Email</dt>
                        <dd className="font-medium">{currentUser.email || '—'}</dd>
                    </div>
                    <div className="flex justify-between pb-1">
                        <dt className="text-[var(--text-muted)]">Role</dt>
                        <dd className="font-medium capitalize">{currentUser.role || '—'}</dd>
                    </div>
                </dl>
            )}
            <p className="text-xs text-[var(--text-muted)]">
                To change your name, email, or password, use the sign-out menu in the top bar and visit your Clerk account settings.
            </p>
        </div>
    )
}

// Storage Settings Tab
function StorageSettings() {
    const { confirm: askConfirm, ConfirmDialog } = useConfirmDialog()
    // Calculate localStorage usage once, on mount
    const [storageUsed] = useState(() => {
        let total = 0
        for (const key in localStorage) {
            if (Object.prototype.hasOwnProperty.call(localStorage, key)) {
                total += localStorage[key].length * 2 // UTF-16 = 2 bytes per char
            }
        }
        return total
    })

    const formatBytes = (bytes: number) => {
        if (bytes < 1024) return bytes + ' B'
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB'
        return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
    }

    const clearCache = async () => {
        if (await askConfirm({
            title: 'Clear local cache?',
            message: 'This will not delete your saved slides.',
            type: 'warning',
            confirmText: 'Clear cache',
        })) {
            // Clear specific cache keys while preserving important data
            const preserveKeys = ['selah_library_slides', 'app-storage']
            for (const key in localStorage) {
                if (!preserveKeys.includes(key)) {
                    localStorage.removeItem(key)
                }
            }
            window.location.reload()
        }
    }

    return (
        <div className="space-y-6">
            <ConfirmDialog />
            <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div className="flex justify-between items-center mb-2">
                    <span className="text-sm text-gray-600 dark:text-gray-400">Local Storage Used</span>
                    <span className="text-sm font-medium text-gray-900 dark:text-white">
                        {formatBytes(storageUsed)}
                    </span>
                </div>
                <div className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-[var(--accent-teal)] rounded-full transition-all shadow-sm"
                        style={{ width: `${Math.min((storageUsed / (5 * 1024 * 1024)) * 100, 100)}%` }}
                    />
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    ~5 MB typical browser limit
                </p>
            </div>

            <button
                onClick={clearCache}
                className="w-full px-4 py-2 text-sm font-medium text-red-600 border border-red-300 rounded-lg hover:bg-red-50 dark:border-red-800 dark:hover:bg-red-900/20"
            >
                Clear Cache
            </button>
        </div>
    )
}

// Shortcuts Settings Tab
/**
 * Dictation — the only *system-wide* binding Selah registers, which is why it
 * lives at the top of the Shortcuts tab rather than under Sermon Listener. The
 * list below it is in-app only and needs no configuration.
 *
 * This panel deliberately does not call `useDictation`: that hook owns the
 * hotkey registration and the event listener, and a second instance would run a
 * second dictation session on every keypress. It edits settings and reads back
 * what is actually registered, which is also the more useful thing to show —
 * "this is bound right now" answers the question an operator opens this panel
 * with.
 */
function DictationSettings() {
    const settings = useAppStore((state) => state.settings)
    const setAppSettings = useAppStore((state) => state.setAppSettings)
    const dictation = settings.dictation
    const enabled = Boolean(dictation?.enabled)
    const hotkey = dictation?.hotkey || DEFAULT_DICTATION_HOTKEY
    const mode = dictation?.mode ?? 'push-to-talk'

    const [recording, setRecording] = useState(false)
    // Derived to null while disabled rather than cleared in the effect: a
    // synchronous setState in an effect body cascades a render, and there is
    // nothing to show when the feature is off.
    const [registeredAccelerator, setRegisteredAccelerator] = useState<string | null>(null)
    const registered = enabled ? registeredAccelerator : null

    // Only models already on disk. Downloading is the Sermon Listener panel's
    // job — duplicating that UI here would give the operator two places to
    // manage one set of files, and two progress bars for one download.
    const [installedModels, setInstalledModels] = useState<NativeModelStatus[]>([])
    const {
        devices: micDevices,
        isLoading: isLoadingDevices,
        refresh: refreshDevices,
    } = useAudioDevices()

    const sermonModel = settings.sermonListener?.whisperModel
    const sermonMic = settings.sermonListener?.selectedMicrophoneId

    const update = useCallback(
        (patch: Partial<NonNullable<typeof dictation>>) => {
            setAppSettings({ ...settings, dictation: { ...dictation, ...patch } })
        },
        [dictation, setAppSettings, settings],
    )

    // Read back what the OS actually accepted. The registration is asynchronous
    // and can fail (another app owns the combination), so the setting alone is
    // not evidence the key works.
    useEffect(() => {
        if (!enabled) return
        let cancelled = false
        const timer = setTimeout(() => {
            void listGlobalShortcuts().then((bound) => {
                if (cancelled) return
                const entry = bound.find((binding) => binding.action.startsWith('dictation.'))
                setRegisteredAccelerator(entry?.accelerator ?? null)
            })
        }, 250) // let the Dashboard's useDictation apply the change first
        return () => {
            cancelled = true
            clearTimeout(timer)
        }
    }, [enabled, hotkey, mode])

    useEffect(() => {
        if (!enabled) return
        let cancelled = false
        void listNativeModels().then((models) => {
            if (cancelled) return
            setInstalledModels(models.filter((model) => model.is_downloaded))
        })
        return () => {
            cancelled = true
        }
    }, [enabled])

    // Build a Tauri accelerator from a real keypress. `CommandOrControl` rather
    // than the literal key pressed, so a binding chosen on a Mac still works on
    // the Windows machine in the next church.
    const captureHotkey = useCallback(
        (event: React.KeyboardEvent<HTMLButtonElement>) => {
            if (!recording) return
            event.preventDefault()

            const code = event.code
            // A modifier on its own is the operator still reaching for the combo.
            if (/^(Control|Shift|Alt|Meta)(Left|Right)$/.test(code)) return

            // fn / Globe never arrives as a modifier, and on most keyboards
            // never arrives at all: it is not in the USB HID spec, Apple
            // reports it through a vendor usage macOS honours only from its own
            // devices, and third-party keyboards handle it in firmware and send
            // nothing. Without this the recorder looks broken — the operator
            // presses a key and the box goes on saying "Press keys…".
            // (Handy documents the same limitation in its 8282c40.)
            if (code === 'Fn' || code === 'FnLock') {
                toast.error('fn cannot be used in a shortcut', {
                    description:
                        'Most keyboards never send it, so it would work on this Mac and nowhere else. Use Cmd, Ctrl, Alt or Shift.',
                })
                return
            }

            if (code === 'Escape') {
                setRecording(false)
                return
            }

            const parts: string[] = []
            if (event.metaKey || event.ctrlKey) parts.push('CommandOrControl')
            if (event.altKey) parts.push('Alt')
            if (event.shiftKey) parts.push('Shift')

            let key = code
            if (code.startsWith('Key')) key = code.slice(3)
            else if (code.startsWith('Digit')) key = code.slice(5)
            else if (code.startsWith('Arrow')) key = code.slice(5)
            else if (code.startsWith('Numpad')) key = `num${code.slice(6).toLowerCase()}`

            // A bare letter registered system-wide would swallow that key in
            // every application on the machine.
            if (parts.length === 0) {
                toast.error('Add a modifier', {
                    description: 'A global hotkey needs Cmd, Ctrl, Alt or Shift.',
                })
                return
            }

            parts.push(key)
            update({ hotkey: parts.join('+') })
            setRecording(false)
        },
        [recording, update],
    )

    if (!isDesktop()) return null

    const conflicted = enabled && registered !== null && registered !== hotkey
    const unregistered = enabled && registered === null

    return (
        <div className="space-y-4 pb-5 mb-5 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between">
                <div>
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        Dictation
                    </label>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                        Hold a key and speak — the text lands in whichever Selah field has focus.
                        Runs on the offline engine, so nothing leaves this machine.
                    </p>
                </div>
                <button
                    role="switch"
                    aria-checked={!!(enabled)}
                    aria-label="Dictation"
                    onClick={() => update({ enabled: !enabled })}
                    className={`relative w-12 h-6 rounded-full shrink-0 transition-colors ${enabled ? 'bg-[var(--accent-teal)]' : 'bg-gray-300 dark:bg-gray-600'}`}
                >
                    <span
                        className="absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform duration-200"
                        style={{ transform: enabled ? 'translateX(28px)' : 'translateX(0)' }}
                    />
                </button>
            </div>

            {enabled && (
                <>
                    <div className="flex items-center justify-between gap-4">
                        <label className="text-sm text-gray-700 dark:text-gray-300">Hotkey</label>
                        <button
                            onClick={() => setRecording(true)}
                            onKeyDown={captureHotkey}
                            onBlur={() => setRecording(false)}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                                recording
                                    ? 'border-[var(--accent-teal)] bg-[var(--accent-teal)]/10 text-[var(--accent-teal)]'
                                    : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300'
                            }`}
                        >
                            {recording ? 'Press keys…' : hotkey}
                        </button>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <label className="text-sm text-gray-700 dark:text-gray-300">Mode</label>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                {mode === 'push-to-talk'
                                    ? 'Records only while held — the mic cannot be left open.'
                                    : 'Press once to start, again to stop.'}
                            </p>
                        </div>
                        <div className="w-44 shrink-0">
                            <SettingsSelect
                                value={mode}
                                onChange={(value) =>
                                    update({ mode: value as 'push-to-talk' | 'toggle' })
                                }
                            >
                                <option value="push-to-talk">Hold to talk</option>
                                <option value="toggle">Toggle</option>
                            </SettingsSelect>
                        </div>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <label className="text-sm text-gray-700 dark:text-gray-300">
                                Microphone
                            </label>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                Dictation is usually a headset, not the room mic the service uses.
                            </p>
                        </div>
                        <div className="w-56 shrink-0 flex items-center gap-1.5">
                            <div className="flex-1">
                                <SettingsSelect
                                    value={dictation?.selectedMicrophoneId ?? ''}
                                    onChange={(value) => {
                                        // Persist the label alongside the id: device ids are
                                        // reassigned across reboots and replugs, and the label
                                        // is what lets the same interface be found again.
                                        const device = micDevices.find((entry) => entry.id === value)
                                        if (device) saveSelectedDeviceLabel(device.label)
                                        update({ selectedMicrophoneId: value || undefined })
                                    }}
                                >
                                    <option value="">
                                        {sermonMic
                                            ? 'Same as Sermon Listener'
                                            : 'System default'}
                                    </option>
                                    {micDevices.map((device) => (
                                        <option key={device.id} value={device.id}>
                                            {device.label}
                                            {device.isDefault ? ' (Default)' : ''}
                                        </option>
                                    ))}
                                </SettingsSelect>
                            </div>
                            <button
                                type="button"
                                onClick={refreshDevices}
                                disabled={isLoadingDevices}
                                title="Refresh devices"
                                className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                            >
                                <RefreshCw
                                    className={`w-3.5 h-3.5 ${isLoadingDevices ? 'animate-spin' : ''}`}
                                />
                            </button>
                        </div>
                    </div>

                    <div className="flex items-center justify-between gap-4">
                        <div>
                            <label className="text-sm text-gray-700 dark:text-gray-300">Model</label>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                A smaller model returns text sooner, which matters more here than
                                in a sermon transcript — you are watching a cursor while it thinks.
                            </p>
                        </div>
                        <div className="w-56 shrink-0">
                            <SettingsSelect
                                value={dictation?.model ?? ''}
                                onChange={(value) => update({ model: value || undefined })}
                            >
                                <option value="">Same as Sermon Listener</option>
                                {installedModels.map((model) => (
                                    <option key={model.id} value={model.id}>
                                        {model.name} · {formatModelSize(model.size_bytes)}
                                    </option>
                                ))}
                            </SettingsSelect>
                        </div>
                    </div>

                    {/* Only one model is resident at a time, so a dictation model
                        that differs from the listener's costs a load on the first
                        use after either one runs. Worth saying out loud — the
                        symptom is a slow first dictation, which otherwise reads as
                        the feature being sluggish. */}
                    {dictation?.model && sermonModel && dictation.model !== sermonModel && (
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                            This differs from the Sermon Listener model, so the first dictation
                            after a listening session has to load it — expect a pause.
                        </p>
                    )}

                    {enabled && installedModels.length === 0 && (
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                            No other models are downloaded. Add one under Sermon Listener to choose
                            a faster model for dictation.
                        </p>
                    )}

                    {conflicted && (
                        <p className="text-xs text-amber-600 dark:text-amber-400">
                            {hotkey} was refused — another application owns it. Currently bound to{' '}
                            {registered}.
                        </p>
                    )}
                    {unregistered && (
                        <p className="text-xs text-amber-600 dark:text-amber-400">
                            {hotkey} could not be registered. Another application is probably using
                            it — try a different combination.
                        </p>
                    )}

                    <p className="text-xs text-gray-500 dark:text-gray-400">
                        Dictation and Sermon Listener share one microphone and one model, so
                        dictation is unavailable while the listener is running.
                    </p>
                </>
            )}
        </div>
    )
}

function ShortcutsSettings() {
    const shortcuts = [
        { keys: ['⌘', 'K'], description: 'Command palette' },
        { keys: ['⌘', '/'], description: 'Focus quick actions search' },
        { keys: ['⌘', 'Z'], description: 'Undo last action' },
        { keys: ['⌘', 'Y'], description: 'Redo last action' },
        { keys: ['⌘', 'P'], description: 'Promote slide to live' },
        { keys: ['⌘', ','], description: 'Open settings' },
        { keys: ['?'], description: 'Show keyboard shortcuts' },
        { keys: ['↑', '↓'], description: 'Navigate slides' },
        { keys: ['B'], description: 'Clear the output (and bring it back)' },
        { keys: ['Esc'], description: 'Close modals' },
        { keys: ['N', 'P'], description: 'Next / previous verse (bible slide)' },
        { keys: ['0-9'], description: 'Go to verse on the live bible slide' },
        { keys: ['`'], description: 'Edit reference — book · chapter · verse' },
        { keys: ['V'], description: 'Bible version picker — then press its number' },
    ]

    return (
        <div className="space-y-4">
            <DictationSettings />

            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                Keyboard shortcuts for faster navigation.
            </p>

            {shortcuts.map((shortcut, index) => (
                <div
                    key={index}
                    className="flex items-center justify-between py-2 border-b border-gray-100 dark:border-gray-800 last:border-0"
                >
                    <span className="text-sm text-gray-700 dark:text-gray-300">
                        {shortcut.description}
                    </span>
                    <div className="flex gap-1">
                        {shortcut.keys.map((key, keyIndex) => (
                            <kbd
                                key={keyIndex}
                                className="px-2 py-1 text-xs font-medium text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-700"
                            >
                                {key}
                            </kbd>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    )
}

// Updates panel — desktop app only.  Tells the user what version they're
// running, lets them check on demand, and surfaces any update errors.
function UpdatesSettings() {
    const { state, message, available, install, runCheck } = useAppUpdater()

    // The desk app; the phone app (Tauri on Android/iOS) has none of its settings.
    const isDesktop = isDesktopApp()

    // The old `window.__TAURI__.metadata.version` path isn't populated in
    // Tauri v2, so it always fell through to the hardcoded "0.1.0". Read the
    // real bundle version from the plugin API instead (same source App.tsx
    // uses), falling back to the package version only if that call fails.
    const [appVersion, setAppVersion] = useState('0.1.0')
    useEffect(() => {
        if (!isDesktop) return
        getVersion().then(setAppVersion).catch(() => {
            // Leave the fallback in place — version is informational only.
        })
    }, [isDesktop])

    if (!isDesktop) {
        return (
            <div className="p-4 bg-gray-50 dark:bg-gray-800 rounded-lg text-sm text-gray-600 dark:text-gray-400">
                Auto-updates are only available in the desktop app.
            </div>
        )
    }

    const buttonLabel =
        state === 'checking' ? 'Checking\u2026'
        : state === 'installing' ? 'Installing\u2026'
        : 'Check for updates'

    const isBusy = state === 'checking' || state === 'installing'

    return (
        <div className="space-y-4">
            <div>
                <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-1">App Updates</h3>

            </div>

            <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div>
                    <div className="text-sm font-medium text-gray-900 dark:text-white">Current version</div>
                    <div className="text-xs text-gray-500 dark:text-gray-400 font-mono">v{appVersion}</div>
                </div>
                <button
                    onClick={runCheck}
                    disabled={isBusy}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-sm border border-[var(--accent-teal)] text-[var(--accent-teal)] rounded-lg hover:bg-[var(--accent-teal)]/10 disabled:opacity-50"
                >
                    <RefreshCw className={`w-3.5 h-3.5 ${state === 'checking' ? 'animate-spin' : ''}`} />
                    {buttonLabel}
                </button>
            </div>

            {state === 'up_to_date' && message && (
                <div className="flex items-start gap-2 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg text-sm text-green-800 dark:text-green-200">
                    <Check className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>{message}</span>
                </div>
            )}

            {available && (
                <div className="flex items-start justify-between gap-3 p-3 bg-[var(--accent-teal)]/10 border border-[var(--accent-teal)]/30 rounded-lg">
                    <div className="min-w-0">
                        <div className="text-sm font-medium text-[var(--text-primary)]">
                            Selah {available.version} is available
                        </div>
                        <div className="text-xs text-[var(--text-muted)] mt-0.5">
                            Selah closes and reopens to install.
                        </div>
                    </div>
                    <button
                        onClick={() => void install()}
                        disabled={isBusy}
                        className="flex-shrink-0 px-3 py-1.5 text-sm font-semibold text-white bg-[var(--accent-teal)] rounded-lg hover:brightness-110 disabled:opacity-50"
                    >
                        {state === 'installing' ? 'Installing\u2026' : 'Install and restart'}
                    </button>
                </div>
            )}

            {state === 'error' && message && (
                <div className="flex items-start gap-2 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-800 dark:text-red-200">
                    <span>{message}</span>
                </div>
            )}
        </div>
    )
}

