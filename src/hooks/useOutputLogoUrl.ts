import type { OutputLogo } from '../types'
import { useLocalBackground } from './useLocalBackground'
import { useLocalMediaBlobUrl } from './useLocalMediaBlobUrl'

/** The church logo's URL in this window, or null while there isn't one to show. */
export function useOutputLogoUrl(logo: OutputLogo | null | undefined): string | null {
    const fileUrl = useLocalBackground(logo?.localFilePath, logo?.localFilePath)
    const blobUrl = useLocalMediaBlobUrl(logo?.localMediaId)
    return blobUrl || fileUrl || null
}
