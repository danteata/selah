import type { OutputLogo, Slide } from '../../types'
import { explainMediaFailure, mediaFailureText } from '../../utils/mediaFailure'
import type { CheckResult } from './result'

/** Where a picture or video can come from, in the order the output tries them. */
export interface MediaSources {
    /** Uploaded to the cloud. `saved` says whether this computer now has a copy. */
    cloud: (storageId: string) => Promise<{ url: string; saved: boolean } | null>
    /** Kept in this browser. */
    stored: (localMediaId: string) => Promise<string | null>
    /** A file on this computer, or a web address. Empty when it can't be reached from here. */
    address: (background: string, localFilePath?: string) => Promise<string>
    /** Null once it loads, or why it didn't. */
    load: (url: string, kind: 'picture' | 'video') => Promise<string | null>
    online: () => boolean
}

type Media = Pick<Slide, 'name' | 'backgroundType' | 'background' | 'backgroundStorageId' | 'localFilePath' | 'localMediaId'>
type Finding = { name: string; why: string; blocks: boolean } | null

const AT_ONCE = 4
const DRAWN_BY_SELAH = /^(motion:|#|(linear|radial|conic)-gradient)/

/** Whether every picture and video in the service order will show on this computer. */
export async function checkMedia(
    slides: Slide[],
    logo: OutputLogo | null | undefined,
    sources: MediaSources,
    signal: AbortSignal,
    onProgress: (done: number, total: number) => void = () => {},
): Promise<CheckResult> {
    if (slides.length === 0) return { status: 'attention', detail: 'There are no slides in the service order.' }

    const media: Media[] = slides.filter(needsLoading)
    if (logo) media.push({ ...logo, name: 'Church logo', backgroundType: 'image' })
    const count = `${slides.length} ${slides.length === 1 ? 'slide' : 'slides'}`
    if (media.length === 0) return { status: 'ok', detail: `${count}, none with pictures or videos to load.` }

    // The same background is often on many slides.
    const checked = new Map<string, Promise<Finding>>()
    const findings: Finding[] = new Array(media.length).fill(null)
    let next = 0
    let done = 0
    const work = async () => {
        while (next < media.length && !signal.aborted) {
            const index = next++
            const item = media[index]
            const key = [item.backgroundType, item.backgroundStorageId, item.localMediaId, item.localFilePath, item.background].join('|')
            const finding = checked.get(key) ?? examine(item, sources)
            checked.set(key, finding)
            const result = await finding
            findings[index] = result && { ...result, name: item.name || 'Untitled slide' }
            onProgress(++done, media.length)
        }
    }
    await Promise.all(Array.from({ length: AT_ONCE }, work))

    const items = findings.filter((finding) => finding !== null)
    if (items.length === 0) return { status: 'ok', detail: `${count}. Every picture and video loads.` }
    const blocked = items.filter((item) => item.blocks)
    const list = [...blocked, ...items.filter((item) => !item.blocks)].map(({ name, why }) => ({ name, why }))
    return blocked.length > 0
        ? { status: 'problem', detail: `${blocked.length} of ${media.length} pictures and videos won't show.`, items: list }
        : { status: 'attention', detail: 'Everything loads, but some of it needs the internet.', items: list }
}

function needsLoading(slide: Slide): boolean {
    if (slide.backgroundType === 'external' || slide.backgroundStorageId || slide.localMediaId || slide.localFilePath) return true
    return !!slide.background && !DRAWN_BY_SELAH.test(slide.background)
}

async function examine(item: Media, sources: MediaSources): Promise<Finding> {
    const kind = item.backgroundType === 'video' ? 'video' : 'picture'
    const found = (why: string, blocks = true) => ({ name: '', why, blocks })
    const needsInternet = (why: string) => found(why, !sources.online())

    if (item.backgroundType === 'external') return needsInternet('Plays from YouTube or Vimeo, so it needs the internet.')

    let why: string | null = null
    if (item.backgroundStorageId) {
        const file = await sources.cloud(item.backgroundStorageId).catch(() => null)
        why = file ? await sources.load(file.url, kind) : "Couldn't be fetched from the cloud. Check the internet connection."
        if (file && !why) return file.saved ? null : needsInternet('Not saved on this computer, so it needs the internet.')
    }
    if (item.localMediaId) {
        const url = await sources.stored(item.localMediaId).catch(() => null)
        const failure = url ? await sources.load(url, kind) : mediaFailureText('elsewhere', kind)
        if (!failure) return null
        why ??= failure
    }
    const background = item.background ?? ''
    // An address made for one sitting, which the stored copy above replaces.
    const isStale = !!item.localMediaId && background.startsWith('blob:')
    if (item.localFilePath || (background && !isStale && !DRAWN_BY_SELAH.test(background))) {
        const url = await sources.address(background, item.localFilePath)
        const failure = url ? await sources.load(url, kind) : mediaFailureText('elsewhere', kind)
        if (!failure) {
            return isOnTheWeb(url) ? needsInternet('Comes from a web address, so it needs the internet.') : null
        }
        why ??= failure
    }
    return why ? found(why) : null
}

/** Desktop files are served from asset.localhost on Windows. */
function isOnTheWeb(url: string): boolean {
    return /^https?:\/\//i.test(url) && !/^https?:\/\/asset\.localhost\//i.test(url) && !url.startsWith(window.location.origin)
}

const LOAD_TIMEOUT_MS = 15_000

/** Load a picture or video the way the output does, and say why if it won't. */
export function loadMedia(url: string, kind: 'picture' | 'video'): Promise<string | null> {
    return new Promise((resolve) => {
        const element = kind === 'video' ? document.createElement('video') : new Image()
        const finish = (why: string | null) => {
            clearTimeout(timer)
            element.onerror = null
            if (element instanceof HTMLVideoElement) {
                element.onloadedmetadata = null
                element.removeAttribute('src')
                element.load()
            }
            resolve(why)
        }
        const timer = setTimeout(() => finish('Took too long to load.'), LOAD_TIMEOUT_MS)
        element.onerror = () => {
            const error = element instanceof HTMLVideoElement ? element.error : null
            void explainMediaFailure(url, error).then((failure) => finish(mediaFailureText(failure, kind)))
        }
        if (element instanceof HTMLVideoElement) {
            element.muted = true
            element.preload = 'metadata'
            // Sound but no picture this computer can decode: no error, just black.
            element.onloadedmetadata = () => finish(
                element.videoWidth === 0 && element.duration > 0 ? mediaFailureText('format', kind) : null,
            )
        } else {
            element.onload = () => finish(null)
        }
        element.src = url
    })
}
