import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { Guide } from '../Guide'
import { useAppStore } from '../../../store/appStore'

describe('Guide', () => {
    const onClose = vi.fn()
    beforeEach(() => {
        onClose.mockClear()
        useAppStore.setState({ guideTopicId: null, activeNavSection: null })
    })
    const search = (text: string) => fireEvent.change(screen.getByRole('textbox', { name: 'Search the guide' }), { target: { value: text } })

    it('opens on the first topic, with every topic listed', () => {
        render(<Guide onClose={onClose} />)
        expect(screen.getByRole('heading', { name: 'Your first service' })).toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'The projector is black' })).toBeInTheDocument()
    })

    it('opens at the topic asked for', () => {
        useAppStore.getState().openGuide('ndi')
        render(<Guide onClose={onClose} />)
        expect(screen.getByRole('heading', { name: 'Send slides to a livestream' })).toBeInTheDocument()
    })

    it('searches, and Enter opens the best match', () => {
        render(<Guide onClose={onClose} />)
        search('black')
        expect(screen.queryByRole('button', { name: 'Show a countdown' })).toBeNull()
        fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter' })
        expect(screen.getByRole('heading', { name: 'The projector is black' })).toBeInTheDocument()
        search('qwxz')
        expect(screen.getByText(/Nothing about that/)).toBeInTheDocument()
    })

    it.each([
        ['Show a Bible verse', 'Open the Bible', () => useAppStore.getState().activeNavSection, 'bible'],
        ['Check everything works', 'Run the service check', () => useAppStore.getState().modals.serviceCheck, true],
        ['Show slides on the projector', 'Open display settings', () => useAppStore.getState().settingsInitialTab, 'display'],
    ])('%s: "%s" closes the guide and goes there', (title, label, read, expected) => {
        render(<Guide onClose={onClose} />)
        fireEvent.click(screen.getByRole('button', { name: title }))
        fireEvent.click(screen.getByRole('button', { name: label }))
        expect(onClose).toHaveBeenCalled()
        expect(read()).toBe(expected)
    })
})
