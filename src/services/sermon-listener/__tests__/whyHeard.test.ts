import { describe, expect, it } from 'vitest'
import { detectVerses } from '../verseDetection'
import { whyHeard } from '../whyHeard'

describe('whyHeard', () => {
    it.each([
        ['Turn with me to John 3:16', 'Named by the speaker'],
        ['Joshua chapter 24 is where we are', 'Only the chapter was named'],
        ['Matthew 542 says', 'Worked out from “matthew 542”'],
        ['The Lord is my shepherd', 'Worked out from “The Lord is my shepherd”'],
    ])('%s', (said, why) => {
        expect(whyHeard(detectVerses(said)[0])).toBe(why)
    })

    it('says when it went by the words alone', () => {
        expect(whyHeard({ raw: '', reference: 'John 3:16', detectionType: 'semantic' })).toBe('Matches the words quoted')
        expect(whyHeard({ raw: '', reference: 'John 3:16', detectionType: 'semantic', named: 'chapter' })).toBe('Matches the words, in the chapter named')
        expect(whyHeard({ raw: '', reference: 'John 3:16', detectionType: 'llm' })).toBe('Suggested by the AI model')
    })

    it('says when only a verse number was given for the passage on screen', () => {
        expect(whyHeard({ raw: 'John 3:17', reference: 'John 3:17', detectionType: 'regex' })).toBe('Only the verse number was said')
    })

    it('credits the speaker once they name a verse first found by its words', () => {
        expect(whyHeard({ raw: '', reference: 'John 3:16', detectionType: 'semantic', named: 'verse' })).toBe('Named by the speaker')
    })
})
