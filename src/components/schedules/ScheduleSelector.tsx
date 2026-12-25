import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useConvex, useQuery } from 'convex/react'
import { motion, AnimatePresence } from 'framer-motion'
import { Calendar, Check, ChevronDown, Loader2, Pencil, Plus, Trash2, Users, X } from 'lucide-react'
import { toast } from 'sonner'
import { api } from '../../../convex/_generated/api'
import { useAnalytics } from '../../hooks/useAnalytics'
import { useSchedules } from '../../hooks/useSchedules'
import { useUserRole } from '../../hooks/useUserRole'
import { useConvexConnection } from '../../providers/ConvexConnectionProvider'
import { AnalyticsEventType } from '../../services/analytics/types'
import { isLocalScheduleId } from '../../services/sync/scheduleOutbox'
import { useAppStore } from '../../store/appStore'
import type { Schedule } from '../../types'
import { useConfirmDialog } from '../modals/ConfirmDialog'

/** The top bar's schedule menu: open one, or create, rename and delete them. */
export function ScheduleSelector() {
    const { currentUser, isAdmin } = useUserRole()
    const { isOffline } = useConvexConnection()
    const convex = useConvex()
    const openModal = useAppStore((s) => s.openModal)
    const { trackEvent } = useAnalytics()
    const { confirm, ConfirmDialog } = useConfirmDialog()
    const { schedules, activeSchedule, setActiveSchedule, updateSchedule, deleteSchedule, churchId, isLoading } = useSchedules()

    const [isOpen, setIsOpen] = useState(false)
    const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null)
    const [deletingId, setDeletingId] = useState<string | null>(null)
    const menuRef = useRef<HTMLDivElement>(null)

    const presence = useQuery(api.presence.getPresenceByChurch, churchId && !isOffline ? { churchId } : 'skip')

    const othersHere = useMemo(() => {
        if (!presence || !activeSchedule) return 0
        return presence.filter((u) => u.activeScheduleId === activeSchedule._id && u.userId !== currentUser?._id).length
    }, [presence, activeSchedule, currentUser?._id])

    const close = () => {
        setIsOpen(false)
        setRenaming(null)
    }

    useEffect(() => {
        if (!isOpen) return
        const onClick = (e: MouseEvent) => {
            // The path, not `contains`: a button that swaps itself for the
            // rename field is gone from the page by the time this runs.
            if (menuRef.current && !e.composedPath().includes(menuRef.current)) close()
        }
        document.addEventListener('click', onClick)
        return () => document.removeEventListener('click', onClick)
    }, [isOpen])

    // The server's rules (convex/schedules.ts), so nobody is offered what it
    // would refuse. One made offline exists only here, so it's theirs.
    const isAuthor = (schedule: Schedule) => schedule.authorId === currentUser?._id
    const canRename = (schedule: Schedule) =>
        isLocalScheduleId(schedule._id) || isAdmin || !!schedule.editorIds?.includes(currentUser?._id ?? '')
    const canDelete = (schedule: Schedule) => isLocalScheduleId(schedule._id) || isAdmin || isAuthor(schedule)

    const saveName = (schedule: Schedule) => {
        const name = renaming?.name.trim()
        setRenaming(null)
        if (!name || name === schedule.name) return
        void updateSchedule(schedule._id, { name })
        trackEvent(AnalyticsEventType.SCHEDULE_EDITED, { schedule_id: schedule._id })
    }

    /** Why it can't be deleted this minute: a service is using it. */
    const inUse = async (schedule: Schedule): Promise<string | null> => {
        const { activeSlides, liveSlideId } = useAppStore.getState()
        if (liveSlideId && activeSlides.some((slide) => slide.id === liveSlideId && slide.scheduleId === schedule._id)) {
            return 'One of its slides is on air. Put something else on air, or choose Stop Live Output in the command bar.'
        }
        if (isOffline || !churchId) return null
        // Asked now, not watched: another desk may have started one since.
        const sessions = await convex.query(api.liveSessions.getActiveSessionByChurch, { churchId }).catch(() => [])
        if (sessions.some((session) => session.scheduleId === schedule._id)) {
            return 'A live session is using it. End the session first.'
        }
        return null
    }

    const refuse = async (schedule: Schedule) => {
        const reason = await inUse(schedule)
        if (reason) toast.error(`Can't delete “${schedule.name}” now`, { description: reason })
        return !!reason
    }

    const handleDelete = async (schedule: Schedule) => {
        if (await refuse(schedule)) return
        const confirmed = await confirm({
            title: 'Delete schedule?',
            message: `“${schedule.name}” and all its slides will be deleted${churchId ? ' for everyone in your church' : ''}. This can't be undone.`,
            type: 'danger',
            confirmText: 'Delete',
        })
        // It may have gone on air while the question was open.
        if (!confirmed || await refuse(schedule)) return
        setDeletingId(schedule._id)
        const deleted = await deleteSchedule(schedule._id)
        setDeletingId(null)
        if (deleted) toast.success(`Deleted “${schedule.name}”`)
    }

    return (
        <div className="relative phone:hidden" ref={menuRef}>
            <button
                onClick={() => (isOpen ? close() : setIsOpen(true))}
                aria-expanded={isOpen}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-tertiary)] border border-[var(--border-default)] hover:border-[var(--accent-teal)]/30 transition-colors text-xs"
            >
                <Calendar className="w-3 h-3 text-[var(--accent-teal)]" />
                <span className="text-[var(--text-secondary)] font-medium max-w-[120px] truncate">
                    {activeSchedule?.name || 'No Schedule'}
                </span>
                {othersHere > 0 && (
                    <span className="flex items-center gap-0.5 px-1 py-0.5 bg-[var(--bg-secondary)] rounded text-[9px] text-[var(--text-muted)]"
                        title={`${othersHere} other team member${othersHere > 1 ? 's' : ''} viewing this schedule`}
                    >
                        <Users className="w-2.5 h-2.5" />
                        {othersHere}
                    </span>
                )}
                <ChevronDown className={`w-3 h-3 text-[var(--text-muted)] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: -4, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.98 }}
                        transition={{ duration: 0.12 }}
                        className="absolute top-full left-0 mt-1.5 w-72 rounded-xl bg-[var(--bg-elevated)] shadow-xl border border-[var(--border-default)] overflow-hidden z-50"
                    >
                        <div className="px-3 py-2 border-b border-[var(--border-subtle)]">
                            <span className="text-[10px] font-medium text-[var(--text-muted)] uppercase tracking-wider">
                                Schedules
                            </span>
                        </div>

                        <div className="max-h-52 overflow-y-auto">
                            {isLoading ? (
                                <div className="flex items-center justify-center gap-2 px-3 py-4 text-xs text-[var(--text-muted)]">
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                    Loading...
                                </div>
                            ) : schedules.length === 0 ? (
                                <div className="px-3 py-4 text-xs text-[var(--text-muted)] text-center">
                                    No schedules yet
                                </div>
                            ) : (
                                schedules.map((schedule) => renaming?.id === schedule._id ? (
                                    <form
                                        key={schedule._id}
                                        onSubmit={(e) => { e.preventDefault(); saveName(schedule) }}
                                        className="flex items-center gap-1 px-2 py-1.5"
                                    >
                                        <input
                                            autoFocus
                                            value={renaming.name}
                                            onFocus={(e) => e.target.select()}
                                            onChange={(e) => setRenaming({ id: schedule._id, name: e.target.value })}
                                            onKeyDown={(e) => {
                                                if (e.key !== 'Escape') return
                                                e.stopPropagation()
                                                setRenaming(null)
                                            }}
                                            aria-label="Schedule name"
                                            className="flex-1 min-w-0 px-2 py-1 text-xs rounded-md bg-[var(--bg-tertiary)] border border-[var(--border-default)] text-[var(--text-primary)] outline-none focus:border-[var(--accent-teal)]"
                                        />
                                        <RowButton type="submit" label="Save name" icon={Check} disabled={!renaming.name.trim()} />
                                        <RowButton label="Cancel" icon={X} onClick={() => setRenaming(null)} />
                                    </form>
                                ) : (
                                    <div
                                        key={schedule._id}
                                        className={`flex items-center pr-1.5 transition-colors ${
                                            activeSchedule?._id === schedule._id
                                                ? 'bg-[var(--accent-teal)]/10 text-[var(--accent-teal)]'
                                                : 'text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'
                                        }`}
                                    >
                                        <button
                                            onClick={() => {
                                                setActiveSchedule(schedule)
                                                close()
                                            }}
                                            title={schedule.name}
                                            className="flex-1 min-w-0 flex items-center gap-2 px-3 py-2 text-xs"
                                        >
                                            <Calendar className={`w-3.5 h-3.5 flex-shrink-0 ${activeSchedule?._id === schedule._id ? '' : 'text-[var(--text-muted)]'}`} />
                                            <span className="truncate flex-1 text-left">{schedule.name}</span>
                                            {activeSchedule?._id === schedule._id && <Check className="w-3 h-3 flex-shrink-0" />}
                                        </button>
                                        {canRename(schedule) && (
                                            <RowButton label={`Rename ${schedule.name}`} icon={Pencil} onClick={() => setRenaming({ id: schedule._id, name: schedule.name })} />
                                        )}
                                        {canDelete(schedule) && (deletingId === schedule._id
                                            ? <Loader2 className="w-3.5 h-3.5 m-1.5 animate-spin text-[var(--text-muted)]" aria-label="Deleting" />
                                            : <RowButton label={`Delete ${schedule.name}`} icon={Trash2} danger disabled={!!deletingId} onClick={() => void handleDelete(schedule)} />)}
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="border-t border-[var(--border-subtle)]">
                            <button
                                onClick={() => {
                                    close()
                                    openModal('scheduleModal')
                                }}
                                className="w-full flex items-center gap-2 px-3 py-2.5 text-xs text-[var(--accent-teal)] hover:bg-[var(--accent-teal)]/5 transition-colors"
                            >
                                <Plus className="w-3.5 h-3.5" />
                                Create New Schedule
                            </button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Portalled: the top bar's blur would trap it inside the bar. */}
            {createPortal(<ConfirmDialog />, document.body)}
        </div>
    )
}

function RowButton({ label, icon: Icon, danger, type = 'button', ...rest }: {
    label: string
    icon: typeof Pencil
    danger?: boolean
    type?: 'button' | 'submit'
    disabled?: boolean
    onClick?: () => void
}) {
    return (
        <button
            type={type}
            title={label}
            aria-label={label}
            className={`flex-shrink-0 p-1.5 rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-secondary)] disabled:opacity-40 transition-colors ${danger ? 'hover:text-[var(--accent-rose)]' : 'hover:text-[var(--text-primary)]'}`}
            {...rest}
        >
            <Icon className="w-3.5 h-3.5" />
        </button>
    )
}
