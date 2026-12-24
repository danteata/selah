import type { ExportFormat } from '../../services/sermon-listener/transcriptExport'

const FORMATS: ReadonlyArray<{ format: ExportFormat; label: string; timed: boolean }> = [
    { format: 'txt', label: 'Plain text (.txt)', timed: false },
    { format: 'srt', label: 'Subtitles (.srt)', timed: true },
    { format: 'vtt', label: 'Web captions (.vtt)', timed: true },
    { format: 'json', label: 'Data (.json)', timed: false },
]

interface TranscriptExportMenuProps {
    /** False when the transcript has no timings, which subtitles can't do without. */
    hasTimings: boolean
    onExport: (format: ExportFormat) => void
}

/** The file formats a transcript can be saved in. */
export function TranscriptExportMenu({ hasTimings, onExport }: TranscriptExportMenuProps) {
    return (
        <div className="absolute right-0 top-7 z-20 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-600 py-1 min-w-[160px]">
            {FORMATS.map(({ format, label, timed }) => {
                const unavailable = timed && !hasTimings
                return (
                    <button
                        key={format}
                        onClick={() => onExport(format)}
                        disabled={unavailable}
                        title={unavailable ? 'This transcript has no timings' : undefined}
                        className="w-full px-3 py-1.5 text-left text-xs hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-50 disabled:hover:bg-transparent"
                    >
                        {label}
                    </button>
                )
            })}
        </div>
    )
}
