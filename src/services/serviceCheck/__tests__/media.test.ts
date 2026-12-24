import { describe, expect, it, vi } from 'vitest'
import type { Slide } from '../../../types'
import { checkMedia, type MediaSources } from '../media'

const slide = (name: string, over: Partial<Slide> = {}) => ({ id: name, name, type: 'text', contents: [], ...over }) as Slide
const video = (name: string, over: Partial<Slide> = {}) => slide(name, { backgroundType: 'video', ...over })

function sources(over: Partial<MediaSources> = {}): MediaSources {
    return {
        cloud: async (id) => ({ url: `blob:${id}`, saved: true }),
        stored: async (id) => `blob:${id}`,
        address: async (background, path) => (path ? `asset://localhost/${path}` : background),
        load: async () => null,
        online: () => true,
        ...over,
    }
}
const check = (slides: Slide[], over: Partial<MediaSources> = {}, logo = null as never) =>
    checkMedia(slides, logo, sources(over), new AbortController().signal)

describe('checkMedia', () => {
    it('has nothing to load for backgrounds Selah draws', async () => {
        const load = vi.fn(async () => null)
        const result = await check([slide('a', { background: 'motion:galaxy' }), slide('b', { background: '#123' }), slide('c')], { load })
        expect(result).toEqual({ status: 'ok', detail: '3 slides, none with pictures or videos to load.' })
        expect(load).not.toHaveBeenCalled()
    })

    it('says so when the service order is empty', async () => {
        expect((await check([])).status).toBe('attention')
    })

    it('names a video that is on another computer', async () => {
        const why = "This video is on another computer."
        const result = await check([slide('Welcome'), video('Baptism', { localFilePath: '/Users/someone/b.mp4' })], { load: async () => why })
        expect(result).toEqual({ status: 'problem', detail: "1 of 1 pictures and videos won't show.", items: [{ name: 'Baptism', why }] })
    })

    it('is content when any copy of it loads, as the output is', async () => {
        const result = await check([video('Baptism', { backgroundStorageId: 'x', localMediaId: 'y' })], { cloud: async () => null })
        expect(result.status).toBe('ok')
    })

    it('says when the cloud copy could not be fetched', async () => {
        const result = await check([video('Baptism', { backgroundStorageId: 'x' })], { cloud: async () => { throw new Error('offline') } })
        expect(result.items?.[0].why).toContain('cloud')
        expect(result.status).toBe('problem')
    })

    it('warns about what needs the internet, and calls it a problem without it', async () => {
        const slides = [
            video('YouTube', { backgroundType: 'external' }),
            slide('Photo', { backgroundType: 'image', background: 'https://example.com/a.jpg' }),
            video('Too big to keep', { backgroundStorageId: 'x' }),
        ]
        const cloud = async () => ({ url: 'https://files.example.com/x', saved: false })
        const online = await check(slides, { cloud })
        expect(online.status).toBe('attention')
        expect(online.items?.map((item) => item.name)).toEqual(['YouTube', 'Photo', 'Too big to keep'])
        expect((await check(slides, { cloud, online: () => false })).status).toBe('problem')
    })

    it('does not call a Windows file a web address', async () => {
        const result = await check([video('Clip', { localFilePath: 'C:\\clip.mp4' })], { address: async () => 'http://asset.localhost/clip.mp4' })
        expect(result.status).toBe('ok')
    })

    it('ignores an address left from an earlier sitting when a stored copy exists', async () => {
        const address = vi.fn(async () => '')
        expect((await check([video('Clip', { background: 'blob:old', localMediaId: 'y' })], { address })).status).toBe('ok')
        expect(address).not.toHaveBeenCalled()
    })

    it('loads a background once however many slides share it, and names them all', async () => {
        const load = vi.fn(async () => 'No')
        const result = await check(['a', 'b', 'c'].map((name) => video(name, { localFilePath: '/x.mp4' })), { load })
        expect(load).toHaveBeenCalledTimes(1)
        expect(result.items?.map((item) => item.name)).toEqual(['a', 'b', 'c'])
    })

    it('includes the church logo', async () => {
        const result = await check([slide('a')], { load: async () => 'Gone' }, { name: 'logo.png', localFilePath: '/logo.png' } as never)
        expect(result.items).toEqual([{ name: 'Church logo', why: 'Gone' }])
    })
})
