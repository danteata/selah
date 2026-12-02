import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAuth, useClerk } from '@clerk/clerk-react'
import { isDesktop } from '../platform'
import { useOnlineStatus } from '../hooks/offline/useOnlineStatus'
import { clearCachedAuthSession, getCachedAuthSession } from '../hooks/useIndexedDB'
import { clearSignedOutUser } from '../services/auth/signOutCleanup'
import {
    resolveAuthGate,
    type AuthGate,
    type ClerkLoadStatus,
    type RememberedSignIn,
} from '../services/auth/authGate'

/**
 * How long to wait for Clerk before treating the connection as none. The same
 * as the Convex health check's timeout: a captive portal or a link too slow to
 * use shouldn't hold the desk back longer than no network at all would.
 */
const GIVE_UP_AFTER_MS = 8_000
/** While Clerk is unreachable, how often to try it again. */
const RETRY_EVERY_MS = 20_000
/** Signed out offline: Clerk is told the next time it can be reached. */
const PENDING_SIGN_OUT_KEY = 'selah:pending-sign-out'

interface AuthGateContextValue {
    gate: AuthGate
    /** The remembered person's Clerk id while Clerk itself can't say. */
    offlineClerkId: string | null
    /** The remembered person's name while Clerk itself can't say. */
    offlineName: string | null
    /** Keep Convex offline: there is no Clerk token for it to use. */
    forceConvexOffline: boolean
    /** Try reaching Clerk again now. */
    retrySignIn: () => void
    /** Sign out without Clerk: forget this person here, tell Clerk later. */
    signOutOffline: () => Promise<void>
}

const AuthGateContext = createContext<AuthGateContextValue>({
    gate: { kind: 'waiting' },
    offlineClerkId: null,
    offlineName: null,
    forceConvexOffline: false,
    retrySignIn: () => {},
    signOutOffline: async () => {},
})

// eslint-disable-next-line react-refresh/only-export-components -- hook exported beside its provider
export function useAuthGate() {
    return useContext(AuthGateContext)
}

function readPendingSignOut(): boolean {
    try { return localStorage.getItem(PENDING_SIGN_OUT_KEY) === 'true' } catch { return false }
}

function writePendingSignOut(pending: boolean): void {
    try {
        if (pending) localStorage.setItem(PENDING_SIGN_OUT_KEY, 'true')
        else localStorage.removeItem(PENDING_SIGN_OUT_KEY)
    } catch {
        // Storage unavailable: Clerk's session outlives this sign-out, as it
        // did before there was an offline sign-out at all.
    }
}

/** clerk-react's loader; public on the object `useClerk` returns, but untyped. */
type RetryableClerk = { loaded: boolean; status?: ClerkLoadStatus; loadClerkJS?: () => Promise<unknown> }

export function AuthGateProvider({ children }: { children: ReactNode }) {
    const clerk = useClerk()
    const { isSignedIn } = useAuth()
    const { isOffline: browserOffline, isOnline } = useOnlineStatus()
    const desktop = isDesktop()

    const clerkStatus: ClerkLoadStatus = (clerk as unknown as RetryableClerk).status
        ?? (clerk.loaded ? 'ready' : 'loading')

    const [waitedTooLong, setWaitedTooLong] = useState(false)
    useEffect(() => {
        const timer = setTimeout(() => setWaitedTooLong(true), GIVE_UP_AFTER_MS)
        return () => clearTimeout(timer)
    }, [])

    // The person last signed in on this computer: the newest cached session.
    // Signing out clears it, so it is always someone who is still signed in
    // here. Only the desktop app opens offline, so the web never reads it.
    const [remembered, setRemembered] = useState<RememberedSignIn | null | undefined>(desktop ? undefined : null)
    useEffect(() => {
        if (!desktop) return
        let cancelled = false
        getCachedAuthSession()
            .then((session) => {
                if (cancelled) return
                setRemembered(session?.clerkId ? { clerkId: session.clerkId, fullname: session.fullname } : null)
            })
            .catch((err) => {
                console.warn('[authGate] remembered sign-in not read:', err)
                if (!cancelled) setRemembered(null)
            })
        return () => { cancelled = true }
    }, [desktop])

    const [pendingSignOut, setPendingSignOut] = useState(readPendingSignOut)
    const [enteredOffline, setEnteredOffline] = useState(false)

    const gate = resolveAuthGate({
        isDesktop: desktop,
        clerkStatus,
        isSignedIn,
        browserOffline,
        waitedTooLong,
        remembered,
        enteredOffline,
        pendingSignOut,
    })

    // Once open, the offline studio stays open whatever Clerk says next.
    useEffect(() => {
        if (gate.kind === 'offline-studio' && !enteredOffline) setEnteredOffline(true)
    }, [gate.kind, enteredOffline])

    // Clerk says nobody is signed in on a normal start: whoever was remembered
    // was signed out elsewhere or their session ran out. Forget them, so the
    // next offline start doesn't open the studio as someone no longer signed in.
    useEffect(() => {
        if (!desktop || gate.kind !== 'signed-out' || pendingSignOut || !remembered) return
        setRemembered(null)
        clearCachedAuthSession().catch((err) => console.warn('[authGate] remembered sign-in not cleared:', err))
    }, [desktop, gate.kind, pendingSignOut, remembered])

    // Ask clerk-react to load again. It gives up for good after one failure,
    // so without this a studio opened offline would never sign in, even with
    // the connection back.
    const retryingRef = useRef(false)
    const retrySignIn = useCallback(() => {
        const c = clerk as unknown as RetryableClerk
        if (c.loaded || retryingRef.current || typeof c.loadClerkJS !== 'function') return
        if (c.status === 'loading') return
        retryingRef.current = true
        void c.loadClerkJS().finally(() => { retryingRef.current = false })
    }, [clerk])

    const clerkUnavailable = clerkStatus === 'error'
    useEffect(() => {
        if (!clerkUnavailable || !isOnline) return
        retrySignIn()
        const interval = setInterval(retrySignIn, RETRY_EVERY_MS)
        return () => clearInterval(interval)
    }, [clerkUnavailable, isOnline, retrySignIn])

    // Finish a sign-out made offline, once Clerk can be reached.
    useEffect(() => {
        if (!pendingSignOut) return
        if (clerkStatus === 'ready' && !isSignedIn) {
            writePendingSignOut(false)
            setPendingSignOut(false)
            return
        }
        if (clerkStatus !== 'ready' || !isSignedIn || !isOnline) return
        clerk.signOut()
            .then(() => {
                writePendingSignOut(false)
                setPendingSignOut(false)
            })
            .catch((err) => console.warn('[authGate] sign-out not sent yet:', err))
    }, [pendingSignOut, clerkStatus, isSignedIn, isOnline, clerk])

    const signOutOffline = useCallback(async () => {
        writePendingSignOut(true)
        setPendingSignOut(true)
        setRemembered(null)
        setEnteredOffline(false)
        await clearSignedOutUser()
    }, [])

    const offlineStudio = gate.kind === 'offline-studio' ? gate : null
    const value = useMemo<AuthGateContextValue>(() => ({
        gate,
        offlineClerkId: offlineStudio?.remembered.clerkId ?? null,
        offlineName: offlineStudio?.remembered.fullname || null,
        forceConvexOffline: offlineStudio !== null,
        retrySignIn,
        signOutOffline,
        // `gate` is rebuilt every render; its fields are what matter.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }), [gate.kind, offlineStudio?.remembered.clerkId, offlineStudio?.remembered.fullname, offlineStudio?.signInNeeded, retrySignIn, signOutOffline])

    return <AuthGateContext.Provider value={value}>{children}</AuthGateContext.Provider>
}
