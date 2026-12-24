import type { Emitter, EventType } from 'mitt'
import type { TextAnimation } from '../lib/animation/textBuildIn'

// ==================== App Events Type ====================

export type AppEvents = {
    'live-transfer': Slide
    'new-text': Slide | undefined | [Slide]
    'new-bible': Slide | undefined | [Slide]
    'new-hymn': Slide | undefined | [Slide]
    'new-song': Slide | undefined | [Slide]
    'new-slide': undefined
    'new-media': Slide | undefined | [Slide]
    'new-youtube-video': Slide | undefined | [Slide]
    'new-vimeo-video': Slide | undefined | [Slide]
    'new-library': Slide | undefined | [Slide]
    'new-templates': Slide | undefined | [Slide]
    'new-alert': Slide | undefined | [Slide]
    'add-song': Slide | undefined | [Slide]
    'remove-alert': undefined
    'new-countdown': Slide | undefined | [Slide]
    'new-lower-third': Slide | undefined | [Slide]
    'new-search-bible': Slide | undefined | [Slide]
    'go-live': undefined
    'close-live-window': undefined
    'open-settings': undefined
    'new-active-slide': Slide
    'delete-slide': Slide
    'select-slides': undefined
    'show-changelog': undefined
    'refresh-slides': undefined
    'start-countdown': undefined
    'restart-countdown': undefined
    'stop-countdown': undefined
    'media-seek': number
    'app-loading': boolean
    'goto-verse': number
    'delete-schedule-slides': undefined
    'selected-schedule': Schedule
    'open-schedule-modal': undefined
    'toggle-dark-mode': undefined
    'join-community': undefined
    'open-invite-modal': undefined
    'live-slide-id-transfer': string
    'live-active-slides-transfer': Slide[]
    'live-settings-transfer': AppSettings
    'quick-actions-focus': undefined
    'upload-offline-slides': undefined
    'batch-update-slides': undefined
    'open-shortcuts': undefined
    'import-pptx': undefined
    'promote-active-slide-live': undefined
}

// ==================== Core Types ====================

export interface User {
    _id: string
    fullname: string
    email: string
    role: string
    avatar: string
    theme: string
    createdAt: string
    updatedAt: string
    churchId: string
    emailVerified?: boolean
    subscription?: {
        plan: 'free' | 'pro'
        startDate: string
        endDate: string | null
    }
}

export interface Church {
    _id: string
    name: string
    type: string
    address: string
    pastor: string
    userIds?: string[]
    users: User[]
    storageUsed?: number
    subscriptionPlan: 'free' | 'pro'
}

export interface Slide {
    _id?: string
    id: string
    index: number
    name: string
    type: string
    layout: string
    userId: string
    churchId: string
    scheduleId: string
    contents: string[]
    backgroundType?: string
    background?: string
    backgroundVideoKey?: string | null
    backgroundStorageId?: string | null
    localFilePath?: string
    /** Web-only counterpart to `localFilePath` — an IndexedDB-backed local media library entry with no Convex copy. */
    localMediaId?: string
    title?: string
    songId?: string
    hasChorus?: boolean
    data?: Song | Scripture | Hymn | DictionaryEntry | Countdown | ExtendedFileT | ExternalVideo | PptxSlideData
    slideStyle?: SlideStyle
    saved?: boolean
    lockedBy?: string
    lockedAt?: number
    createdAt?: string
    updatedAt?: string
    // Verse tracking for songs/hymns
    verseIndex?: number
    totalVerses?: number
    verseLabel?: string
    // Which verse numbers from a bible slide's `data.content` are actually
    // rendered in `contents`. undefined = every verse in data.content is
    // rendered (the historical behavior, unchanged for slides that never
    // set this).
    displayVerseNumbers?: number[]
}

export interface Template {
    _id: string
    name: string
    description?: string
    slideId: string | Slide
    createdBy: string
    category: 'announcement' | 'worship' | 'sermon' | 'prayer' | 'general'
    thumbnail?: string
    createdAt: string
    updatedAt: string
}

export interface Schedule {
    _id: string
    name: string
    authorId: string
    editorIds: string[]
    churchId: string
    lastUpdated?: string
    createdAt?: string
    updatedAt?: string
}

export interface Alert {
    _id?: string
    id: string
    title?: string
    icon?: string
    style?: string
    background?: string
    content: string
    duration: number
    priority: 'low' | 'medium' | 'high'
    createdAt?: string
}

export interface Countdown {
    _id?: string
    id: string
    time: string
    timeLeft: string
    content: string
}

export interface QuickAction {
    icon: string
    name: string
    desc: string
    action: string
    type?: string
    unreleased?: boolean
    bibleBookIndex?: string
    bibleChapterAndVerse?: string
    hymnIndex?: string
    searchableOnly?: boolean
    meta?: string
    tier?: 'free' | 'pro'
    /** Needs the desktop app; shown disabled on the web. */
    desktopOnly?: boolean
}

export interface Scripture {
    label: string
    labelShortFormat: string
    version: string
    content: string | BibleVerse[]
}

export interface BibleVerse {
    book: string
    chapter: string
    verse: string
    scripture: string
}

export interface VerseEmbedding {
    reference: string
    book: string
    bookNumber: number
    chapter: number
    verse: number
    text: string
    embedding: number[]
    fragmentType?: string
    fragmentIndex?: number
    embeddingVersion?: string
}

export interface BibleVersion {
    id: string
    name: string
    isDownloaded: boolean
    copyrightContent: string
    isPublicDomain?: boolean
    verseCount?: number
    fileSize?: number
    hasFile?: boolean
}

export interface Hymn {
    number: string
    title: string
    chorus: string
    verses: string[]
    author: string
    source: string
    meta: string
}

// ==================== Dictionary ====================

/** What a pack is for — drives grouping and the panel's filter chips. */
export type DictionaryPackKind = 'bible' | 'lexicon' | 'english'

/**
 * A bundled dictionary, as described by `public/dictionaries/manifest.json`.
 * Built by `scripts/build-dictionary-packs.mjs`.
 */
export interface DictionaryPack {
    id: string
    name: string
    /** Short label for filter chips and slide labels ("Easton's", "Greek"). */
    shortName: string
    kind: DictionaryPackKind
    /** Publication year of the source work, shown alongside the name. */
    year?: string
    entryCount: number
    /** Shard file basenames present for this pack, e.g. ["a","b",…,"_"]. */
    shards: string[]
    license: string
    /** Credit line the panel must show — some packs are CC BY / CC BY-SA. */
    attribution: string
    sourceUrl?: string
}

export interface DictionaryManifest {
    format: number
    builtAt?: string
    packs: DictionaryPack[]
}

/** One numbered meaning within an entry. */
export interface DictionarySense {
    text: string
    /** "KJV usage", "Derivation" — absent for a plain definition. */
    label?: string
}

/**
 * A single dictionary entry, expanded from the compact on-disk form (see the
 * key legend in scripts/build-dictionary-packs.mjs).
 */
export interface DictionaryEntry {
    /** Normalised lookup key — uppercase, unaccented ("AARON", "G26"). */
    key: string
    /** Headword as it should be displayed and projected. */
    word: string
    packId: string
    senses: DictionarySense[]
    /** Scripture references cited by the entry, e.g. ["Exodus 4:14"]. */
    refs?: string[]
    /** Transliteration for lexicon entries ("agápē"). */
    transliteration?: string
    /** Lemma in the original script ("ἀγάπη"). */
    lemma?: string
    /** Strong's number ("G26"). */
    strongs?: string
}

/**
 * Structural type of a song section, used by the predictive lyric tracker to
 * key positions and by the arrangement editor to label blocks.
 */
export type SongSectionType =
    | 'verse'
    | 'chorus'
    | 'prechorus'
    | 'bridge'
    | 'tag'
    | 'intro'
    | 'ending'
    | 'other'

/**
 * A structured block of a song (a verse, chorus, etc.). This is the tracker's
 * unit of "position": it knows which section and which line within it is live.
 * Derived from the freeform `Song.lyrics` string via parseLyricsIntoSections().
 */
export interface SongSection {
    /** Stable id within the song, e.g. "v1", "c1", "b1". */
    id: string
    type: SongSectionType
    /** Human label, e.g. "Verse 1", "Chorus". */
    label?: string
    /** Ordinal for repeated section types (Verse 1 vs Verse 2). */
    number?: number
    lines: string[]
    /** Optional link to the slides row used to render this section. */
    slideId?: string
}

export interface Song {
    _id?: string
    id: string
    lyrics: string
    title: string
    artist: string
    album?: string
    cover?: string
    author?: string
    verses?: string[]
    /**
     * Structured sections parsed from `lyrics`. Optional and additive — songs
     * without this fall back to the freeform `lyrics`/`verses` splitting.
     */
    sections?: SongSection[]
    /**
     * Default play order as a list of `SongSection.id`s, e.g.
     * ["v1","c1","v2","c1","c1","b1","c1"]. A live session may override this
     * with its own arrangement. Absent => freeform/section-order playback.
     */
    defaultArrangement?: string[]
    isPublic?: boolean
    createdBy?: string
    churchId?: string
    createdAt?: string
    updatedAt?: string
    /**
     * For a song saved on this device (id `local_…` or `ew_…`): the server song
     * it is uploaded to, once linked. The device keeps its own id so service
     * orders that reference the song keep working; the server copy is hidden
     * from this device's list in its favour. See `songSync.ts`.
     */
    serverId?: string
    /** 'pending' while this device has changes the server hasn't received. */
    syncState?: 'pending' | 'synced'
}

export interface ExternalVideo {
    url: string
    type: string
    name?: string
    thumbnail?: string
}

/** What a slide imported from PowerPoint keeps from its deck (`lib/import/pptxToSlides`). */
export interface PptxSlideData {
    source: 'pptx'
    deckName: string
    /** 1-based, as PowerPoint numbers it. */
    slideNumber: number
    notes?: string
}

export interface Media {
    id: string
    content?: unknown
    remoteUrl?: string
    data?: ArrayBuffer | File | string | ExternalVideo
    createdAt?: string
    updatedAt?: string
}

export interface BackgroundVideo {
    id: string
    url: string
}

export interface LibraryItem {
    id: string
    type: string
    content: Slide | Song
    createdAt?: string
    updatedAt?: string
}

export interface SlideStyle {
    blur?: number
    brightness?: number
    alignment?: string
    font?: string
    linesPerSlide?: number
    fontSize?: number
    fontSizePercent?: number
    backgroundFillType?: string
    repeatMedia?: boolean
    isMediaPlaying?: boolean
    mediaSeekPosition?: number
    /** Changes with every seek command, so seeking to the same spot twice (Restart, Restart) still seeks. */
    mediaSeekNonce?: number
    /** A running countdown's end (epoch ms); see utils/countdown. */
    countdownEndsAt?: number
    /** Time left on a paused countdown (ms); set only while paused. */
    countdownPausedRemainingMs?: number
    isMediaMuted?: boolean
    windowPadding?: {
        left?: number
        right?: number
        top?: number
        bottom?: number
    }
    lettercase?: string
    lineSpacing?: string
    textOutlined?: boolean
    bibleVersion?: string
    // Lower Third settings
    lowerThirdStyle?: 'standard' | 'minimalist' | 'accent-bar' | 'gradient-bar'
    lowerThirdPosition?: 'left' | 'center' | 'right'
    /** How a lower third's text builds in (lib/animation/textBuildIn). */
    textAnimation?: TextAnimation
    lowerThirdAccentColor?: string
    lowerThirdSubtitle?: string
    // Verse reference position
    verseRefPosition?: 'top' | 'bottom'
    // Verse reference style
    verseRefColor?: string
    verseRefBold?: boolean
    verseRefItalic?: boolean
    verseRefUnderline?: boolean
    verseRefSizePercent?: number
}

export interface Advert {
    _id: string
    title: string
    url: string
    image: string
    createdAt: string
    updatedAt: string
}

export interface ExtendedFileT extends File {
    blob?: Blob
    url: string
    isExternal?: boolean
    thumbnail?: string
}

// ==================== Settings Types ====================

export interface DefaultBackgroundConfig {
    backgroundType: string
    background: string
    backgroundVideoKey: string | null
}

/** A verse the sermon listener heard, as shared through the live session
 *  (mirrors `heardVerseValidator` in convex/schema.ts). */
export interface HeardVerse {
    reference: string
    book: string
    chapter: number
    verseStart: number
    verseEnd?: number
    /** The translation the listening device was using. */
    version?: string
    /** When it was heard, in ms since the epoch. */
    heardAt: number
}

/** Default template ids per slide type, as a live session's operator set
 *  them (mirrors `sessionDefaultTemplatesValidator` in convex/schema.ts). */
export interface SessionDefaultTemplates {
    scripture?: string | null
    song?: string | null
    hymn?: string | null
    dictionary?: string | null
    text?: string | null
}

/** The church logo the output rests on, as a reference to a copy on this computer. */
export interface OutputLogo {
    /** The chosen file's name. */
    name: string
    /** Desktop: the copy's path in the app's media folder. */
    localFilePath?: string
    /** Browser: the image's id in IndexedDB. */
    localMediaId?: string
}

export interface AppSettings {
    appVersion: string
    defaultBibleVersion: string
    /** Operator's preferred Bible-version order (version ids). Drives the
     *  numbered version slots / chips on the live verse navigator; versions not
     *  listed fall back after these in their default order. */
    bibleVersionOrder?: string[]
    defaultFont: string
    defaultBackground: {
        default?: DefaultBackgroundConfig
        hymn: DefaultBackgroundConfig
        song: DefaultBackgroundConfig
        bible: DefaultBackgroundConfig
        text: DefaultBackgroundConfig
    }
    slideStyles: SlideStyle
    bibleVersions: Array<unknown>
    animations?: boolean
    footnotes?: boolean
    songAndHymnLabelsVisibility: boolean
    liveWindowFullscreen?: boolean
    liveOutputMonitorId?: string | null
    /** Shown while the output is cleared or empty; black without one. */
    outputLogo?: OutputLogo | null
    motionlessSlides?: boolean
    transitionInterval?: number
    /** How text slides change on the output: a fade, or a word morph. */
    slideTransition?: 'fade' | 'morph'
    alertLimit?: number
    // Default template IDs per slide type. Only the first five are read (see
    // `useSlideCreation`); the rest are retained so values persisted by an older
    // build — which offered rows for them that never did anything — can still be
    // read back and cleared rather than becoming unreachable junk.
    defaultTemplates?: {
        scripture?: string | null
        hymn?: string | null
        song?: string | null
        dictionary?: string | null
        text?: string | null
        /** @deprecated not a slide type — never applied. */
        sermon?: string | null
        /** @deprecated not a slide type — never applied. */
        announcement?: string | null
        /** @deprecated not a slide type — never applied. */
        prayer?: string | null
        /** @deprecated countdown slides don't consult templates yet. */
        countdown?: string | null
    }
    // Sermon Listener Settings
    sermonListener?: {
        /** Enable sermon listener feature */
        enabled?: boolean
        /** Transcription provider: 'web-speech' | 'native' */
        transcriptionProvider?: 'web-speech' | 'native'
        /** Enable VAD (Voice Activity Detection) for smart chunking - works with desktop-whisper */
        useVAD?: boolean
        /** Auto-show: put heard verses on air without waiting for the operator. */
        autoDisplay?: boolean
        /**
         * Which heard verses auto-show puts up: only references the speaker
         * named in full (`clear`, the default), or likely matches too.
         */
        autoDisplayLevel?: 'clear' | 'likely'
        /** Auto-lookup detected verses */
        autoLookup?: boolean
        /** Language for speech recognition */
        language?: string
        /** Audio capture source: 'microphone' | 'system' */
        captureSource?: 'microphone' | 'system'
        /** Selected microphone device ID (browser deviceId or native device name) */
        selectedMicrophoneId?: string
        /**
         * Which input channel to take from a multi-channel interface, 0-based.
         * Undefined averages all channels, which is right for an ordinary mic
         * and wrong for a desk that sends a vocal aux on one channel and the
         * front-of-house mix on another. Desktop capture only.
         */
        inputChannel?: number
        /** Selected Whisper model id (catalog id, e.g. "base.en", "small.en"). */
        whisperModel?: string
        /** Act on spoken commands ("next verse", "switch to NIV", …) heard in
         *  the sermon audio. Defaults to on. The Bible panel's push-to-talk
         *  search always honors commands regardless of this setting. */
        enableVoiceCommands?: boolean
        /**
         * Keep the session's audio on disk so a poor transcript can be redone
         * later with a better model.
         *
         * Off unless a church deliberately turns it on. This records a room —
         * congregational prayer, a testimony, children — not one person's own
         * voice, so it is a decision for someone with the authority to make it
         * rather than a default. Audio stays on this machine; deleting a
         * session deletes it. See `plan/dictation-mode-and-distribution.md`
         * §5.3.
         */
        recordSessions?: boolean
        /**
         * How long recordings are kept: 'never' | 'last10' | 'days30' |
         * 'months3' | 'months12'. Applied on app start, sparing starred
         * sessions. 45 minutes of 16 kHz mono is roughly 86 MB, so weekly
         * services reach several GB a year — this is not optional in practice.
         */
        recordingRetention?: string
    }
    /**
     * Dictation — speak into whatever Selah input has focus, driven by a
     * system-wide hotkey. Shares the local transcription engine with the sermon
     * listener, so the two cannot run at once (see `useDictation`).
     */
    dictation?: {
        /** Master switch. Off unregisters the hotkey entirely. */
        enabled?: boolean
        /** Tauri accelerator, e.g. "CommandOrControl+Shift+D". */
        hotkey?: string
        /**
         * `push-to-talk` records while the key is held — safest mid-service,
         * since the mic cannot be left open. `toggle` starts on one press and
         * stops on the next, which suits longer dictation.
         */
        mode?: 'push-to-talk' | 'toggle'
        /**
         * Model id, separate from the sermon listener's on purpose. Dictation is
         * latency-sensitive in a way a sermon transcript is not — the operator is
         * watching a cursor — so the right default here is a fast small model,
         * and sharing one setting would force a bad default on one of them.
         */
        model?: string
        /** Native device name; falls back to the sermon listener's choice. */
        selectedMicrophoneId?: string
        /** BCP-47 tag, or omitted/'auto' to let the model detect. */
        language?: string
        /**
         * Hard ceiling on one dictation, in seconds. A push-to-talk release can
         * genuinely go missing — the key is swallowed by a focus change, or the
         * app loses the keyboard — and without this the session records until
         * someone notices. Also bounds a `toggle` session left running.
         */
        maxSeconds?: number
    }
    /**
     * Optional OpenAI-compatible LLM for transcript cleanup + verse extraction.
     * Entirely optional: when `enabled` is false or fields are blank, the app
     * uses only its offline local detection. API key is stored locally.
     */
    llm?: {
        enabled?: boolean
        /** Selected provider id (see llmProviders); 'custom' uses an explicit baseUrl. */
        provider?: string
        /** Base URL up to `/v1`. Preset from the provider; user-set for 'custom'. */
        baseUrl?: string
        apiKey?: string
        model?: string
    }
    /** Default collaboration mode for live sessions */
    defaultCollaborationMode?: 'strict' | 'moderated' | 'open'
}

// ==================== App State Types ====================

export interface AppState {
    activeAdvert: Advert | null
    schedules: Schedule[]
    activeSchedule: Schedule | null
    activeSlides: Slide[]
    liveOutputSlidesId: string[] | null
    liveSlideId: string | null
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
}

// ==================== Slide Content Types ====================

export const slideTypes = {
    song: 'song',
    hymn: 'hymn',
    bible: 'bible',
    dictionary: 'dictionary',
    text: 'text',
    media: 'media',
    countdown: 'countdown',
} as const

export const libraryTypes = {
    song: 'song',
    slide: 'slide',
} as const

export const slideLayoutTypes = {
    heading_sub: 'heading-and-subtitle',
    full_text: 'full-text',
    two_column: 'two-column',
    bible: 'bible',
    dictionary: 'dictionary',
    countdown: 'countdown',
    empty: 'empty',
    lower_third: 'lower-third',
} as const

export const backgroundTypes = {
    image: 'image',
    video: 'video',
    color: 'color',
    gradient: 'gradient',
    external: 'external',
} as const

export const backgroundFillTypes = {
    crop: 'crop',
    fit: 'fit',
    stretch: 'stretch',
} as const

// ==================== App Wide Actions ====================

export const appWideActions = {
    liveTransfer: 'live-transfer',
    newText: 'new-text',
    newBible: 'new-bible',
    newHymn: 'new-hymn',
    newDictionary: 'new-dictionary',
    newSong: 'new-song',
    newSlide: 'new-slide',
    newMedia: 'new-media',
    newYouTubeVideo: 'new-youtube-video',
    newVimeoVideo: 'new-vimeo-video',
    newLibrary: 'new-library',
    newTemplates: 'new-templates',
    newAlert: 'new-alert',
    addSong: 'add-song',
    removeAlert: 'remove-alert',
    newCountdown: 'new-countdown',
    newLowerThird: 'new-lower-third',
    newSearchBible: 'new-search-bible',
    goLive: 'go-live',
    closeLiveWindow: 'close-live-window',
    openSettings: 'open-settings',
    newActiveSlide: 'new-active-slide',
    deleteSlide: 'delete-slide',
    selectSlides: 'select-slides',
    showChangelog: 'show-changelog',
    refreshSlides: 'refresh-slides',
    startCountdown: 'start-countdown',
    restartCountdown: 'restart-countdown',
    stopCountdown: 'stop-countdown',
    mediaSeek: 'media-seek',
    appLoading: 'app-loading',
    gotoVerse: 'goto-verse',
    deleteScheduleSlides: 'delete-schedule-slides',
    selectedSchedule: 'selected-schedule',
    openScheduleModal: 'open-schedule-modal',
    toggleDarkMode: 'toggle-dark-mode',
    joinCommunity: 'join-community',
    openInviteModal: 'open-invite-modal',
    liveSlideIdTransfer: 'live-slide-id-transfer',
    liveActiveSlidesTransfer: 'live-active-slides-transfer',
    liveSettingsTransfer: 'live-settings-transfer',
    quickActionsFocus: 'quick-actions-focus',
    uploadOfflineSlides: 'upload-offline-slides',
    batchUpdateSlides: 'batch-update-slides',
    openShortcutsModal: 'open-shortcuts',
    importPptx: 'import-pptx',
} as const

// ==================== Bible Books ====================

export const bibleBooks = [
    'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy',
    'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel',
    '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra',
    'Nehemiah', 'Esther', 'Job', 'Psalms', 'Proverbs',
    'Ecclesiastes', 'Song of Solomon', 'Isaiah', 'Jeremiah', 'Lamentations',
    'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos',
    'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk',
    'Zephaniah', 'Haggai', 'Zechariah', 'Malachi',
    'Matthew', 'Mark', 'Luke', 'John', 'Acts',
    'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians',
    'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians', '1 Timothy',
    '2 Timothy', 'Titus', 'Philemon', 'Hebrews', 'James',
    '1 Peter', '2 Peter', '1 John', '2 John', '3 John',
    'Jude', 'Revelation'
] as const

// This is a fallback list of bible versions with copyright info, actual data is gotten from API
export const bibleVersionObjects: BibleVersion[] = [
    {
        id: 'KJV',
        name: 'King James Version',
        isDownloaded: false,
        copyrightContent: 'Scripture taken from the King James Version. Public Domain',
        isPublicDomain: true,
    },
    {
        id: 'ASV',
        name: 'American Standard Version',
        isDownloaded: false,
        copyrightContent: 'Scripture taken from the American Standard Version. Public Domain',
        isPublicDomain: true,
    },
    {
        id: 'YLT',
        name: "Young's Literal Translation",
        isDownloaded: false,
        copyrightContent: "Scripture taken from the Young's Literal Translation. Public Domain",
        isPublicDomain: true,
    },
    {
        id: 'WEB',
        name: 'World English Bible',
        isDownloaded: false,
        copyrightContent: 'Scripture taken from the World English Bible. Public Domain',
        isPublicDomain: true,
    },
    {
        id: 'NKJV',
        name: 'New King James Version',
        isDownloaded: false,
        copyrightContent: 'Scripture taken from the New King James Version®. Copyright © 1982 by Thomas Nelson. All rights reserved.',
        isPublicDomain: false,
    },
    {
        id: 'NIV',
        name: 'New International Version',
        isDownloaded: false,
        copyrightContent: 'Scriptures taken from the Holy Bible, New International Version®, NIV®. Copyright © 1973, 1978, 1984, 2011 by Biblica, Inc.™ All rights reserved worldwide.',
        isPublicDomain: false,
    },
    {
        id: 'AMP',
        name: 'Amplified Bible',
        isDownloaded: false,
        copyrightContent: 'All Scripture quotations, unless otherwise indicated, are taken from the Amplified Bible, Copyright © 2015 by The Lockman Foundation.',
        isPublicDomain: false,
    },
    {
        id: 'NLT',
        name: 'New Living Translation',
        isDownloaded: false,
        copyrightContent: 'Scripture quotations marked (NLT) are taken from the Holy Bible, New Living Translation, copyright ©1996, 2004, 2015 by Tyndale House Foundation.',
        isPublicDomain: false,
    },
    {
        id: 'CEV',
        name: 'Contemporary English Version',
        isDownloaded: false,
        copyrightContent: 'Scripture quotations marked (CEV) are from the Contemporary English Version Copyright © 1991, 1992, 1995 by American Bible Society.',
        isPublicDomain: false,
    },
    {
        id: 'MSG',
        name: 'The Message',
        isDownloaded: false,
        copyrightContent: 'Scripture taken from THE MESSAGE. Copyright © 1993, 1994, 1995, 1996, 2000, 2001, 2002.',
        isPublicDomain: false,
    },
    {
        id: 'NASB',
        name: 'New American Standard Bible',
        isDownloaded: false,
        copyrightContent: 'Scripture quotations taken from the (NASB®) New American Standard Bible®, Copyright © 1960, 1971 by The Lockman Foundation',
        isPublicDomain: false,
    },
    {
        id: 'TPT',
        name: 'The Passion Translation',
        isDownloaded: false,
        copyrightContent: 'Scripture quotations marked TPT are from The Passion Translation®. Copyright © 2017, 2018, 2020 by Passion & Fire Ministries, Inc.',
        isPublicDomain: false,
    },
    {
        id: 'YBCV',
        name: 'Yoruba YBCV (Bibeli Mimọ)',
        isDownloaded: false,
        copyrightContent: 'Scripture quotations taken from the Yoruba Bible Crowther Version © The Bible Society of Nigeria, 2012',
        isPublicDomain: false,
    },
]

// ==================== Quick Actions ====================

export const quickActionsArr: QuickAction[] = [
    {
        icon: 'i-bx-bible',
        name: 'Display Bible',
        desc: 'Select and open scriptures',
        action: appWideActions.newBible,
        meta: '',
        bibleBookIndex: '1',
        type: slideTypes.bible,
        tier: 'free',
    },
    {
        icon: 'i-bx-search',
        name: 'Search Whole Bible',
        desc: 'Full text search of the scriptures',
        action: appWideActions.newSearchBible,
        meta: '',
        type: slideTypes.bible,
        tier: 'free',
    },
    {
        icon: 'i-bx-church',
        name: 'Display Hymns',
        desc: 'Find verses and chorus to all hymns',
        action: appWideActions.newHymn,
        meta: '',
        type: slideTypes.hymn,
        tier: 'free',
    },
    {
        icon: 'i-lucide-book-a',
        name: 'Dictionary',
        desc: 'Define a word, name or place on screen',
        action: appWideActions.newDictionary,
        meta: 'dictionary define definition meaning lexicon greek hebrew strongs easton smith webster word study',
        type: slideTypes.dictionary,
        tier: 'free',
    },
    {
        icon: 'i-lucide-music-2',
        name: 'Add Song',
        desc: 'Save songs to your personal library',
        action: appWideActions.addSong,
        meta: '',
        tier: 'free',
    },
    {
        icon: 'i-bx-library',
        name: 'My Library',
        desc: 'Save your favorite songs, slides',
        action: appWideActions.newLibrary,
        meta: 'save files images pictures videos songs documents',
        type: slideTypes.media,
        tier: 'free',
    },
    {
        icon: 'i-bx-music',
        name: 'Search song lyrics',
        desc: 'Find lyrics to any song, native too',
        action: appWideActions.newSong,
        meta: '',
        type: slideTypes.song,
        tier: 'pro',
    },
    {
        icon: 'i-bx-text',
        name: 'Create Text Slide',
        desc: 'Create slides with notes and more',
        action: appWideActions.newSlide,
        meta: '',
        type: slideTypes.text,
        tier: 'free',
    },
    {
        icon: 'i-bx-image',
        name: 'Add Media',
        desc: 'Display image, video or audio media',
        action: appWideActions.newMedia,
        meta: '',
        type: slideTypes.media,
        tier: 'pro',
    },
    {
        icon: 'i-bx-slideshow',
        name: 'Import PowerPoint',
        desc: 'Turn a .pptx deck into editable slides',
        action: appWideActions.importPptx,
        meta: 'powerpoint pptx ppsx keynote google slides import deck presentation',
        tier: 'pro',
        desktopOnly: true,
    },
    {
        icon: 'i-bx-slideshow',
        name: 'Slide Templates',
        desc: 'Use pre-made, fancy slide templates',
        action: appWideActions.newTemplates,
        meta: 'template preset saved design layout',
        tier: 'pro',
    },
    {
        icon: 'i-bx-bell',
        name: 'Add Banners/Alert',
        desc: 'Notify your audience without disruption',
        action: appWideActions.newAlert,
        meta: '',
        tier: 'pro',
    },
    {
        icon: 'i-bx-trash',
        name: 'Remove Alert',
        desc: 'Remove current alert',
        action: appWideActions.removeAlert,
        searchableOnly: true,
        meta: 'trash alert remove banner',
        tier: 'pro',
    },
    {
        icon: 'i-bx-time',
        name: 'Add Countdown Timer',
        desc: 'Engage your church with countdown',
        action: appWideActions.newCountdown,
        meta: '',
        type: slideTypes.countdown,
        tier: 'pro',
    },
    {
        icon: 'i-lucide-panel-bottom',
        name: 'Add Lower Third',
        desc: 'Display speaker name, title, or reference',
        action: appWideActions.newLowerThird,
        meta: 'lower third name title speaker overlay banner',
        type: slideTypes.text,
        tier: 'pro',
    },
    {
        icon: 'i-mdi-youtube',
        name: 'Add YouTube Video',
        desc: 'Embed YouTube videos in your schedule',
        action: appWideActions.newYouTubeVideo,
        meta: 'youtube external video embed',
        type: slideTypes.media,
        tier: 'pro',
    },
    {
        icon: 'i-mdi-vimeo',
        name: 'Add Vimeo Video',
        desc: 'Embed Vimeo videos in your schedule',
        action: appWideActions.newVimeoVideo,
        meta: 'vimeo external video embed',
        type: slideTypes.media,
        tier: 'pro',
    },
    {
        icon: 'i-bx-cog',
        name: 'Open App Settings',
        desc: 'Customize account, profile, slide, bible settings',
        action: appWideActions.openSettings,
        meta: 'app payment bible slide profile settings',
        tier: 'free',
    },
    {
        icon: 'i-bx-calendar-plus',
        name: 'Create New Schedule',
        desc: 'Start a whole new service project',
        action: appWideActions.openScheduleModal,
        meta: 'new schedule service fresh start',
        tier: 'free',
    },
    {
        icon: 'i-bx-moon',
        name: 'Toggle Dark Mode',
        desc: 'Switch between light and dark theme',
        action: appWideActions.toggleDarkMode,
        meta: 'toggle dark light mode app settings theme',
        searchableOnly: true,
        tier: 'free',
    },
    {
        icon: 'i-bx-user-plus',
        name: 'Invite to Workspace',
        desc: 'Invite teammates to your workspace',
        action: appWideActions.openInviteModal,
        meta: 'teammates share link invite workspace',
        searchableOnly: true,
        tier: 'pro',
    },
    {
        icon: 'i-bxs-keyboard',
        name: 'Shortcuts & Hotkeys',
        desc: 'Open shortcuts and hotkeys modal',
        action: appWideActions.openShortcutsModal,
        meta: 'shortcut Cmd Ctrl hotkey keyboard mouse',
        searchableOnly: true,
        tier: 'free',
    },
]

/** A page of the settings modal. */
export type SettingsTab = 'display' | 'live' | 'templates' | 'bible' | 'profile' | 'billing' | 'storage' | 'updates' | 'shortcuts' | 'sermon-listener' | 'team' | 'migration' | 'admin-bible' | 'admin-sermon'
