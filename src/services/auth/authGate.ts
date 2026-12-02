/**
 * What the app shows at `/` while it works out who is signed in.
 *
 * Clerk answers that question, but only once its script has downloaded and
 * it has checked the session with its servers. Offline neither happens, and
 * the app used to sit on "Signing you in" for ever. Now, once it is clear
 * Clerk won't answer soon, the desktop app opens the studio as the person
 * last signed in on this computer, from what it cached when they were online,
 * and only someone who has never signed in here is asked to connect.
 *
 * Pure, so every combination can be tested without Clerk.
 */

/** Clerk's own load status (`useClerk().status`). */
export type ClerkLoadStatus = 'loading' | 'ready' | 'degraded' | 'error'

/** The person this computer last had signed in, as cached while online. */
export interface RememberedSignIn {
    clerkId: string
    fullname: string
}

export interface AuthGateInput {
    isDesktop: boolean
    clerkStatus: ClerkLoadStatus
    /** Clerk's answer; only meaningful once it has loaded. */
    isSignedIn: boolean | undefined
    /** The operating system says there is no network at all. */
    browserOffline: boolean
    /** Long enough has passed that a slow or captive connection counts as none. */
    waitedTooLong: boolean
    /** `undefined` while it is still being read from this computer. */
    remembered: RememberedSignIn | null | undefined
    /** The studio already opened offline this run: never take it away again. */
    enteredOffline: boolean
    /** Signed out while offline; Clerk itself hasn't been told yet. */
    pendingSignOut: boolean
}

export type AuthGate =
    /** Not decided yet: keep showing "Signing you in". */
    | { kind: 'waiting' }
    /** Clerk confirms someone is signed in. */
    | { kind: 'signed-in' }
    /** Clerk confirms nobody is signed in. */
    | { kind: 'signed-out' }
    /**
     * The studio, as the remembered person, without Clerk's word for it.
     * `signInNeeded`: Clerk has since answered that nobody is signed in (the
     * session expired or was ended elsewhere), so changes can't be sent until
     * they sign in again.
     */
    | { kind: 'offline-studio'; remembered: RememberedSignIn; signInNeeded: boolean }
    /** Desktop, offline, and nobody has ever signed in on this computer. */
    | { kind: 'first-sign-in' }
    /** Web, and Clerk can't be reached. */
    | { kind: 'unreachable' }

export function resolveAuthGate(input: AuthGateInput): AuthGate {
    const { clerkStatus, isDesktop, enteredOffline, pendingSignOut } = input
    const remembered = pendingSignOut ? null : input.remembered
    const signedIn = !!input.isSignedIn && !pendingSignOut

    // `degraded` means Clerk loaded but couldn't reach everything it needed;
    // its "signed out" then may only mean "couldn't check", so only a signed-in
    // answer is trusted from it.
    const clerkAnswered = clerkStatus === 'ready' || clerkStatus === 'degraded'
    if (clerkAnswered && signedIn) return { kind: 'signed-in' }

    if (clerkStatus === 'ready') {
        if (enteredOffline && remembered) {
            return { kind: 'offline-studio', remembered, signInNeeded: true }
        }
        return { kind: 'signed-out' }
    }

    // Clerk hasn't answered (or can't). Once the studio is open, it stays open.
    if (enteredOffline && remembered) {
        return { kind: 'offline-studio', remembered, signInNeeded: false }
    }

    const givenUp =
        input.browserOffline ||
        clerkStatus === 'error' ||
        clerkStatus === 'degraded' ||
        input.waitedTooLong
    if (!givenUp) return { kind: 'waiting' }

    if (!isDesktop) return { kind: 'unreachable' }
    if (remembered === undefined) return { kind: 'waiting' }
    if (remembered) return { kind: 'offline-studio', remembered, signInNeeded: false }
    return { kind: 'first-sign-in' }
}
