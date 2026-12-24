import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { StageControls } from '../StageControls'
import { useAppStore } from '../../../store/appStore'
import { DEFAULT_ALTERNATE_OUTPUT } from '../../../types/alternateOutput'

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('StageControls', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        useAppStore.setState({
            stageMessage: '', speakerTimer: null,
            alternateOutput: { ...DEFAULT_ALTERNATE_OUTPUT, enabled: true, layout: 'stage' },
        })
    })
    afterEach(() => vi.useRealTimers())

    it('is only there while a stage display is on', () => {
        const { container } = render(<StageControls />)
        expect(container.firstChild).not.toBeNull()
        act(() => useAppStore.getState().updateAlternateOutput({ enabled: false }))
        expect(container.firstChild).toBeNull()
        act(() => useAppStore.getState().updateAlternateOutput({ enabled: true, layout: 'follow' }))
        expect(container.firstChild).toBeNull()
    })

    it('keeps a message up until it is replaced or cleared', () => {
        render(<StageControls />)
        const input = screen.getByRole('textbox', { name: 'Stage message' })
        expect(screen.getByRole('button', { name: 'Show' })).toBeDisabled()
        fireEvent.change(input, { target: { value: '  Please wrap up  ' } })
        fireEvent.submit(input)
        expect(useAppStore.getState().stageMessage).toBe('Please wrap up')
        expect(input).toHaveValue('')
        act(() => { vi.advanceTimersByTime(3_600_000) })
        expect(useAppStore.getState().stageMessage).toBe('Please wrap up')
        click('Clear stage message')
        expect(useAppStore.getState().stageMessage).toBe('')
    })

    it('runs the speaker timer from start to over time', () => {
        render(<StageControls />)
        fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '1' } })
        click('Start')
        expect(screen.getByRole('timer')).toHaveTextContent('01:00')
        act(() => { vi.advanceTimersByTime(65_000) })
        expect(screen.getByRole('timer')).toHaveTextContent('+00:05')
        expect(screen.getByRole('timer').className).toContain('text-red-500')
        click('+1 min')
        act(() => { vi.advanceTimersByTime(0) })
        expect(screen.getByRole('timer')).toHaveTextContent('00:55')
        click('Pause')
        act(() => { vi.advanceTimersByTime(60_000) })
        expect(screen.getByRole('timer')).toHaveTextContent('00:55')
        click('Resume')
        click('Reset')
        expect(screen.getByRole('timer')).toHaveTextContent('01:00')
        expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument()
        click('Remove speaker timer')
        expect(useAppStore.getState().speakerTimer).toBeNull()
    })

    it('refuses a time that makes no sense', () => {
        render(<StageControls />)
        for (const value of ['', '0', '-5', '1.5', '999']) {
            fireEvent.change(screen.getByRole('spinbutton'), { target: { value } })
            expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled()
        }
    })
})
