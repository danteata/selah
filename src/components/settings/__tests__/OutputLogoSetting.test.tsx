import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { toast } from 'sonner'
import { useAppStore } from '../../../store/appStore'
import { OutputLogoSetting } from '../OutputLogoSetting'

const m = vi.hoisted(() => ({ pick: vi.fn(), remove: vi.fn() }))
vi.mock('../../../services/outputLogo', () => ({ pickOutputLogo: m.pick, deleteOutputLogo: m.remove }))
vi.mock('../../../hooks/useOutputLogoUrl', () => ({ useOutputLogoUrl: () => null }))

const logo = () => useAppStore.getState().settings.outputLogo
const setLogo = (outputLogo: { name: string } | null) =>
    useAppStore.setState((state) => ({ settings: { ...state.settings, outputLogo } }))

describe('OutputLogoSetting', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        setLogo(null)
    })

    it('saves a chosen logo without losing a setting changed meanwhile', async () => {
        m.pick.mockImplementation(async () => {
            useAppStore.getState().setDefaultFont('Lora')
            return { name: 'new.png' }
        })
        render(<OutputLogoSetting />)
        fireEvent.click(screen.getByRole('button', { name: 'Choose logo' }))
        await waitFor(() => expect(logo()?.name).toBe('new.png'))
        expect(useAppStore.getState().settings.defaultFont).toBe('Lora')
        expect(m.remove).not.toHaveBeenCalled()
    })

    it('deletes the old copy when replaced or removed', async () => {
        setLogo({ name: 'old.png' })
        m.pick.mockResolvedValue({ name: 'new.png' })
        render(<OutputLogoSetting />)
        fireEvent.click(screen.getByRole('button', { name: 'Replace logo' }))
        await waitFor(() => expect(m.remove).toHaveBeenCalledWith({ name: 'old.png' }))
        fireEvent.click(await screen.findByRole('button', { name: 'Remove' }))
        expect(logo()).toBeNull()
        expect(m.remove).toHaveBeenLastCalledWith({ name: 'new.png' })
    })

    it('keeps the logo when the dialog is closed or the file is refused', async () => {
        setLogo({ name: 'old.png' })
        const error = vi.spyOn(toast, 'error').mockImplementation(() => '')
        m.pick.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('too big'))
        render(<OutputLogoSetting />)
        const replace = screen.getByRole('button', { name: 'Replace logo' })
        fireEvent.click(replace)
        await waitFor(() => expect(replace).toBeEnabled())
        fireEvent.click(replace)
        await waitFor(() => expect(error).toHaveBeenCalled())
        expect(logo()?.name).toBe('old.png')
        expect(m.remove).not.toHaveBeenCalled()
    })
})
