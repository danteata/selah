import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import type { TranscriptSegment } from '../../../types/sermon-listener'

const h = vi.hoisted(() => ({
    desktop: false,
    save: vi.fn(),
    writeTextFile: vi.fn(),
}))
vi.mock('../../../platform', () => ({ isDesktop: () => h.desktop }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: h.save }))
vi.mock('@tauri-apps/plugin-fs', () => ({ writeTextFile: h.writeTextFile }))

import { exportTranscript, saveTranscriptFile, transcriptFileName } from '../transcriptExport'

const segments: TranscriptSegment[] = [
    { id: 'a', text: 'Turn with me to John 3.', startMs: 0, endMs: 1999.6, source: 'whisper' },
    { id: 'b', text: 'For God so loved the world.', startMs: 3_661_234.5, endMs: 3_665_000, source: 'whisper' },
]
const meta = { title: 'Sunday Service', date: '2026-12-20', provider: 'native' }

describe('exportTranscript', () => {
    it('writes valid subtitle times when the engine reports fractions', () => {
        const srt = exportTranscript('srt', segments, meta)
        expect(srt).toContain('1\n00:00:00,000 --> 00:00:02,000\nTurn with me to John 3.')
        expect(srt).toContain('2\n01:01:01,235 --> 01:01:05,000\nFor God so loved the world.')
    })

    it('starts web captions with the required header', () => {
        expect(exportTranscript('vtt', segments, meta)).toMatch(/^WEBVTT\n\n1\n00:00:00\.000 --> /)
    })

    it('lists the heard verses after the plain text', () => {
        const text = exportTranscript('txt', segments, meta, [{ reference: 'John 3:16' }])
        expect(text).toContain('Turn with me to John 3. For God so loved the world.')
        expect(text).toContain('- John 3:16')
    })
})

describe('transcriptFileName', () => {
    it('keeps letters outside English and drops characters a path cannot hold', () => {
        expect(transcriptFileName('srt', { ...meta, title: 'Ɔdɔ: Part 1/2' })).toBe('Ɔdɔ_Part_1_2_2026-12-20.srt')
    })

    it('falls back when the title has nothing usable', () => {
        expect(transcriptFileName('txt', { ...meta, title: '///' })).toBe('Transcript_2026-12-20.txt')
    })
})

describe('saveTranscriptFile', () => {
    beforeEach(() => {
        h.desktop = false
        h.save.mockReset()
        h.writeTextFile.mockReset()
    })
    afterEach(() => vi.restoreAllMocks())

    it('writes to the place chosen on the desktop', async () => {
        h.desktop = true
        h.save.mockResolvedValue('/tmp/service.srt')
        await expect(saveTranscriptFile('srt', segments, meta)).resolves.toBe(true)
        expect(h.save).toHaveBeenCalledWith(expect.objectContaining({ defaultPath: 'Sunday_Service_2026-12-20.srt' }))
        expect(h.writeTextFile).toHaveBeenCalledWith('/tmp/service.srt', expect.stringContaining('John 3'))
    })

    it('writes nothing when the save dialog is closed', async () => {
        h.desktop = true
        h.save.mockResolvedValue(null)
        await expect(saveTranscriptFile('txt', segments, meta)).resolves.toBe(false)
        expect(h.writeTextFile).not.toHaveBeenCalled()
    })

    it('downloads in a browser', async () => {
        const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
        URL.createObjectURL = vi.fn(() => 'blob:x')
        URL.revokeObjectURL = vi.fn()
        await expect(saveTranscriptFile('vtt', segments, meta)).resolves.toBe(true)
        expect(click).toHaveBeenCalledOnce()
        expect(h.save).not.toHaveBeenCalled()
    })
})
