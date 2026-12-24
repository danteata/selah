import { describe, it, expect } from 'vitest'
import { mergeWithDefaults, useAppStore } from '../appStore'

describe('restoring persisted settings', () => {
    it('keeps defaults for settings added since the data was saved', () => {
        const defaults = { font: 'Inter', slideStyles: { verseRefPosition: 'bottom', newOption: true } }
        const saved = { font: 'Georgia', slideStyles: { verseRefPosition: 'top' } }

        expect(mergeWithDefaults(defaults, saved)).toEqual({
            font: 'Georgia',
            slideStyles: { verseRefPosition: 'top', newOption: true },
        })
    })

    it('lets saved arrays and values replace, not merge', () => {
        expect(mergeWithDefaults({ list: [1, 2, 3] }, { list: [9] })).toEqual({ list: [9] })
        expect(mergeWithDefaults({ on: true }, { on: false })).toEqual({ on: false })
    })

    it('always uses the shipped Bible version list, not a saved one', async () => {
        const options = useAppStore.persist.getOptions()
        const current = useAppStore.getState()
        const merged = options.merge!({ bibleVersions: [{ id: 'KJV' }] }, current) as typeof current
        expect(merged.bibleVersions).toBe(current.bibleVersions)

        const migrated = (await options.migrate!({ bibleVersions: [{ id: 'KJV' }], bannerVisible: false }, 0)) as Record<string, unknown>
        expect(migrated).not.toHaveProperty('bibleVersions')
        expect(migrated.bannerVisible).toBe(false)
    })

    describe('auto-show, on upgrading from before it had levels', () => {
        const upgrade = async (sermonListener: Record<string, unknown> | undefined, from = 1) => {
            const migrated = (await useAppStore.persist.getOptions().migrate!({ settings: { sermonListener } }, from)) as {
                settings: { sermonListener?: Record<string, unknown> }
            }
            return migrated.settings.sermonListener
        }

        it('keeps likely matches for a church that has used it', async () => {
            expect(await upgrade({ autoDisplay: true, language: 'en-GB' })).toEqual({
                autoDisplay: true, language: 'en-GB', autoDisplayLevel: 'likely',
            })
            expect(await upgrade({ autoDisplay: true }, 0)).toMatchObject({ autoDisplayLevel: 'likely' })
        })

        it('counts one that switched it off after the sermon as having used it', async () => {
            expect(await upgrade({ autoDisplay: false })).toEqual({ autoDisplay: false, autoDisplayLevel: 'likely' })
        })

        it('leaves everyone else on the default', async () => {
            expect(await upgrade({ language: 'en-GB' })).toEqual({ language: 'en-GB' })
            expect(await upgrade(undefined)).toBeUndefined()
        })

        it('does not touch a choice already made', async () => {
            expect(await upgrade({ autoDisplay: true }, 2)).toEqual({ autoDisplay: true })
            expect(await upgrade({ autoDisplay: true, autoDisplayLevel: 'clear' })).toMatchObject({ autoDisplayLevel: 'clear' })
        })
    })
})
