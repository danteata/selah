import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { TranscriptExportMenu } from '../TranscriptExportMenu'

afterEach(cleanup)

describe('TranscriptExportMenu', () => {
    it('exports in the format picked', () => {
        const onExport = vi.fn()
        render(<TranscriptExportMenu hasTimings onExport={onExport} />)
        fireEvent.click(screen.getByText('Subtitles (.srt)'))
        expect(onExport).toHaveBeenCalledWith('srt')
    })

    it('keeps subtitles off without timings, and text on', () => {
        const onExport = vi.fn()
        render(<TranscriptExportMenu hasTimings={false} onExport={onExport} />)
        fireEvent.click(screen.getByText('Subtitles (.srt)'))
        fireEvent.click(screen.getByText('Web captions (.vtt)'))
        expect(onExport).not.toHaveBeenCalled()
        fireEvent.click(screen.getByText('Plain text (.txt)'))
        expect(onExport).toHaveBeenCalledWith('txt')
    })
})
