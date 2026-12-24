import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { DetectedVersesBar } from '../DetectedVersesBar'
import { useSermonListenerContext } from '../SermonListenerContext'

vi.mock('../../../store/appStore', () => ({
    useAppStore: vi.fn((selector: any) => {
        const state = {
            openBibleFromSermon: vi.fn(),
        }
        return selector ? selector(state) : state
    }),
}))

vi.mock('../SermonListenerContext', () => ({
    useSermonListenerContext: vi.fn(() => ({
        detectedVerses: [],
        currentVerse: null,
        currentScripture: null,
        isListening: false,
        isSpeechDetected: false,
        setCurrentDetectedVerse: vi.fn(),
        displayCurrentVerse: vi.fn(),
        removeVerse: vi.fn(),
    })),
}))

describe('DetectedVersesBar', () => {
    it('renders nothing when no detected verses and not listening', () => {
        render(<DetectedVersesBar />)
        expect(screen.queryByText('Detected Verses')).not.toBeInTheDocument()
    })

    it('says why each verse is there, and marks the ones the speaker did not name', () => {
        const heard = (reference: string, over: object) => {
            const [, book, chapter, verse] = /^(.+) (\d+):(\d+)$/.exec(reference)!
            return { raw: reference, reference, book, chapter: Number(chapter), verseStart: Number(verse), startIndex: 0, endIndex: 0, confidence: 'high', isBestMatch: true, ...over }
        }
        const romans = heard('Romans 8:28', { detectionType: 'semantic' })
        vi.mocked(useSermonListenerContext).mockReturnValueOnce({
            detectedVerses: [heard('John 3:16', { detectionType: 'regex', named: 'verse' }), romans],
            currentVerse: romans,
            currentScripture: { content: [] },
            isListening: true,
        } as never)
        render(<DetectedVersesBar />)

        expect(screen.getByText('Matches the words quoted')).toBeInTheDocument()
        const named = screen.getByTitle('Named by the speaker')
        expect(named).toHaveTextContent('John 3:16')
        expect(named).not.toHaveTextContent('?')
        expect(screen.getAllByTitle('Matches the words quoted').some((el) => el.textContent?.includes('?'))).toBe(true)
    })
})
