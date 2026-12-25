import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook } from '@testing-library/react'

const world = vi.hoisted(() => ({ isOffline: false }))
const mutation = vi.hoisted(() => vi.fn())
const enqueue = vi.hoisted(() => vi.fn(async () => {}))
vi.mock('convex/react', () => ({ useQuery: () => undefined, useMutation: () => mutation }))
vi.mock('../useUserRole', () => ({ useUserRole: () => ({ currentUser: { _id: 'u1', churchId: 'c1' } }) }))
vi.mock('../../providers/ConvexConnectionProvider', () => ({ useConvexConnection: () => world }))
vi.mock('../../services/sync/scheduleOutbox', async (original) => ({ ...await original<object>(), enqueueScheduleOp: enqueue }))

import { useAppStore } from '../../store/appStore'
import { useSchedules } from '../useSchedules'

const run = async (id: string) => {
    const { result } = renderHook(() => useSchedules())
    let deleted: boolean | undefined
    await act(async () => { deleted = await result.current.deleteSchedule(id) })
    return deleted
}
const ids = () => useAppStore.getState().schedules.map((schedule) => schedule._id)

describe('useSchedules.deleteSchedule', () => {
    beforeEach(() => {
        vi.clearAllMocks()
        mutation.mockReset().mockResolvedValue(true)
        world.isOffline = false
        const schedules = [{ _id: 'a', name: 'A' }, { _id: 'b', name: 'B' }, { _id: 'schedule_1', name: 'Local' }] as never[]
        useAppStore.setState({ schedules, activeSchedule: schedules[1], activeSlides: [{ id: 's', scheduleId: 'b' }] as never })
    })

    it('leaves nothing open when the open one goes', async () => {
        expect(await run('b')).toBe(true)
        expect(ids()).toEqual(['a', 'schedule_1'])
        expect(useAppStore.getState().activeSchedule).toBeNull()
        expect(useAppStore.getState().activeSlides).toEqual([])
    })

    it('keeps the open schedule when another goes', async () => {
        await run('a')
        expect(useAppStore.getState().activeSchedule?._id).toBe('b')
    })

    it('keeps the schedule and its slides when the server refuses', async () => {
        // The slides used to go first, and a refusal brought back only the name.
        mutation.mockRejectedValue(new Error('no'))
        vi.spyOn(console, 'error').mockImplementation(() => {})
        expect(await run('b')).toBe(false)
        expect(ids()).toContain('b')
        expect(useAppStore.getState().activeSchedule?._id).toBe('b')
        expect(useAppStore.getState().activeSlides).toHaveLength(1)
    })

    it('waits in the queue offline, and for one the server has never seen', async () => {
        await run('schedule_1')
        world.isOffline = true
        await run('a')
        expect(enqueue.mock.calls).toEqual([[{ kind: 'delete', scheduleId: 'schedule_1' }], [{ kind: 'delete', scheduleId: 'a' }]])
        expect(mutation).not.toHaveBeenCalled()
        expect(ids()).toEqual(['b'])
    })
})
