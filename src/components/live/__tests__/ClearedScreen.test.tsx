import { describe, it, expect, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { ClearedScreen } from '../ClearedScreen'
import { SlideView } from '../SlideView'
import type { Slide } from '../../../types'

vi.mock('../../../hooks/useSlideBackgroundUrl', () => ({ useSlideBackgroundUrl: () => null }))
vi.mock('../AudioReactiveBackground', () => ({ AudioReactiveBackground: () => null }))
vi.mock('../../../hooks/useOutputLogoUrl', () => ({
    useOutputLogoUrl: (logo?: { localMediaId?: string } | null) => (logo ? `blob:${logo.localMediaId}` : null),
}))

const logo = { name: 'logo.png', localMediaId: 'one' }

describe('ClearedScreen', () => {
    it('is plain black without a logo', () => {
        const { container } = render(<ClearedScreen />)
        expect(container.querySelector('img')).toBeNull()
        expect((container.firstChild as HTMLElement).className).toContain('bg-black')
    })

    it('shows the logo', () => {
        const { container } = render(<ClearedScreen logo={logo} />)
        expect(container.querySelector('img')?.getAttribute('src')).toBe('blob:one')
    })

    it('leaves black when the logo will not load, and tries a replacement', () => {
        const { container, rerender } = render(<ClearedScreen logo={logo} />)
        fireEvent.error(container.querySelector('img')!)
        expect(container.querySelector('img')).toBeNull()
        rerender(<ClearedScreen logo={{ ...logo, localMediaId: 'two' }} />)
        expect(container.querySelector('img')?.getAttribute('src')).toBe('blob:two')
    })
})

describe('SlideView while cleared', () => {
    const slide = { id: 's1', index: 0, name: 'x', type: 'text', layout: 'full-text', contents: ['Hello'], background: '#ff0000' } as unknown as Slide
    const settings = { defaultFont: 'Inter', songAndHymnLabelsVisibility: true, outputLogo: logo }

    it('covers the whole slide, background included, and uncovers it again', () => {
        const { container, getByTestId, queryByTestId, rerender } = render(
            <SlideView slide={slide} settings={{ ...settings, liveOutputBlanked: true }}><button>Pause</button></SlideView>,
        )
        const cover = getByTestId('cleared-screen')
        expect(cover.querySelector('img')).not.toBeNull()
        expect(cover.className).toContain('inset-0')
        // Drawn after every layer of the slide, and below the operator's controls.
        expect([...cover.parentElement!.children].indexOf(cover)).toBe(cover.parentElement!.children.length - 2)
        expect(container.textContent).not.toContain('Hello')

        rerender(<SlideView slide={slide} settings={{ ...settings, liveOutputBlanked: false }} />)
        expect(queryByTestId('cleared-screen')).toBeNull()
        expect(container.textContent).toContain('Hello')
    })
})
