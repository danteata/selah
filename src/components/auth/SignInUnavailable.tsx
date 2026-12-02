import { useState } from 'react'
import { RefreshCw, WifiOff } from 'lucide-react'
import { useAuthGate } from '../../providers/AuthGateProvider'
import { useOnlineStatus } from '../../hooks/offline/useOnlineStatus'

interface SignInUnavailableProps {
    /**
     * `first-sign-in`: the desktop app, offline, and nobody has signed in on
     * this computer yet, so there is no one to open the studio as.
     * `unreachable`: the web app, which can't sign anyone in without Clerk.
     */
    reason: 'first-sign-in' | 'unreachable'
}

const COPY = {
    'first-sign-in': {
        title: 'Connect to the internet to sign in for the first time',
        body: 'Once you have signed in on this computer, Selah opens without the internet too.',
    },
    unreachable: {
        title: "Can't reach Selah",
        body: 'Check your internet connection.',
    },
} as const

/**
 * Shown instead of an endless "Signing you in" when sign-in can't happen.
 *
 * It carries on by itself: the auth gate keeps trying Clerk while there is a
 * network, and this screen gives way the moment Clerk answers. Retry only
 * makes that happen now rather than at the next attempt.
 */
export function SignInUnavailable({ reason }: SignInUnavailableProps) {
    const { retrySignIn } = useAuthGate()
    const { isOffline } = useOnlineStatus()
    const [tried, setTried] = useState(false)
    const copy = COPY[reason]

    return (
        <div
            role="alert"
            className="min-h-screen flex flex-col items-center justify-center gap-6 px-6 bg-[var(--bg-primary)] text-center"
        >
            <span
                className="text-3xl font-semibold tracking-tight leading-none text-[var(--text-primary)]"
                style={{ fontFamily: "'Crimson Pro', Georgia, serif" }}
            >
                Selah
            </span>

            <div className="flex flex-col items-center gap-2 max-w-sm">
                <WifiOff aria-hidden className="w-5 h-5 text-[var(--text-muted)]" />
                <h1 className="text-base font-medium text-[var(--text-primary)]">{copy.title}</h1>
                <p className="text-sm text-[var(--text-secondary)]">{copy.body}</p>
            </div>

            <button
                type="button"
                onClick={() => {
                    setTried(true)
                    retrySignIn()
                }}
                className="flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium text-white bg-[var(--accent-teal)] hover:brightness-110 transition-all"
            >
                <RefreshCw aria-hidden className="w-4 h-4" />
                Retry
            </button>

            <p className="text-xs text-[var(--text-muted)]" aria-live="polite">
                {isOffline
                    ? 'No network on this computer. Selah carries on when one is back.'
                    : tried
                        ? 'Trying again…'
                        : 'Trying again automatically.'}
            </p>
        </div>
    )
}
