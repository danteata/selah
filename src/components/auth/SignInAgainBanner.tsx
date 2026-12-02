import { useNavigate } from 'react-router-dom'
import { UserX } from 'lucide-react'
import { useAuthGate } from '../../providers/AuthGateProvider'

/**
 * The studio opened offline as the person last signed in here, and Clerk,
 * reachable again, says nobody is signed in: the session ran out or was ended
 * from another device. The desk carries on untouched and changes keep waiting;
 * this stays until they sign in, and is never dismissed or acted on for them,
 * so the desk can't be pulled away from under a service.
 */
export function SignInAgainBanner() {
    const { gate } = useAuthGate()
    const navigate = useNavigate()

    if (gate.kind !== 'offline-studio' || !gate.signInNeeded) return null

    return (
        <div
            role="status"
            className="flex items-center justify-between gap-3 border-b px-4 py-2 text-sm border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/40 dark:bg-amber-900/15 dark:text-amber-300"
        >
            <div className="flex items-center gap-2">
                <UserX aria-hidden className="w-4 h-4 flex-shrink-0" />
                <span>You've been signed out. Sign in again to sync your changes.</span>
            </div>
            <button
                type="button"
                onClick={() => navigate('/login')}
                className="rounded-md bg-black/10 px-2.5 py-1 text-xs font-medium hover:bg-black/20 dark:bg-white/10 dark:hover:bg-white/20"
            >
                Sign in
            </button>
        </div>
    )
}
