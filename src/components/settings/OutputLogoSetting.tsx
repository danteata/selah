import { useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { deleteOutputLogo, pickOutputLogo } from '../../services/outputLogo'
import { useAppStore } from '../../store/appStore'
import type { OutputLogo } from '../../types'
import { ClearedScreen } from '../live/ClearedScreen'

/** Choose the church logo shown while the output is cleared or empty. */
export function OutputLogoSetting() {
    const logo = useAppStore((state) => state.settings.outputLogo ?? null)
    const [busy, setBusy] = useState(false)

    const save = (next: OutputLogo | null) => {
        // Read at save time: another setting may have changed while the file
        // dialog was open.
        const { settings, setAppSettings } = useAppStore.getState()
        const previous = settings.outputLogo
        setAppSettings({ ...settings, outputLogo: next })
        if (previous) void deleteOutputLogo(previous)
    }

    const choose = async () => {
        setBusy(true)
        try {
            const picked = await pickOutputLogo()
            if (picked) save(picked)
        } catch (err) {
            toast.error("Couldn't use that logo", { description: err instanceof Error ? err.message : String(err) })
        } finally {
            setBusy(false)
        }
    }

    return (
        <div>
            <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300">Church logo</h4>
            <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">
                Shown on black when you clear the output and when nothing is on air. Kept on this computer.
            </p>
            <div className="flex items-center gap-3">
                <div className="relative aspect-video w-40 flex-shrink-0 overflow-hidden rounded-lg border border-gray-200 bg-black dark:border-gray-700">
                    <ClearedScreen logo={logo} />
                    {!logo && (
                        <span className="absolute inset-0 flex items-center justify-center text-[10px] text-white/50">Plain black</span>
                    )}
                </div>
                <div className="min-w-0 space-y-2">
                    {logo && <p className="truncate text-xs text-gray-600 dark:text-gray-400" title={logo.name}>{logo.name}</p>}
                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => void choose()}
                            disabled={busy}
                            className="flex items-center gap-1.5 rounded-lg border border-gray-200 px-2.5 py-1.5 text-sm text-gray-700 hover:border-gray-300 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:border-gray-600"
                        >
                            <ImagePlus className="h-3.5 w-3.5" />
                            {logo ? 'Replace logo' : 'Choose logo'}
                        </button>
                        {logo && (
                            <button
                                type="button"
                                onClick={() => save(null)}
                                disabled={busy}
                                className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-gray-500 hover:text-red-600 disabled:opacity-50 dark:text-gray-400"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                                Remove
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
