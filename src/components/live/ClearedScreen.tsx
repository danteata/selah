import { useState } from 'react'
import { useOutputLogoUrl } from '../../hooks/useOutputLogoUrl'
import type { OutputLogo } from '../../types'

interface ClearedScreenProps {
    logo?: OutputLogo | null
    className?: string
}

/**
 * What the congregation sees while the output is cleared, or when nothing is
 * on air: the church logo on black, or plain black. Fills its parent. The NDI
 * feed draws the same picture on a canvas (renderSlideToCanvas).
 */
export function ClearedScreen({ logo, className = '' }: ClearedScreenProps) {
    const url = useOutputLogoUrl(logo)
    // A logo that won't load leaves black, never a broken-image icon.
    const [failedUrl, setFailedUrl] = useState<string | null>(null)

    return (
        <div className={`absolute inset-0 flex items-center justify-center bg-black ${className}`} data-testid="cleared-screen">
            {url && url !== failedUrl && (
                <img
                    src={url}
                    alt=""
                    draggable={false}
                    onError={() => setFailedUrl(url)}
                    className="h-1/2 w-1/2 object-contain"
                />
            )}
        </div>
    )
}
