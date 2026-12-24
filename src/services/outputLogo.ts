/**
 * The church logo the output rests on when it is cleared, kept on this
 * computer. Settings hold only a reference to it: the settings travel to the
 * projector's window through a size-limited snapshot (see useLiveSync), which
 * an image embedded in them would overflow.
 */
import { saveLocalMediaBlob, deleteLocalMediaBlob } from '../hooks/useIndexedDB'
import { forgetLocalMediaBlobUrl } from '../hooks/useLocalMediaBlobUrl'
import { isDesktop } from '../platform'
import type { OutputLogo } from '../types'
import { openFileDialog } from '../utils/fileDialog'
import { pickLocalBackgroundAsset } from '../utils/pickBackgroundAsset'
import { copyIntoMediaLibrary, deleteLocalMediaFile } from './localMediaFiles'

const MAX_BYTES = 25 * 1024 * 1024

/**
 * Ask for an image and store a copy of it, so moving or deleting the original
 * doesn't lose the logo. Null when the operator closes the dialog; throws,
 * with a message fit to show, when the image can't be used.
 */
export async function pickOutputLogo(): Promise<OutputLogo | null> {
    if (isDesktop()) {
        const picked = await pickLocalBackgroundAsset('image')
        if (!picked?.localFilePath) return null
        return {
            name: picked.name,
            localFilePath: await copyIntoMediaLibrary(picked.localFilePath, 'output-logo'),
        }
    }

    const file = (await openFileDialog({ multiple: false, accept: 'image/*' }))?.[0]
    if (!file) return null
    // The browser's picker lets "All files" past the filter.
    if (!file.type.startsWith('image/')) throw new Error('Choose an image file, such as a PNG.')
    if (file.size > MAX_BYTES) throw new Error('Choose an image smaller than 25 MB.')
    const localMediaId = `output-logo-${crypto.randomUUID?.() ?? Date.now()}`
    await saveLocalMediaBlob(localMediaId, file)
    return { name: file.name, localMediaId }
}

/** Delete a stored logo's copy. Never fails: the setting is already gone. */
export async function deleteOutputLogo(logo: OutputLogo): Promise<void> {
    try {
        if (logo.localFilePath) await deleteLocalMediaFile(logo.localFilePath)
        if (logo.localMediaId) {
            await deleteLocalMediaBlob(logo.localMediaId)
            forgetLocalMediaBlobUrl(logo.localMediaId)
        }
    } catch (err) {
        console.warn('[outputLogo] could not delete the old logo:', err)
    }
}
