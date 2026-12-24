import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
    desktop: true,
    pick: vi.fn(), openFiles: vi.fn(), copy: vi.fn(), removeFile: vi.fn(),
    saveBlob: vi.fn(), removeBlob: vi.fn(), forget: vi.fn(),
}))
vi.mock('../../platform', () => ({ isDesktop: () => m.desktop }))
vi.mock('../../utils/pickBackgroundAsset', () => ({ pickLocalBackgroundAsset: m.pick }))
vi.mock('../../utils/fileDialog', () => ({ openFileDialog: m.openFiles }))
vi.mock('../localMediaFiles', () => ({ copyIntoMediaLibrary: m.copy, deleteLocalMediaFile: m.removeFile }))
vi.mock('../../hooks/useIndexedDB', () => ({ saveLocalMediaBlob: m.saveBlob, deleteLocalMediaBlob: m.removeBlob }))
vi.mock('../../hooks/useLocalMediaBlobUrl', () => ({ forgetLocalMediaBlobUrl: m.forget }))

import { deleteOutputLogo, pickOutputLogo } from '../outputLogo'

describe('output logo', () => {
    beforeEach(() => {
        vi.resetAllMocks()
        m.desktop = true
    })

    it('keeps its own copy of the file on desktop', async () => {
        m.pick.mockResolvedValue({ name: 'logo.png', localFilePath: '/Downloads/logo.png' })
        m.copy.mockResolvedValue('/app/media-library/output-logo-1.png')
        expect(await pickOutputLogo()).toEqual({ name: 'logo.png', localFilePath: '/app/media-library/output-logo-1.png' })
        expect(m.copy).toHaveBeenCalledWith('/Downloads/logo.png', 'output-logo')
    })

    it('stores the image in the browser and refers to it by id', async () => {
        m.desktop = false
        const file = new File(['x'], 'logo.png', { type: 'image/png' })
        m.openFiles.mockResolvedValue([file])
        const logo = await pickOutputLogo()
        expect(logo).toEqual({ name: 'logo.png', localMediaId: expect.stringMatching(/^output-logo-/) })
        expect(m.saveBlob).toHaveBeenCalledWith(logo!.localMediaId, file)
    })

    it('refuses a file that is not an image', async () => {
        m.desktop = false
        m.openFiles.mockResolvedValue([new File(['x'], 'notes.pdf', { type: 'application/pdf' })])
        await expect(pickOutputLogo()).rejects.toThrow('Choose an image')
        expect(m.saveBlob).not.toHaveBeenCalled()
    })

    it('gives nothing when the dialog is closed', async () => {
        m.pick.mockResolvedValue(null)
        expect(await pickOutputLogo()).toBeNull()
        m.desktop = false
        m.openFiles.mockResolvedValue(null)
        expect(await pickOutputLogo()).toBeNull()
    })

    it('deletes the stored copy, and never throws', async () => {
        await deleteOutputLogo({ name: 'a', localFilePath: '/app/a.png' })
        expect(m.removeFile).toHaveBeenCalledWith('/app/a.png')
        await deleteOutputLogo({ name: 'b', localMediaId: 'b' })
        expect(m.removeBlob).toHaveBeenCalledWith('b')
        expect(m.forget).toHaveBeenCalledWith('b')
        vi.spyOn(console, 'warn').mockImplementation(() => {})
        m.removeBlob.mockRejectedValue(new Error('locked'))
        await expect(deleteOutputLogo({ name: 'b', localMediaId: 'b' })).resolves.toBeUndefined()
    })
})
