import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { Emitter, EventType } from 'mitt'
import type {
    Slide,
    Schedule,
    Alert,
    BackgroundVideo,
    AppSettings,
    SessionDefaultTemplates,
    HeardVerse,
    SlideStyle,
    Advert,
    BibleVersion,
    SettingsTab,
} from '../types'
import { DEFAULT_ALTERNATE_OUTPUT, type AlternateOutputConfig } from '../types/alternateOutput'
import type { SpeakerTimer } from '../lib/stage/speakerTimer'
import type { StageScene } from '../lib/stage/stageScene'
import { bibleVersionObjects } from '../types'
import { DEFAULT_BACKGROUNDS, RETIRED_DEFAULT_PHOTOS } from '../constants/backgrounds'
import type { NavSection, SplitPanelMode } from '../types/studio'
import { readStoredTheme, storeTheme } from '../utils/theme'
import { startCountdown } from '../utils/countdown'

// UI State types
export type QuickActionsPage = '' | 'bible' | 'search-bible' | 'hymn' | 'song' | 'dictionary' | 'media' | 'youtube' | 'vimeo' | 'library' | 'templates' | 'alert' | 'countdown'

export interface ModalState {
    settings: boolean
    shortcuts: boolean
    editor: boolean
    mediaPicker: boolean
    templateBrowser: boolean
    alertModal: boolean
    countdownModal: boolean
    libraryPanel: boolean
    scheduleModal: boolean
    lowerThirdEditor: boolean
    externalVideo: boolean
    pptxImport: boolean
    serviceCheck: boolean
    guide: boolean
}

/** One step of the live arrangement, for the operator's position chips. */
export interface SongTrackingStep {
    stepIndex: number
    sectionId: string
    label: string
    /** Live slide this section maps to, if the song is on the output. */
    slideId: string | null
}

/** Live status of the predictive song-lyric tracker, for the operator UI. */
export interface SongTrackingStatus {
    songId: string | null
    songTitle: string | null
    phase: 'idle' | 'searching' | 'tracking' | 'lost'
    confidence: number
    /** Section currently shown / led-to on the projector. */
    displaySectionId: string | null
    /** Arrangement step currently shown. Distinct from `displaySectionId` when a
     *  section repeats — `['v1','c1','v2','c1']` has one chorus section at two
     *  steps, and only the step says which one we're on. */
    displayStepIndex: number | null
    /** Section we believe the singer is actually on. */
    singerSectionId: string | null
    /** Arrangement step we believe the singer is actually on. */
    singerStepIndex: number | null
    /** Human label of where we believe the singer is, e.g. "Chorus". */
    singerLabel: string | null
    /** The expanded arrangement (stable per song) for position chips. */
    arrangement: SongTrackingStep[]
    /** Whether the tracked song is being sung right now — a line of it heard
     *  sung within the last few seconds, not merely the tracker holding on. */
    singing: boolean
    /** When (ms since epoch) the current stretch of singing began, or null
     *  before any. Moves only when singing starts again after a gap. */
    singingSince: number | null
    /** Why the tracker's latest decision left the slide on air as it was,
     *  when that's worth telling the operator; null otherwise. */
    held: 'something-else-on-air' | 'step-has-no-slide' | null
}

export interface SongTrackingState {
    /** Master opt-in — the tracker never moves the live slide unless true. */
    enabled: boolean
    /** Temporarily freeze auto-advance without losing tracking. */
    locked: boolean
    /** Auto-identify a song from the library and pull it up when singing starts
     *  and no song is displayed (the "Searching" phase). */
    autoDetect: boolean
    /** When auto-detect finds no library match, look the song up online
     *  (LLM-identify → LRCLIB) and import it. Off by default; needs an LLM
     *  configured; carries a copyright caveat. */
    externalLyrics: boolean
    /** Live readout (not persisted). */
    status: SongTrackingStatus
}

export const DEFAULT_SONG_TRACKING: SongTrackingState = {
    enabled: false,
    locked: false,
    autoDetect: false,
    externalLyrics: false,
    status: {
        songId: null,
        songTitle: null,
        phase: 'idle',
        confidence: 0,
        displaySectionId: null,
        displayStepIndex: null,
        singerSectionId: null,
        singerStepIndex: null,
        singerLabel: null,
        arrangement: [],
        singing: false,
        singingSince: null,
        held: null,
    },
}

export interface AppState {
    // State
    activeAdvert: Advert | null
    schedules: Schedule[]
    activeSchedule: Schedule | null
    activeSlides: Slide[]
    liveOutputSlidesId: string[] | null
    sharedQueueSlideIds: string[]
    /** The live session operator's default templates, while this device is a
     *  collaborator in their session; null otherwise. Slides created here
     *  without an explicit template take these over this device's own. */
    sessionDefaultTemplates: SessionDefaultTemplates | null
    /** Verses the session's sermon listener heard (on whichever device runs
     *  it), newest first; empty outside a session. */
    sessionHeardVerses: HeardVerse[]
    liveSlideId: string | null
    /** The slide this desk has staged to go on air next (see GLOSSARY.md).
     *  Private to this desk: never persisted, never shared in a live session.
     *  May name a slide that has since been removed; read it through the
     *  service order's slides, which drops a stale id. */
    stagedSlideId: string | null
    // True while the operator has deliberately cleared the live output to the
    // logo or black (e.g. during prayer) — independent of `liveSlideId`, which
    // keeps pointing at whatever slide is queued up so un-clearing restores it.
    liveOutputBlanked: boolean
    // A second output, independent of the main one. It can follow the live
    // content or carry its own, and lands on a monitor or on the network as its
    // own NDI source.
    alternateOutput: AlternateOutputConfig
    // The slide this output shows when its content source is 'independent'.
    alternateSlide: Slide | null
    /** What the stage display shows; null while there isn't one. Worked out by
     *  OutputFeeds, never persisted. */
    stageScene: StageScene | null
    /** Private to the stage display, like the timer below: neither is saved,
     *  shared in a session, nor sent to the projector. Empty when there is none. */
    stageMessage: string
    speakerTimer: SpeakerTimer | null
    // Predictive song-lyric auto-advance (Phase 2 wiring).
    songTracking: SongTrackingState
    // Audio-reactive motion-graphics layer on the live output (Phase 4).
    visualizerEnabled: boolean
    emitter: Emitter<Record<EventType, unknown>> | null
    settings: AppSettings
    backgroundVideos: BackgroundVideo[]
    alerts: Alert[]
    activeAlert: Alert | null
    activeOverlay: string
    recentBibleSearches: string[]
    failedUploadRequests: Array<{ path: string; options: unknown; timestamp: number }>
    slidesLoading: boolean
    lastSynced: string
    bannerVisible: boolean
    bibleVersions: Array<unknown>
    activeSocket: WebSocket | null
    mainDisplayLabel: string
    mainDisplayScreen: Screen | null

    // UI State (formerly event-driven)
    modals: ModalState
    /** The page the settings modal opens on; null for its default. */
    settingsInitialTab: SettingsTab | null
    /** The guide topic to open at, or null for its first. */
    guideTopicId: string | null
    quickActionsPage: QuickActionsPage
    editingSlide: Slide | null
    isDarkMode: boolean
    bulkSelectMode: boolean
    selectedSlideIds: string[]

    // Studio Mode layout state
    activeNavSection: NavSection | null
    /** Last non-sermon content section shown in the sidebar — so a surface the
     * sermon listener displaces (e.g. the center split) can show it instead. */
    lastContentSection: NavSection | null
    contextPanelOpen: boolean
    contextPanelWidth: number
    slideQueueWidth: number
    /** Center (Live Output) arrangement — driven by the workspace preset or the header picker. */
    liveOutputLayout: 'stacked' | 'split' | 'focus'
    panelMode: 'docked' | 'floating'
    panelPosition: { x: number; y: number }
    commandBarOpen: boolean
    quickBibleBarOpen: boolean
    biblePanelQuery: string
    /** A search to open the Songs panel with (the command bar sets it). */
    musicPanelQuery: string
    splitPanelMode: SplitPanelMode | null
    splitPanelQuery: string | null

    /** Run the old fixed Studio instead of the docked desk. A fallback for
     *  one release while the desk settles (plan/docked-desk-layout.md). */
    classicWorkspace: boolean

    // Undo/Redo stacks
    pastStates: Array<Partial<AppState>>
    futureStates: Array<Partial<AppState>>
}

const defaultSettings: AppSettings = {
    appVersion: '0.1.0',
    defaultBibleVersion: 'KJV',
    defaultFont: 'Inter',
    defaultBackground: {
        hymn: DEFAULT_BACKGROUNDS.hymn,
        song: DEFAULT_BACKGROUNDS.song,
        bible: DEFAULT_BACKGROUNDS.bible,
        text: DEFAULT_BACKGROUNDS.text,
    },
    slideStyles: {
        blur: 0.5,
        brightness: 50,
        linesPerSlide: 4,
        alignment: 'center',
        windowPadding: { left: 24, right: 24, top: 24, bottom: 24 },
        lettercase: '',
        lineSpacing: 'normal',
        fontSizePercent: 100
    },
    bibleVersions: [],
    animations: true,
    footnotes: true,
    songAndHymnLabelsVisibility: false,
    liveWindowFullscreen: true,
    liveOutputMonitorId: null,
    transitionInterval: 0.7,
    slideTransition: 'fade',
    alertLimit: 5,
    defaultCollaborationMode: 'moderated',
}

const initialModalState: ModalState = {
    settings: false,
    shortcuts: false,
    editor: false,
    mediaPicker: false,
    templateBrowser: false,
    alertModal: false,
    countdownModal: false,
    libraryPanel: false,
    scheduleModal: false,
    lowerThirdEditor: false,
    externalVideo: false,
    pptxImport: false,
    serviceCheck: false,
    guide: false,
}

const initialState: AppState = {
    activeAdvert: null,
    schedules: [],
    activeSchedule: null,
    activeSlides: [],
    liveOutputSlidesId: null,
    sharedQueueSlideIds: [],
    sessionDefaultTemplates: null,
    sessionHeardVerses: [],
    liveSlideId: null,
    stagedSlideId: null,
    liveOutputBlanked: false,
    alternateOutput: DEFAULT_ALTERNATE_OUTPUT,
    alternateSlide: null,
    stageScene: null,
    stageMessage: '',
    speakerTimer: null,
    songTracking: DEFAULT_SONG_TRACKING,
    visualizerEnabled: false,
    emitter: null,
    settings: defaultSettings,
    backgroundVideos: [],
    alerts: [],
    activeAlert: null,
    activeOverlay: 'none',
    recentBibleSearches: [],
    failedUploadRequests: [],
    slidesLoading: false,
    lastSynced: new Date().toISOString(),
    bannerVisible: true,
    bibleVersions: bibleVersionObjects,
    activeSocket: null,
    mainDisplayLabel: '',
    mainDisplayScreen: null,
    // UI State
    modals: initialModalState,
    settingsInitialTab: null,
    guideTopicId: null,
    quickActionsPage: '',
    editingSlide: null,
    // Seeded from the same source main.tsx paints with, so state and document
    // agree from the first render.
    isDarkMode: readStoredTheme(),
    bulkSelectMode: false,
    selectedSlideIds: [],
    // Studio Mode layout state
    activeNavSection: null as NavSection | null,
    lastContentSection: null as NavSection | null,
    contextPanelOpen: true,
    contextPanelWidth: 320,
    slideQueueWidth: 280,
    liveOutputLayout: 'stacked' as 'stacked' | 'split' | 'focus',
    panelMode: 'docked' as 'docked' | 'floating',
    panelPosition: { x: 0, y: 0 },
    commandBarOpen: false,
    quickBibleBarOpen: false,
    biblePanelQuery: '',
    musicPanelQuery: '',
    splitPanelMode: null as SplitPanelMode | null,
    splitPanelQuery: null as string | null,
    classicWorkspace: false,
    // Undo/Redo
    pastStates: [],
    futureStates: [],
}

// Helper to ensure unique slide IDs
// Enough to walk back through a service's worth of edits; unbounded, the
// history kept every slide array ever held (backgrounds and all) alive.
const MAX_HISTORY = 100

/**
 * Snapshot the two fields undo restores. Every path takes both: several
 * captured only `activeSlides`, so undoing a removal brought the slide back
 * without its place in the live deck, and it never reappeared in LiveOutput.
 */
function pushHistory(state: Pick<AppState, 'pastStates' | 'activeSlides' | 'liveOutputSlidesId'>) {
    const next = [...state.pastStates, {
        activeSlides: state.activeSlides,
        liveOutputSlidesId: state.liveOutputSlidesId,
    }]
    return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** `saved` over `defaults`, recursing into plain objects; arrays and values replace. */
export function mergeWithDefaults<T>(defaults: T, saved: unknown): T {
    if (!isPlainObject(defaults) || !isPlainObject(saved)) return (saved === undefined ? defaults : saved) as T
    const merged: Record<string, unknown> = { ...defaults }
    for (const [key, value] of Object.entries(saved)) {
        merged[key] = key in defaults ? mergeWithDefaults((defaults as Record<string, unknown>)[key], value) : value
    }
    return merged as T
}

/**
 * Default backgrounds still set to the Unsplash photos the defaults used to
 * be were never chosen, so they move to today's motion defaults. One photo
 * had been removed from Unsplash. A background someone picked stays.
 */
export function retireDefaultPhotos(settings: AppSettings, defaults: AppSettings): AppSettings {
    const saved = settings.defaultBackground as Record<string, { background?: string }> | undefined
    if (!saved) return settings
    const current = defaults.defaultBackground as Record<string, unknown>
    let changed = false
    const next: Record<string, unknown> = { ...saved }
    for (const [type, bg] of Object.entries(saved)) {
        if (bg?.background && RETIRED_DEFAULT_PHOTOS.has(bg.background)) {
            next[type] = current[type] ?? DEFAULT_BACKGROUNDS[type] ?? DEFAULT_BACKGROUNDS.general
            changed = true
        }
    }
    return changed ? { ...settings, defaultBackground: next as AppSettings['defaultBackground'] } : settings
}

function ensureUniqueIds(arr: Slide[]): Slide[] {
    const seenIds = new Set<string>()
    return arr.filter((obj) => {
        if (seenIds.has(obj.id)) {
            return false
        } else {
            seenIds.add(obj.id)
            return true
        }
    })
}

interface AppStore extends AppState {
    // Actions
    setSchedules: (schedules: Schedule[]) => void
    setActiveSchedule: (schedule: Schedule | null) => void
    appendActiveSlide: (slide: Slide, position?: number) => void
    appendActiveSlides: (slides: Slide[]) => void
    updateActiveSlide: (slide: Slide) => void
    removeActiveSlide: (slide: Slide) => void
    reorderActiveSlides: (fromIndex: number, toIndex: number) => void
    replaceScheduleActiveSlides: (slides: Slide[]) => void
    /**
     * Merge the server's slides for a schedule. `removedIds` are slides the
     * server had and no longer does (deleted elsewhere): dropped here too.
     */
    replaceSlidesForSchedule: (scheduleId: string, slides: Slide[], preserveLiveOutputOrder?: boolean, removedIds?: string[]) => void
    setActiveSlides: (slides: Slide[]) => void
    setLiveOutputSlidesId: (slides: string[]) => void
    setSharedQueueSlideIds: (slideIds: string[]) => void
    setSessionDefaultTemplates: (templates: SessionDefaultTemplates | null) => void
    setSessionHeardVerses: (verses: HeardVerse[]) => void
    addSharedQueueSlideIds: (slideIds: string[]) => void
    removeSharedQueueSlideIds: (slideIds: string[]) => void
    setLiveSlide: (slideId: string | null) => void
    setStagedSlide: (slideId: string | null) => void
    setLiveOutputBlanked: (blanked: boolean) => void
    /** Put a slide on the alternate output, or clear it with null. Only used
     *  while its content source is 'independent'. */
    setAlternateSlide: (slide: Slide | null) => void
    setStageScene: (scene: StageScene | null) => void
    setStageMessage: (message: string) => void
    setSpeakerTimer: (timer: SpeakerTimer | null) => void
    updateAlternateOutput: (patch: Partial<AlternateOutputConfig>) => void
    setSongTrackingEnabled: (enabled: boolean) => void
    setSongTrackingLocked: (locked: boolean) => void
    setSongAutoDetect: (autoDetect: boolean) => void
    setSongExternalLyrics: (externalLyrics: boolean) => void
    setSongTrackingStatus: (status: SongTrackingStatus) => void
    setVisualizerEnabled: (enabled: boolean) => void
    setEmitter: (emitter: Emitter<Record<EventType, unknown>> | null) => void
    setAppSettings: (settings: AppSettings) => void
    setSlideStyles: (styles: SlideStyle) => void
    setDefaultBibleVersion: (version: string) => void
    setBibleVersionOrder: (order: string[]) => void
    setDefaultFont: (font: string) => void
    setAlerts: (alerts: Alert[]) => void
    addAlert: (alert: Alert) => void
    setActiveAlert: (alert: Alert | null) => void
    setActiveOverlay: (overlay: string) => void
    setBackgroundVideos: (bgVideos: BackgroundVideo[]) => void
    setRecentBibleSearches: (searchQuery: string) => void
    setFailedUploadRequests: (failedRequest: { path: string; options: unknown; timestamp: number } | null) => void
    removeFailedUploadRequest: (failedRequest: { path: string; options: unknown; timestamp: number }) => void
    setSlidesLoading: (loading: boolean) => void
    setLastSynced: (lastSynced: string) => void
    setBannerVisible: (bannerVisible: boolean) => void
    setBibleVersions: (bibleVersions: BibleVersion[]) => void
    setActiveSocket: (socket: WebSocket | null) => void
    setMainDisplayLabel: (label: string) => void
    setMainDisplayScreen: (screen: Screen | null) => void
    setLiveWindowFullscreen: (fullscreen: boolean) => void
    setLiveOutputMonitorId: (monitorId: string | null) => void
    setLinesPerSlide: (lines: number) => void
    setVerseRefPosition: (position: 'top' | 'bottom') => void
    setVerseRefColor: (color: string | undefined) => void
    setVerseRefBold: (bold: boolean) => void
    setVerseRefItalic: (italic: boolean) => void
    setVerseRefUnderline: (underline: boolean) => void
    setVerseRefSizePercent: (percent: number) => void
    setAnimations: (animations: boolean) => void
    setFootnotes: (footnotes: boolean) => void
    setSongAndHymnLabelsVisibility: (visibility: boolean) => void
    setTransitionInterval: (interval: number) => void
    setSlideTransition: (transition: 'fade' | 'morph') => void
    setWindowPadding: (padding: { left?: number; right?: number; top?: number; bottom?: number }) => void
    setActiveAdvert: (advert: Advert | null) => void
    setDefaultSlideBackgrounds: () => void
    setDefaultSlideBackground: (type: string, background: string, backgroundVideoKey?: string | null) => void
    /** `slideType` keys are the ones `useSlideCreation` reads; the legacy
     *  sermon/announcement/prayer/countdown keys are still accepted so any
     *  value an older build persisted can be cleared. */
    setDefaultTemplate: (slideType: 'scripture' | 'hymn' | 'song' | 'text' | 'dictionary' | 'sermon' | 'announcement' | 'prayer' | 'countdown', templateId: string | null) => void
    signOut: () => void
    /** Forget the signed-out person's work; keep this device's display setup. */
    clearUserSession: () => void
    // Schedule CRUD
    createSchedule: (name: string) => void
    deleteSchedule: (scheduleId: string) => void
    updateSchedule: (scheduleId: string, updates: Partial<Schedule>) => void
    /** A schedule created offline reached the server: adopt its real id. */
    remapScheduleId: (localId: string, serverId: string) => void
    // Undo/Redo
    undo: () => void
    redo: () => void
    refreshAppActionsStack: () => void

    // UI Actions (formerly event-driven)
    openModal: (modal: keyof ModalState) => void
    /** Open settings on a given page. */
    openSettings: (tab: SettingsTab) => void
    openGuide: (topicId?: string) => void
    closeModal: (modal: keyof ModalState) => void
    closeAllModals: () => void
    setQuickActionsPage: (page: QuickActionsPage) => void
    setEditingSlide: (slide: Slide | null) => void
    toggleDarkMode: () => void
    setDarkMode: (isDark: boolean) => void
    toggleBulkSelectMode: () => void
    setBulkSelectMode: (mode: boolean) => void
    toggleSlideSelection: (slideId: string) => void
    setSelectedSlideIds: (ids: string[]) => void
    clearSelectedSlides: () => void

    // Studio Mode layout actions
    setActiveNavSection: (section: NavSection | null) => void
    toggleContextPanel: () => void
    setContextPanelOpen: (open: boolean) => void
    setContextPanelWidth: (width: number) => void
    setSlideQueueWidth: (width: number) => void
    setLiveOutputLayout: (mode: 'stacked' | 'split' | 'focus') => void
    setPanelMode: (mode: 'docked' | 'floating') => void
    setPanelPosition: (position: { x: number; y: number }) => void
    setCommandBarOpen: (open: boolean) => void
    toggleCommandBar: () => void
    setQuickBibleBarOpen: (open: boolean) => void
    toggleQuickBibleBar: () => void
    setBiblePanelQuery: (query: string) => void
    setMusicPanelQuery: (query: string) => void
    setSplitPanelMode: (mode: SplitPanelMode | null) => void
    setSplitPanelQuery: (query: string | null) => void
    openBibleFromSermon: (verseReference: string) => void
    setClassicWorkspace: (classic: boolean) => void
}

export const useAppStore = create<AppStore>()(
    persist(
        (set) => ({
            ...initialState,

            setSchedules: (schedules) => {
                set((state) => {
                    const filteredSchedules = schedules?.filter((schedule) => schedule !== null) || []
                    let activeSchedule = state.activeSchedule

                    if (activeSchedule) {
                        const tempSchedule = filteredSchedules.find(
                            (sch) => sch?._id === activeSchedule?._id
                        )
                        if (tempSchedule) {
                            activeSchedule = tempSchedule
                        }
                    }

                    return {
                        schedules: filteredSchedules,
                        activeSchedule,
                        futureStates: []
                    }
                })
            },

            setActiveSchedule: (schedule) => {
                set((state) => {
                    if (!schedule) {
                        return { activeSchedule: null }
                    }

                    const existingSchedule = state.schedules.find(
                        (sch) => sch?._id === schedule?._id
                    )

                    let updatedSchedules = state.schedules
                    if (!existingSchedule) {
                        updatedSchedules = [...state.schedules, schedule]
                    } else {
                        updatedSchedules = state.schedules.map((sch) =>
                            sch?._id === schedule?._id ? schedule : sch
                        )
                    }

                    return {
                        activeSchedule: schedule,
                        schedules: updatedSchedules
                    }
                })
            },

            appendActiveSlide: (slide, position) => {
                set((state) => {
                    const exists = state.activeSlides.find((s) => s?.id === slide?.id)
                    if (exists) return state

                    const updatedSlides = [...state.activeSlides]
                    if (position !== undefined && position >= 0) {
                        updatedSlides.splice(position, 0, slide)
                    } else {
                        updatedSlides.push(slide)
                    }

                    // Only append the new slide id to liveOutputSlidesId
                    // (preserves the existing operator-ordered deck).
                    // Previously this wholesale-rebuilt liveOutputSlidesId
                    // from every active slide, which clobbered the
                    // operator's curated deck and caused the new slide to
                    // appear duplicated in the queue panel.
                    const newId = slide?.id
                    const currentOrder = state.liveOutputSlidesId || []
                    const updatedOrder = newId && !currentOrder.includes(newId)
                        ? [...currentOrder, newId]
                        : currentOrder

                    return {
                        pastStates: pushHistory(state),
                        activeSlides: ensureUniqueIds(updatedSlides),
                        liveOutputSlidesId: updatedOrder,
                        futureStates: []
                    }
                })
            },

            // The batch form of appendActiveSlide, with the same rules: one undo
            // step, slides already present are skipped, and the new ids join the
            // end of the operator's deck. Rebuilding the deck from every active
            // slide here put back slides the operator had left out of it.
            appendActiveSlides: (slides) => {
                set((state) => {
                    const present = new Set(state.activeSlides.map((s) => s?.id))
                    const added = ensureUniqueIds(slides.filter((s) => s && !present.has(s.id)))
                    if (added.length === 0) return state

                    const currentOrder = state.liveOutputSlidesId || []
                    const inDeck = new Set(currentOrder)
                    const newIds = added.map((s) => s.id).filter((id) => id && !inDeck.has(id))

                    return {
                        pastStates: pushHistory(state),
                        activeSlides: [...state.activeSlides, ...added],
                        liveOutputSlidesId: [...currentOrder, ...newIds],
                        futureStates: []
                    }
                })
            },

            updateActiveSlide: (slide) => {
                set((state) => {
                    const updatedSlides = state.activeSlides.map((s) =>
                        s.id === slide.id ? slide : s
                    )
                    return {
                        pastStates: pushHistory(state),
                        activeSlides: updatedSlides,
                        futureStates: []
                    }
                })
            },

            removeActiveSlide: (slide) => {
                set((state) => {
                    const updatedSlides = state.activeSlides.filter((s) => s.id !== slide.id)
                    return {
                        pastStates: pushHistory(state),
                        activeSlides: updatedSlides,
                        // Take the one id out of the operator's deck. Rebuilding
                        // it from every remaining slide put back every slide the
                        // operator had deliberately left out.
                        liveOutputSlidesId: (state.liveOutputSlidesId || []).filter((id) => id !== slide.id),
                        futureStates: []
                    }
                })
            },

            reorderActiveSlides: (fromIndex, toIndex) => {
                set((state) => {
                    if (fromIndex < 0 || fromIndex >= state.activeSlides.length) return state
                    if (toIndex < 0 || toIndex >= state.activeSlides.length) return state
                    if (fromIndex === toIndex) return state

                    const updatedSlides = [...state.activeSlides]
                    const [moved] = updatedSlides.splice(fromIndex, 1)
                    updatedSlides.splice(toIndex, 0, moved)

                    // The deck follows the new order but keeps its members;
                    // slides left out of it stay out.
                    const inDeck = new Set(state.liveOutputSlidesId || [])
                    const reorderedDeck = updatedSlides.map((s) => s.id).filter((id) => inDeck.has(id))
                    const orphans = (state.liveOutputSlidesId || []).filter((id) => !reorderedDeck.includes(id))

                    return {
                        pastStates: pushHistory(state),
                        activeSlides: updatedSlides,
                        liveOutputSlidesId: [...reorderedDeck, ...orphans],
                        futureStates: []
                    }
                })
            },

            replaceScheduleActiveSlides: (slides) => {
                set((state) => {
                    if (!state.activeSchedule) return state

                    const tempSlides = state.activeSlides.filter(
                        (slide) => slide.scheduleId !== state.activeSchedule?._id
                    )
                    tempSlides.push(...slides)

                    return {
                        activeSlides: ensureUniqueIds(tempSlides),
                        liveOutputSlidesId: Array.from(new Set(tempSlides.map((slide) => slide.id))),
                        futureStates: []
                    }
                })
            },

            replaceSlidesForSchedule: (scheduleId, slides, preserveLiveOutputOrder = true, removedIds = []) => {
                set((state) => {
                    if (!scheduleId) return state
                    // Slides someone else deleted on the server. The merge below
                    // keeps local slides the server doesn't list (they may be
                    // optimistic adds still on their way), so without this a
                    // deletion never reached the other devices at all.
                    const removed = new Set(removedIds)

                    // Merge: keep any existing local slides for this schedule
                    // (they may include optimistic adds that haven't yet
                    // round-tripped to the server) and overlay with the
                    // server's authoritative list. Server data wins when
                    // both exist; local-only slides are preserved so the
                    // queue doesn't appear to "reset" after a contributor
                    // adds a slide.
                    const existingForSchedule = state.activeSlides.filter(
                        (slide) => slide.scheduleId === scheduleId && !removed.has(slide.id)
                    )
                    const serverById = new Map(slides.map((s) => [s.id, s]))
                    const mergedSlides = [
                        ...existingForSchedule.map((local) => {
                            const server = serverById.get(local.id)
                            if (!server) return local
                            // The server copy is authoritative for shared fields,
                            // but it never stores device-local media pointers:
                            // `toSyncableSlide` (useLiveSession) strips
                            // localMediaId/localFilePath and nulls the local
                            // blob/asset `background` before syncing. Carry those
                            // back from our local copy so THIS device keeps
                            // resolving its own local media instead of falling
                            // through to the "LOCAL MEDIA" placeholder (which is
                            // meant only for remote collaborators who genuinely
                            // don't have the file — their local copy lacks these
                            // fields too, so nothing is restored for them).
                            const localMediaId = server.localMediaId ?? local.localMediaId
                            const localFilePath = server.localFilePath ?? local.localFilePath
                            const isLocalMedia = Boolean(localMediaId || localFilePath)
                            return {
                                ...server,
                                localMediaId,
                                localFilePath,
                                background: server.background || (isLocalMedia ? local.background : server.background),
                            }
                        }),
                        ...slides.filter((s) => !existingForSchedule.some((local) => local.id === s.id)),
                    ]
                    const uniqueSlides = ensureUniqueIds(mergedSlides)

                    // A collaborator's slides just arrived. Undo would restore a
                    // snapshot from before they existed, and the operator's
                    // sync then deletes them on the server for everyone. The
                    // echo of our own edits brings no new ids, so solo undo is
                    // unaffected.
                    const localIds = new Set(existingForSchedule.map((slide) => slide.id))
                    const remoteAdded = slides.some((slide) => !localIds.has(slide.id))

                    const deck = preserveLiveOutputOrder
                        ? state.liveOutputSlidesId
                        : Array.from(new Set(uniqueSlides.map((slide) => slide.id)))

                    return {
                        ...(remoteAdded || removed.size > 0 ? { pastStates: [] } : {}),
                        activeSlides: uniqueSlides,
                        liveOutputSlidesId: removed.size > 0 && deck ? deck.filter((id) => !removed.has(id)) : deck,
                        futureStates: [],
                    }
                })
            },

            setActiveSlides: (slides) => {
                set(() => ({
                    activeSlides: ensureUniqueIds(slides),
                    liveOutputSlidesId: Array.from(new Set(slides.map((slide) => slide.id))),
                    futureStates: []
                }))
            },

            setLiveOutputSlidesId: (slides) => {
                set((state) => {
                    const newIds = Array.from(new Set(slides))
                    const currentIds = state.liveOutputSlidesId
                    // Only save to pastStates if value actually changes
                    const hasChanged = !currentIds
                        || newIds.length !== currentIds.length
                        || newIds.some((id, i) => id !== currentIds[i])

                    if (!hasChanged) {
                        return { liveOutputSlidesId: newIds }
                    }

                    return {
                        pastStates: pushHistory(state),
                        liveOutputSlidesId: newIds,
                        futureStates: []
                    }
                })
            },

            setSharedQueueSlideIds: (slideIds) => {
                set({ sharedQueueSlideIds: slideIds })
            },

            setSessionDefaultTemplates: (templates) => {
                set({ sessionDefaultTemplates: templates })
            },

            setSessionHeardVerses: (verses) => {
                set({ sessionHeardVerses: verses })
            },

            addSharedQueueSlideIds: (slideIds) => {
                set((state) => ({
                    sharedQueueSlideIds: [...state.sharedQueueSlideIds, ...slideIds.filter(id => !state.sharedQueueSlideIds.includes(id))]
                }))
            },

            removeSharedQueueSlideIds: (slideIds) => {
                set((state) => ({
                    // Remove by occurrence count, not "all matching ids", to preserve duplicate entries
                    sharedQueueSlideIds: (() => {
                        const remainingRemovals = new Map<string, number>()
                        for (const id of slideIds) {
                            remainingRemovals.set(id, (remainingRemovals.get(id) || 0) + 1)
                        }

                        return state.sharedQueueSlideIds.filter((id) => {
                            const count = remainingRemovals.get(id) || 0
                            if (count > 0) {
                                remainingRemovals.set(id, count - 1)
                                return false
                            }
                            return true
                        })
                    })()
                }))
            },

            setLiveSlide: (slideId) => {
                set((state) => {
                    // A countdown starts its shared clock the moment it goes
                    // live (utils/countdown), so the operator's preview and
                    // the projector count down from the same instant.
                    const goingLive = slideId && slideId !== state.liveSlideId
                        ? state.activeSlides.find((slide) => slide.id === slideId)
                        : undefined
                    if (goingLive?.type !== 'countdown') return { liveSlideId: slideId }
                    const started = startCountdown(goingLive, Date.now())
                    return {
                        liveSlideId: slideId,
                        activeSlides: state.activeSlides.map((slide) => (slide.id === slideId ? started : slide)),
                    }
                })
            },

            setStagedSlide: (slideId) => {
                set({ stagedSlideId: slideId })
            },

            setLiveOutputBlanked: (blanked) => {
                set({ liveOutputBlanked: blanked })
            },

            setAlternateSlide: (slide) => {
                set({ alternateSlide: slide })
            },

            setStageScene: (scene) => {
                set({ stageScene: scene })
            },

            setStageMessage: (message) => {
                set({ stageMessage: message })
            },

            setSpeakerTimer: (timer) => {
                set({ speakerTimer: timer })
            },

            updateAlternateOutput: (patch) => {
                set((state) => ({ alternateOutput: { ...state.alternateOutput, ...patch } }))
            },

            setSongTrackingEnabled: (enabled) => {
                set((state) => ({ songTracking: { ...state.songTracking, enabled } }))
            },

            setSongTrackingLocked: (locked) => {
                set((state) => ({ songTracking: { ...state.songTracking, locked } }))
            },

            setSongAutoDetect: (autoDetect) => {
                set((state) => ({ songTracking: { ...state.songTracking, autoDetect } }))
            },

            setSongExternalLyrics: (externalLyrics) => {
                set((state) => ({ songTracking: { ...state.songTracking, externalLyrics } }))
            },

            setSongTrackingStatus: (status) => {
                set((state) => ({ songTracking: { ...state.songTracking, status } }))
            },

            setVisualizerEnabled: (enabled) => {
                set({ visualizerEnabled: enabled })
            },

            setEmitter: (emitter) => {
                set({ emitter })
            },

            setAppSettings: (settings) => {
                set({ settings })
            },

            setSlideStyles: (styles) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        slideStyles: styles
                    }
                }))
            },

            setDefaultBibleVersion: (version) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        defaultBibleVersion: version
                    }
                }))
            },

            setBibleVersionOrder: (order) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        bibleVersionOrder: order
                    }
                }))
            },

            setDefaultFont: (font) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        defaultFont: font
                    }
                }))
            },

            setAlerts: (alerts) => {
                set({ alerts })
            },

            addAlert: (alert) => {
                set((state) => ({
                    alerts: [...state.alerts, alert]
                }))
            },

            setActiveAlert: (alert) => {
                set({ activeAlert: alert })
            },

            setActiveOverlay: (overlay) => {
                set({ activeOverlay: overlay })
            },

            setBackgroundVideos: (bgVideos) => {
                set({ backgroundVideos: bgVideos })
            },

            setRecentBibleSearches: (searchQuery) => {
                if (!searchQuery) return

                set((state) => {
                    const tempArr = [...state.recentBibleSearches]
                    if (tempArr.length >= 20) {
                        tempArr.shift()
                    }
                    const tempSet = new Set(tempArr)
                    tempSet.add(searchQuery)
                    return { recentBibleSearches: Array.from(tempSet) }
                })
            },

            setFailedUploadRequests: (failedRequest) => {
                if (!failedRequest) return

                set((state) => ({
                    failedUploadRequests: [...state.failedUploadRequests, failedRequest]
                }))
            },

            removeFailedUploadRequest: (failedRequest) => {
                set((state) => ({
                    failedUploadRequests: state.failedUploadRequests.filter(
                        (req) => !(req.path === failedRequest.path && req.timestamp === failedRequest.timestamp)
                    )
                }))
            },

            setSlidesLoading: (loading) => {
                set({ slidesLoading: loading })
            },

            setLastSynced: (lastSynced) => {
                set({ lastSynced })
            },

            setBannerVisible: (bannerVisible) => {
                set({ bannerVisible })
            },

            setBibleVersions: (bibleVersions) => {
                set({ bibleVersions })
            },

            setActiveSocket: (socket) => {
                set({ activeSocket: socket })
            },

            setMainDisplayLabel: (label) => {
                set({ mainDisplayLabel: label })
            },

            setMainDisplayScreen: (screen) => {
                set({ mainDisplayScreen: screen })
            },

            setLiveWindowFullscreen: (fullscreen) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        liveWindowFullscreen: fullscreen
                    }
                }))
            },

            setLiveOutputMonitorId: (monitorId) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        liveOutputMonitorId: monitorId
                    }
                }))
            },

            setLinesPerSlide: (lines) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        slideStyles: {
                            ...state.settings.slideStyles,
                            linesPerSlide: lines
                        }
                    }
                }))
            },

            // Global default for bible verse reference position (above or below the verse body).
            // Per-slide `slide.slideStyle.verseRefPosition` overrides this at render time.
            setVerseRefPosition: (position) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        slideStyles: {
                            ...state.settings.slideStyles,
                            verseRefPosition: position
                        }
                    }
                }))
            },

            setVerseRefColor: (color) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        slideStyles: {
                            ...state.settings.slideStyles,
                            verseRefColor: color
                        }
                    }
                }))
            },

            setVerseRefBold: (bold) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        slideStyles: {
                            ...state.settings.slideStyles,
                            verseRefBold: bold
                        }
                    }
                }))
            },

            setVerseRefItalic: (italic) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        slideStyles: {
                            ...state.settings.slideStyles,
                            verseRefItalic: italic
                        }
                    }
                }))
            },

            setVerseRefUnderline: (underline) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        slideStyles: {
                            ...state.settings.slideStyles,
                            verseRefUnderline: underline
                        }
                    }
                }))
            },

            setVerseRefSizePercent: (percent) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        slideStyles: {
                            ...state.settings.slideStyles,
                            verseRefSizePercent: percent
                        }
                    }
                }))
            },

            setAnimations: (animations) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        animations
                    }
                }))
            },

            setFootnotes: (footnotes) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        footnotes
                    }
                }))
            },

            setSongAndHymnLabelsVisibility: (visibility) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        songAndHymnLabelsVisibility: visibility
                    }
                }))
            },

            setTransitionInterval: (interval) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        transitionInterval: interval
                    }
                }))
            },

            setSlideTransition: (slideTransition) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        slideTransition
                    }
                }))
            },

            setWindowPadding: (padding) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        slideStyles: {
                            ...state.settings.slideStyles,
                            windowPadding: {
                                ...state.settings.slideStyles.windowPadding,
                                ...padding
                            }
                        }
                    }
                }))
            },

            setActiveAdvert: (advert) => {
                set({ activeAdvert: advert })
            },

            setDefaultSlideBackgrounds: () => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        defaultBackground: {
                            ...state.settings.defaultBackground,
                            hymn: {
                                backgroundType: 'video',
                                background: state.backgroundVideos?.[2]?.url || '',
                                backgroundVideoKey: null
                            },
                            bible: {
                                backgroundType: 'video',
                                background: state.backgroundVideos?.[2]?.url || '',
                                backgroundVideoKey: null
                            },
                            text: {
                                backgroundType: 'video',
                                background: state.backgroundVideos?.[3]?.url || '',
                                backgroundVideoKey: null
                            }
                        }
                    }
                }))
            },

            setDefaultSlideBackground: (type, background, backgroundVideoKey = null) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        defaultBackground: {
                            ...state.settings.defaultBackground,
                            default: {
                                backgroundType: type,
                                background,
                                backgroundVideoKey
                            }
                        }
                    }
                }))
            },

            setDefaultTemplate: (slideType, templateId) => {
                set((state) => ({
                    settings: {
                        ...state.settings,
                        defaultTemplates: {
                            ...state.settings.defaultTemplates,
                            [slideType]: templateId
                        }
                    }
                }))
            },

            signOut: () => {
                set({
                    ...initialState,
                    pastStates: [],
                    futureStates: []
                })
            },

            // Everything that belongs to the person rather than the machine.
            // Schedules and the active schedule are persisted, so without this
            // the next person to sign in on a shared booth PC was shown the
            // last user's services — and the live session hook queried them.
            // Display settings (fonts, output monitor) stay: they belong to
            // the room.
            clearUserSession: () => {
                set({
                    schedules: initialState.schedules,
                    activeSchedule: initialState.activeSchedule,
                    activeSlides: initialState.activeSlides,
                    liveOutputSlidesId: initialState.liveOutputSlidesId,
                    liveSlideId: initialState.liveSlideId,
                    stagedSlideId: initialState.stagedSlideId,
                    sharedQueueSlideIds: initialState.sharedQueueSlideIds,
                    sessionDefaultTemplates: initialState.sessionDefaultTemplates,
                    sessionHeardVerses: initialState.sessionHeardVerses,
                    selectedSlideIds: initialState.selectedSlideIds,
                    editingSlide: initialState.editingSlide,
                    liveOutputBlanked: initialState.liveOutputBlanked,
                    stageMessage: initialState.stageMessage,
                    speakerTimer: initialState.speakerTimer,
                    pastStates: [],
                    futureStates: [],
                })
            },

            // Schedule CRUD
            createSchedule: (name) => {
                set((state) => {
                    const newSchedule: Schedule = {
                        _id: `schedule_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                        name,
                        authorId: '',
                        editorIds: [],
                        churchId: state.activeSchedule?.churchId || '',
                        createdAt: new Date().toISOString(),
                        updatedAt: new Date().toISOString(),
                    }
                    return {
                        schedules: [...state.schedules, newSchedule],
                        activeSchedule: newSchedule,
                    }
                })
            },

            deleteSchedule: (scheduleId) => {
                set((state) => {
                    const updatedSchedules = state.schedules.filter((s) => s._id !== scheduleId)
                    const updatedSlides = state.activeSlides.filter((s) => s.scheduleId !== scheduleId)
                    return {
                        schedules: updatedSchedules,
                        activeSlides: updatedSlides,
                        activeSchedule: state.activeSchedule?._id === scheduleId
                            ? updatedSchedules[0] || null
                            : state.activeSchedule,
                    }
                })
            },

            updateSchedule: (scheduleId, updates) => {
                set((state) => ({
                    schedules: state.schedules.map((s) =>
                        s._id === scheduleId ? { ...s, ...updates, updatedAt: new Date().toISOString() } : s
                    ),
                    activeSchedule: state.activeSchedule?._id === scheduleId
                        ? { ...state.activeSchedule, ...updates, updatedAt: new Date().toISOString() }
                        : state.activeSchedule,
                }))
            },

            remapScheduleId: (localId, serverId) => {
                set((state) => {
                    // The server's list may already hold the real row; keep one.
                    const hasServerRow = state.schedules.some((schedule) => schedule._id === serverId)
                    const schedules = hasServerRow
                        ? state.schedules.filter((schedule) => schedule._id !== localId)
                        : state.schedules.map((schedule) =>
                            schedule._id === localId ? { ...schedule, _id: serverId } : schedule
                        )
                    return {
                        schedules,
                        activeSchedule: state.activeSchedule?._id === localId
                            ? { ...state.activeSchedule, _id: serverId }
                            : state.activeSchedule,
                        // Slides built while offline belong to the same schedule.
                        activeSlides: state.activeSlides.map((slide) =>
                            slide.scheduleId === localId ? { ...slide, scheduleId: serverId } : slide
                        ),
                    }
                })
            },

            undo: () => {
                set((state) => {
                    if (state.pastStates.length === 0) return state

                    const previousState = state.pastStates[state.pastStates.length - 1]
                    const newPastStates = state.pastStates.slice(0, -1)

                    // Build minimal snapshot of current state (only tracked properties)
                    const currentSnapshot = {
                        activeSlides: state.activeSlides,
                        liveOutputSlidesId: state.liveOutputSlidesId,
                    }

                    return {
                        ...state,
                        ...previousState,
                        pastStates: newPastStates,
                        futureStates: [currentSnapshot, ...state.futureStates]
                    }
                })
            },

            redo: () => {
                set((state) => {
                    if (state.futureStates.length === 0) return state

                    const nextState = state.futureStates[0]
                    const newFutureStates = state.futureStates.slice(1)

                    // Build minimal snapshot of current state (only tracked properties)
                    const currentSnapshot = {
                        activeSlides: state.activeSlides,
                        liveOutputSlidesId: state.liveOutputSlidesId,
                    }

                    return {
                        ...state,
                        ...nextState,
                        pastStates: [...state.pastStates, currentSnapshot],
                        futureStates: newFutureStates
                    }
                })
            },

            refreshAppActionsStack: () => {
                set({ pastStates: [], futureStates: [] })
            },

            // UI Actions (formerly event-driven)
            openModal: (modal) => {
                set((state) => ({
                    modals: { ...state.modals, [modal]: true },
                    settingsInitialTab: modal === 'settings' ? null : state.settingsInitialTab,
                }))
            },

            openSettings: (tab) => {
                set((state) => ({
                    modals: { ...state.modals, settings: true },
                    settingsInitialTab: tab,
                }))
            },

            openGuide: (topicId) => {
                set((state) => ({ modals: { ...state.modals, guide: true }, guideTopicId: topicId ?? null }))
            },

            closeModal: (modal) => {
                set((state) => ({
                    modals: { ...state.modals, [modal]: false },
                    editingSlide: (modal === 'editor' || modal === 'lowerThirdEditor') ? null : state.editingSlide
                }))
            },

            closeAllModals: () => {
                set({
                    modals: initialModalState,
                    editingSlide: null
                })
            },

            setQuickActionsPage: (page) => {
                set({ quickActionsPage: page })
            },

            setEditingSlide: (slide) => {
                set({ editingSlide: slide })
            },

            // Neither setter touches the DOM: App.tsx owns the `dark` class and
            // follows this value. Five places used to write that class and the
            // last one to run won, which is how the theme flipped on its own.
            toggleDarkMode: () => {
                set((state) => {
                    const newIsDark = !state.isDarkMode
                    storeTheme(newIsDark)
                    return { isDarkMode: newIsDark }
                })
            },

            setDarkMode: (isDark) => {
                storeTheme(isDark)
                set({ isDarkMode: isDark })
            },

            toggleBulkSelectMode: () => {
                set((state) => ({
                    bulkSelectMode: !state.bulkSelectMode,
                    selectedSlideIds: []
                }))
            },

            setBulkSelectMode: (mode) => {
                set({
                    bulkSelectMode: mode,
                    selectedSlideIds: []
                })
            },

            toggleSlideSelection: (slideId) => {
                set((state) => ({
                    selectedSlideIds: state.selectedSlideIds.includes(slideId)
                        ? state.selectedSlideIds.filter(id => id !== slideId)
                        : [...state.selectedSlideIds, slideId]
                }))
            },

            setSelectedSlideIds: (ids) => {
                set({ selectedSlideIds: ids })
            },

            clearSelectedSlides: () => {
                set({ selectedSlideIds: [], bulkSelectMode: false })
            },

            // Studio Mode layout actions
            setActiveNavSection: (section) => {
                set((state) => ({
                    activeNavSection: section,
                    contextPanelOpen: section !== null ? true : state.contextPanelOpen,
                    // Remember the last non-sermon content section so a surface
                    // the sermon listener displaces can show it instead.
                    lastContentSection: section && section !== 'sermon' ? section : state.lastContentSection,
                }))
            },

            toggleContextPanel: () => {
                set((state) => ({ contextPanelOpen: !state.contextPanelOpen }))
            },

            setContextPanelOpen: (open) => {
                set({ contextPanelOpen: open })
            },

            setContextPanelWidth: (width) => {
                set({ contextPanelWidth: Math.max(260, Math.min(460, width)) })
            },

            setSlideQueueWidth: (width) => {
                set({ slideQueueWidth: Math.max(200, Math.min(500, width)) })
            },

            setLiveOutputLayout: (mode) => {
                set({ liveOutputLayout: mode })
            },

            setPanelMode: (mode) => {
                set({ panelMode: mode })
            },

            setPanelPosition: (position) => {
                set({ panelPosition: position })
            },

            setCommandBarOpen: (open) => {
                set({ commandBarOpen: open })
            },

            toggleCommandBar: () => {
                set((state) => ({ commandBarOpen: !state.commandBarOpen }))
            },

            setQuickBibleBarOpen: (open) => {
                set({ quickBibleBarOpen: open })
            },

            toggleQuickBibleBar: () => {
                set((state) => ({ quickBibleBarOpen: !state.quickBibleBarOpen }))
            },

            setBiblePanelQuery: (query) => {
                set({ biblePanelQuery: query })
            },

            setMusicPanelQuery: (query) => {
                set({ musicPanelQuery: query })
            },

            setSplitPanelMode: (mode) => {
                set({ splitPanelMode: mode })
            },

            setSplitPanelQuery: (query) => {
                set({ splitPanelQuery: query })
            },

            openBibleFromSermon: (verseReference) => {
                set((state) => {
                    // If the split center is already showing the Bible (because the
                    // sermon listener displaced it into the center), just load the
                    // verse there — don't yank the Bible into the sidebar, which
                    // would kick the sermon listener out of it.
                    const bibleAlreadyInCenter =
                        state.liveOutputLayout === 'split' &&
                        state.activeNavSection === 'sermon' &&
                        state.contextPanelOpen &&
                        state.lastContentSection === 'bible'
                    if (bibleAlreadyInCenter) {
                        return { biblePanelQuery: verseReference }
                    }
                    return {
                        activeNavSection: 'bible',
                        contextPanelOpen: true,
                        biblePanelQuery: verseReference,
                    }
                })
            },

            setClassicWorkspace: (classic) => {
                set({ classicWorkspace: classic })
            },
        }),
        {
            name: 'app-storage',
            storage: createJSONStorage(() => localStorage),
            version: 2,
            migrate: (persisted, version) => {
                const state = (persisted ?? {}) as Record<string, unknown>
                // v0 persisted the shipped Bible version list.
                if (version < 1) delete state.bibleVersions
                // Before v2 auto-show put up likely matches as well. A church
                // that has used it keeps that; the new default, clear
                // references only, is for everyone else. A saved `false` counts
                // as used: nothing writes it but switching auto-show off, which
                // some operators do at the end of every sermon.
                const settings = state.settings as Partial<AppSettings> | undefined
                const sermon = settings?.sermonListener
                if (version < 2 && sermon?.autoDisplay !== undefined && !sermon.autoDisplayLevel) {
                    state.settings = { ...settings, sermonListener: { ...sermon, autoDisplayLevel: 'likely' } }
                }
                return state as Partial<AppState>
            },
            // Persisted values over the current defaults, nested objects
            // included. The default shallow merge replaced `settings` and
            // `alternateOutput` wholesale, so a setting added in a later release
            // was simply missing (undefined) on every existing install.
            merge: (persisted, current) => {
                const saved = (persisted ?? {}) as Partial<AppState>
                return {
                    ...current,
                    ...saved,
                    bibleVersions: current.bibleVersions,
                    settings: retireDefaultPhotos(mergeWithDefaults(current.settings, saved.settings), current.settings),
                    alternateOutput: mergeWithDefaults(current.alternateOutput, saved.alternateOutput),
                    songTracking: mergeWithDefaults(current.songTracking, saved.songTracking),
                }
            },
            partialize: (state) => ({
                settings: state.settings,
                schedules: state.schedules,
                activeSchedule: state.activeSchedule,
                recentBibleSearches: state.recentBibleSearches,
                bannerVisible: state.bannerVisible,
                // Not bibleVersions: it's the list the app ships, and persisting it
                // froze it — installs never saw versions added in later releases.
                // Persist studio layout preferences
                contextPanelOpen: state.contextPanelOpen,
                contextPanelWidth: state.contextPanelWidth,
                slideQueueWidth: state.slideQueueWidth,
                liveOutputLayout: state.liveOutputLayout,
                panelMode: state.panelMode,
                panelPosition: state.panelPosition,
                activeNavSection: state.activeNavSection,
                classicWorkspace: state.classicWorkspace,
                // Persist the operator's opt-in/lock, but never the live status.
                songTracking: {
                    enabled: state.songTracking.enabled,
                    locked: state.songTracking.locked,
                    autoDetect: state.songTracking.autoDetect,
                    externalLyrics: state.songTracking.externalLyrics,
                    status: DEFAULT_SONG_TRACKING.status,
                },
                visualizerEnabled: state.visualizerEnabled,
                // The alternate output's configuration is a setup decision — which
                // display or NDI source, resolution, alpha, layout, design — so it
                // has to survive a restart. `enabled` does not: the NDI sender and
                // the output window live in the Rust side, which starts fresh, so a
                // remembered `true` would show an enabled output that isn't running
                // — the same lie as a badge claiming frames are going out.
                alternateOutput: { ...state.alternateOutput, enabled: false },
            }),
        }
    )
)
