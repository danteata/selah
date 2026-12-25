import { describe, expect, it } from 'vitest'
import { GUIDE_TOPICS, searchGuide } from '../topics'

const screens = import.meta.glob(['/src/**/*.tsx', '!/src/**/__tests__/**', '!/src/components/guide/**', '!/src/pages/Landing.tsx'], {
    query: '?raw', import: 'default', eager: true,
}) as Record<string, string>
const onScreen = Object.values(screens).join('\n').replace(/\s+/g, ' ')

describe('the guide', () => {
    it('has a different id for every topic', () => {
        expect(new Set(GUIDE_TOPICS.map((topic) => topic.id)).size).toBe(GUIDE_TOPICS.length)
    })

    // Rename a button and this says which topics still use its old name.
    it.each(GUIDE_TOPICS.map((topic) => [topic.id, topic] as const))('%s names only labels the app has', (_id, topic) => {
        const labels = [...topic.steps, ...(topic.notes ?? [])].flatMap((text) => [...text.matchAll(/\*\*([^*]+)\*\*/g)].map((match) => match[1]))
        // As text between tags, or as a quoted string.
        const missing = labels.filter((label) => !['>', '> ', '"', "'", '} '].some((before) => onScreen.includes(before + label)))
        expect(missing).toEqual([])
    })
})

describe('searchGuide', () => {
    const ids = (query: string) => searchGuide(query).map((topic) => topic.id)

    it('lists everything for an empty search', () => {
        expect(searchGuide('  ')).toEqual(GUIDE_TOPICS)
    })

    it.each([
        ['black', 'black-screen'],
        ['projector', 'present'],
        ['microphone', 'not-hearing'],
        ['obs', 'ndi'],
        ['confidence monitor', 'stage-display'],
        ['easyworship', 'songs'],
        ['pptx', 'powerpoint'],
        ['TIMER preacher', 'stage-display'],
    ])('%s finds %s', (query, id) => {
        expect(ids(query)).toContain(id)
    })

    it('puts matching titles first', () => {
        expect(ids('countdown')[0]).toBe('countdown')
        expect(ids('black')[0]).toBe('black-screen')
    })

    it('finds nothing for nonsense', () => {
        expect(ids('qwxz')).toEqual([])
    })
})
