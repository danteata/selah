import { describe, expect, it } from 'vitest'
import { resolveAuthGate, type AuthGateInput } from '../authGate'

const ama = { clerkId: 'user_ama', fullname: 'Ama Mensah' }

function gate(overrides: Partial<AuthGateInput>) {
    return resolveAuthGate({
        isDesktop: true,
        clerkStatus: 'loading',
        isSignedIn: undefined,
        browserOffline: false,
        waitedTooLong: false,
        remembered: ama,
        enteredOffline: false,
        pendingSignOut: false,
        ...overrides,
    })
}

describe('resolveAuthGate', () => {
    it('waits for Clerk while it is still loading and nothing says to give up', () => {
        expect(gate({})).toEqual({ kind: 'waiting' })
    })

    it('follows Clerk once it has answered', () => {
        expect(gate({ clerkStatus: 'ready', isSignedIn: true })).toEqual({ kind: 'signed-in' })
        expect(gate({ clerkStatus: 'ready', isSignedIn: false })).toEqual({ kind: 'signed-out' })
    })

    describe('desktop, starting offline', () => {
        it('opens the studio as the remembered person as soon as the computer has no network', () => {
            expect(gate({ browserOffline: true })).toEqual({ kind: 'offline-studio', remembered: ama, signInNeeded: false })
        })

        it('does the same when Clerk failed to load, though the network is up', () => {
            expect(gate({ clerkStatus: 'error' })).toMatchObject({ kind: 'offline-studio' })
        })

        it('does the same once it has waited long enough on a slow connection', () => {
            expect(gate({ waitedTooLong: true })).toMatchObject({ kind: 'offline-studio' })
        })

        it("doesn't trust a degraded Clerk's 'signed out'", () => {
            expect(gate({ clerkStatus: 'degraded', isSignedIn: false })).toMatchObject({ kind: 'offline-studio' })
        })

        it('trusts a degraded Clerk that does have someone signed in', () => {
            expect(gate({ clerkStatus: 'degraded', isSignedIn: true })).toEqual({ kind: 'signed-in' })
        })

        it('asks to connect when nobody has signed in on this computer', () => {
            expect(gate({ browserOffline: true, remembered: null })).toEqual({ kind: 'first-sign-in' })
        })

        it('waits while the remembered person is still being read', () => {
            expect(gate({ browserOffline: true, remembered: undefined })).toEqual({ kind: 'waiting' })
        })
    })

    describe('once the studio opened offline', () => {
        it('stays open while Clerk still has not answered, even with the network back', () => {
            expect(gate({ enteredOffline: true })).toEqual({ kind: 'offline-studio', remembered: ama, signInNeeded: false })
        })

        it('becomes an ordinary sign-in when Clerk confirms someone', () => {
            expect(gate({ enteredOffline: true, clerkStatus: 'ready', isSignedIn: true })).toEqual({ kind: 'signed-in' })
        })

        it('stays open, asking for a sign-in, when Clerk says nobody is signed in', () => {
            expect(gate({ enteredOffline: true, clerkStatus: 'ready', isSignedIn: false }))
                .toEqual({ kind: 'offline-studio', remembered: ama, signInNeeded: true })
        })
    })

    describe('after signing out offline', () => {
        it('no longer opens the studio as that person', () => {
            expect(gate({ pendingSignOut: true, browserOffline: true, enteredOffline: true })).toEqual({ kind: 'first-sign-in' })
        })

        it("treats Clerk's still-live session as signed out until Clerk is told", () => {
            expect(gate({ pendingSignOut: true, clerkStatus: 'ready', isSignedIn: true })).toEqual({ kind: 'signed-out' })
        })
    })

    describe('web', () => {
        it('says Selah is unreachable instead of opening the studio', () => {
            expect(gate({ isDesktop: false, remembered: null, browserOffline: true })).toEqual({ kind: 'unreachable' })
            expect(gate({ isDesktop: false, remembered: null, waitedTooLong: true })).toEqual({ kind: 'unreachable' })
        })

        it('still waits while Clerk is loading normally', () => {
            expect(gate({ isDesktop: false, remembered: null })).toEqual({ kind: 'waiting' })
        })
    })
})
