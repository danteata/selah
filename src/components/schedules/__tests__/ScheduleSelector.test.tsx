import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

const world = vi.hoisted(() => ({ user: { _id: 'me', churchId: 'c1' }, isAdmin: false, sessions: [] as { scheduleId: string }[] }))
const update = vi.hoisted(() => vi.fn())
const remove = vi.hoisted(() => vi.fn(async () => true))
const toast = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }))
vi.mock('sonner', () => ({ toast }))
vi.mock('convex/react', () => ({ useQuery: () => [], useConvex: () => ({ query: async () => world.sessions }) }))
vi.mock('../../../../convex/_generated/api', () => ({
    api: { presence: { getPresenceByChurch: 'presence' }, liveSessions: { getActiveSessionByChurch: 'sessions' } },
}))
vi.mock('../../../hooks/useUserRole', () => ({ useUserRole: () => ({ currentUser: world.user, isAdmin: world.isAdmin }) }))
vi.mock('../../../hooks/useAnalytics', () => ({ useAnalytics: () => ({ trackEvent: vi.fn() }) }))
vi.mock('../../../providers/ConvexConnectionProvider', () => ({ useConvexConnection: () => ({ isOffline: false }) }))
vi.mock('../../../hooks/useSchedules', () => ({
    useSchedules: () => ({
        schedules: [
            { _id: 'mine', name: 'Mine', authorId: 'me', editorIds: ['me'] },
            { _id: 'shared', name: 'Shared', authorId: 'them', editorIds: ['them', 'me'] },
            { _id: 'theirs', name: 'Theirs', authorId: 'them', editorIds: ['them'] },
        ],
        activeSchedule: null, setActiveSchedule: vi.fn(), updateSchedule: update, deleteSchedule: remove, churchId: 'c1', isLoading: false,
    }),
}))

import { useAppStore } from '../../../store/appStore'
import { ScheduleSelector } from '../ScheduleSelector'

const open = () => {
    render(<ScheduleSelector />)
    fireEvent.click(screen.getByRole('button', { name: 'No Schedule' }))
}
const names = (pattern: RegExp) => screen.queryAllByRole('button', { name: pattern }).map((button) => button.getAttribute('aria-label'))
const answer = async (button: string) => {
    const dialog = await screen.findByRole('alertdialog')
    await act(async () => { fireEvent.click(within(dialog).getByRole('button', { name: button })) })
}

describe('ScheduleSelector', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        world.isAdmin = false
        world.sessions = []
        useAppStore.setState({ activeSlides: [], liveSlideId: '' })
    })

    it('offers only what the server would allow', () => {
        open()
        expect(names(/^Rename/)).toEqual(['Rename Mine', 'Rename Shared'])
        expect(names(/^Delete/)).toEqual(['Delete Mine'])
    })

    it('offers an admin everything', () => {
        world.isAdmin = true
        open()
        expect(names(/^Delete/)).toHaveLength(3)
        expect(names(/^Rename/)).toHaveLength(3)
    })

    it('renames in place, and Escape leaves the name alone', () => {
        open()
        fireEvent.click(screen.getByRole('button', { name: 'Rename Mine' }))
        fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Changed' } })
        fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' })
        expect(update).not.toHaveBeenCalled()

        fireEvent.click(screen.getByRole('button', { name: 'Rename Mine' }))
        fireEvent.change(screen.getByRole('textbox'), { target: { value: '  Easter  ' } })
        fireEvent.submit(screen.getByRole('textbox'))
        expect(update).toHaveBeenCalledWith('mine', { name: 'Easter' })
    })

    it('deletes only after being asked, and says it is for the whole church', async () => {
        open()
        fireEvent.click(screen.getByRole('button', { name: 'Delete Mine' }))
        expect(await screen.findByText(/all its slides will be deleted for everyone in your church/)).toBeInTheDocument()
        await answer('Cancel')
        expect(remove).not.toHaveBeenCalled()

        fireEvent.click(screen.getByRole('button', { name: 'Delete Mine' }))
        await answer('Delete')
        expect(remove).toHaveBeenCalledWith('mine')
        await waitFor(() => expect(toast.success).toHaveBeenCalled())
    })

    it('does not claim success when the server refused', async () => {
        remove.mockResolvedValueOnce(false)
        open()
        fireEvent.click(screen.getByRole('button', { name: 'Delete Mine' }))
        await answer('Delete')
        expect(toast.success).not.toHaveBeenCalled()
    })

    const putOnAir = () => useAppStore.setState({ liveSlideId: 's1', activeSlides: [{ id: 's1', scheduleId: 'mine' }] as never })

    it("won't delete what the congregation is looking at", async () => {
        putOnAir()
        open()
        fireEvent.click(screen.getByRole('button', { name: 'Delete Mine' }))
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.any(String), { description: expect.stringContaining('on air') }))
        expect(screen.queryByRole('alertdialog')).toBeNull()
    })

    it('checks again after the question', async () => {
        open()
        fireEvent.click(screen.getByRole('button', { name: 'Delete Mine' }))
        await screen.findByRole('alertdialog')
        act(putOnAir)
        await answer('Delete')
        expect(remove).not.toHaveBeenCalled()
    })

    it("won't delete one a session on another desk started meanwhile", async () => {
        open()
        fireEvent.click(screen.getByRole('button', { name: 'Delete Mine' }))
        await screen.findByRole('alertdialog')
        world.sessions = [{ scheduleId: 'mine' }]
        await answer('Delete')
        expect(remove).not.toHaveBeenCalled()
    })

    it("won't delete one a live session is using", async () => {
        world.sessions = [{ scheduleId: 'mine' }]
        open()
        fireEvent.click(screen.getByRole('button', { name: 'Delete Mine' }))
        await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.any(String), { description: expect.stringContaining('live session') }))
    })
})
