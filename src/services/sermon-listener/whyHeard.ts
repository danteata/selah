import type { DetectedVerse } from './verseDetection'

/**
 * Why a verse is among the heard verses, in a few words for the operator, who
 * has to decide whether to trust it.
 */
export function whyHeard(verse: Pick<DetectedVerse, 'named' | 'detectionType' | 'raw' | 'reference'>): string {
    if (verse.named === 'verse') return 'Named by the speaker'
    if (verse.detectionType === 'llm') return 'Suggested by the AI model'
    if (verse.detectionType === 'semantic') {
        return verse.named === 'chapter' ? 'Matches the words, in the chapter named' : 'Matches the words quoted'
    }
    if (verse.named === 'chapter') return 'Only the chapter was named'
    // "Verse 17", in whatever passage was already on screen.
    if (verse.raw === verse.reference) return 'Only the verse number was said'
    // A number run together, or a well-known line misheard.
    return `Worked out from “${verse.raw}”`
}
