import { useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, CircleHelp, Keyboard, Search, X } from 'lucide-react'
import { useAppStore } from '../../store/appStore'
import { Modal } from '../modals/Modal'
import { GUIDE_TOPICS, searchGuide, type GuideAction, type GuideTopic } from './topics'

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

/** How to do the things an operator does, readable without the internet. */
export function Guide({ onClose }: { onClose: () => void }) {
    const openedAt = useAppStore((state) => state.guideTopicId)
    const openModal = useAppStore((state) => state.openModal)
    const openSettings = useAppStore((state) => state.openSettings)
    const setActiveNavSection = useAppStore((state) => state.setActiveNavSection)
    const setContextPanelOpen = useAppStore((state) => state.setContextPanelOpen)

    const [query, setQuery] = useState('')
    const [topicId, setTopicId] = useState(openedAt ?? GUIDE_TOPICS[0].id)
    // A narrow window has room for the list or the topic, not both.
    const [reading, setReading] = useState(!!openedAt)

    const found = searchGuide(query)
    const topic = GUIDE_TOPICS.find((item) => item.id === topicId) ?? GUIDE_TOPICS[0]
    const groups = query.trim()
        ? [{ name: null, topics: found }]
        : [...new Set(found.map((item) => item.group))].map((name) => ({ name, topics: found.filter((item) => item.group === name) }))

    const read = (id: string) => {
        setTopicId(id)
        setReading(true)
    }

    const follow = (action: GuideAction) => {
        onClose()
        if ('modal' in action) openModal(action.modal)
        else if ('settings' in action) openSettings(action.settings)
        else {
            setActiveNavSection(action.section)
            setContextPanelOpen(true)
        }
    }

    return (
        <Modal
            isOpen
            onClose={onClose}
            labelledBy="guide-title"
            className="w-full max-w-3xl h-[min(600px,90vh)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-xl shadow-2xl overflow-hidden flex flex-col text-[var(--text-primary)]"
        >
            <div className="flex items-center gap-3 p-4 border-b border-[var(--border-subtle)] flex-shrink-0">
                <CircleHelp className="w-6 h-6 text-[var(--accent-teal)]" />
                <h2 id="guide-title" className="text-lg font-semibold">Guide</h2>
                <button
                    aria-label="Close"
                    onClick={onClose}
                    className="ml-auto p-2 text-[var(--text-muted)] hover:text-[var(--text-primary)] rounded-lg hover:bg-[var(--bg-tertiary)]"
                >
                    <X className="w-5 h-5" />
                </button>
            </div>

            <div className="flex flex-1 min-h-0">
                <div className={`${reading ? 'hidden sm:flex' : 'flex'} w-full sm:w-64 flex-shrink-0 flex-col min-h-0 sm:border-r border-[var(--border-subtle)] bg-[var(--bg-secondary)]`}>
                    <div className="relative p-3 flex-shrink-0">
                        <Search className="absolute left-5.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" />
                        <input
                            autoFocus
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Enter' && query.trim() && found[0]) read(found[0].id) }}
                            placeholder="What do you want to do?"
                            aria-label="Search the guide"
                            className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-[var(--bg-tertiary)] border border-[var(--border-default)] outline-none focus:border-[var(--accent-teal)]"
                        />
                    </div>
                    <nav aria-label="Guide topics" className="flex-1 overflow-y-auto px-2 pb-2">
                        {groups.map((group) => (
                            <div key={group.name ?? 'found'} className="mb-3">
                                {group.name && <h3 className="px-2 pb-1 text-xs font-semibold text-[var(--text-muted)]">{group.name}</h3>}
                                {group.topics.map((item) => (
                                    <button
                                        key={item.id}
                                        onClick={() => read(item.id)}
                                        aria-current={item.id === topic.id ? 'page' : undefined}
                                        className={`w-full text-left px-2 py-1.5 rounded-lg text-sm transition-colors ${item.id === topic.id
                                            ? 'bg-[var(--accent-teal)]/15 text-[var(--accent-teal)] font-medium'
                                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]'
                                        }`}
                                    >
                                        {item.title}
                                    </button>
                                ))}
                            </div>
                        ))}
                        {found.length === 0 && (
                            <p className="px-2 py-1 text-sm text-[var(--text-muted)]">Nothing about that. Try fewer words, such as “video” or “black”.</p>
                        )}
                    </nav>
                    <button
                        onClick={() => follow({ label: '', modal: 'shortcuts' })}
                        className="flex items-center gap-2 px-4 py-3 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] border-t border-[var(--border-subtle)] flex-shrink-0"
                    >
                        <Keyboard className="w-4 h-4" />
                        Keyboard shortcuts
                    </button>
                </div>

                <Topic key={topic.id} topic={topic} hidden={!reading} onBack={() => setReading(false)} onFollow={follow} />
            </div>
        </Modal>
    )
}

function Topic({ topic, hidden, onBack, onFollow }: {
    topic: GuideTopic
    hidden: boolean
    onBack: () => void
    onFollow: (action: GuideAction) => void
}) {
    const { action } = topic
    return (
        <article className={`${hidden ? 'hidden sm:block' : ''} flex-1 min-w-0 overflow-y-auto p-6`}>
            <button onClick={onBack} className="sm:hidden mb-4 flex items-center gap-1.5 text-sm text-[var(--accent-teal)]">
                <ArrowLeft className="w-4 h-4" />
                All topics
            </button>
            <h3 className="text-xl font-semibold">{topic.title}</h3>
            <ol className="mt-4 space-y-3 list-decimal pl-5 text-sm leading-relaxed text-[var(--text-secondary)] marker:text-[var(--text-muted)]">
                {topic.steps.map((step) => <li key={step} className="pl-1">{formatted(step)}</li>)}
            </ol>
            {topic.notes?.map((note) => (
                <p key={note} className="mt-4 text-sm leading-relaxed text-[var(--text-secondary)]">{formatted(note)}</p>
            ))}
            {action && (
                <button
                    onClick={() => onFollow(action)}
                    className="mt-6 flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-[var(--accent-teal)] text-white hover:brightness-110"
                >
                    {action.label}
                    <ArrowRight className="w-4 h-4" />
                </button>
            )}
        </article>
    )
}

/** **Labels** in bold and `keys` as keys. */
function formatted(text: string): ReactNode[] {
    return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, index) => {
        if (part.startsWith('**')) return <strong key={index} className="font-semibold text-[var(--text-primary)]">{part.slice(2, -2)}</strong>
        if (part.startsWith('`')) {
            const key = part.slice(1, -1)
            return (
                <kbd key={index} className="px-1.5 py-0.5 text-xs font-medium text-[var(--text-primary)] bg-[var(--bg-tertiary)] rounded border border-[var(--border-default)]">
                    {IS_MAC ? key : key.replace('⌘', 'Ctrl+')}
                </kbd>
            )
        }
        return part
    })
}
