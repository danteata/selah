import { useEffect } from 'react'
import { useAlternateOutput } from '../../hooks/useAlternateOutput'
import { stageSceneFrom } from '../../lib/stage/stageScene'
import { useAppStore } from '../../store/appStore'
import { useStagedSlide } from '../preview/useStagedSlide'
import { useLiveDeck } from './useOnAir'

/**
 * Keeps the alternate output's NDI feed running whatever the desk shows.
 * The feed is driven by whichever component using useAlternateOutput mounted
 * first, and that used to be Live Output: hide or close the panel and the
 * feed stopped. Mounted once, in the shell. Renders nothing.
 */
export function OutputFeeds() {
    const { config } = useAlternateOutput()
    return config.enabled && config.layout === 'stage' ? <StageScenePublisher /> : null
}

/**
 * Works out what the stage display shows, once for the whole desk, and leaves
 * it in the store for useAlternateOutput to send. Next comes from the same
 * places as the Preview panel, so the two always agree.
 */
function StageScenePublisher() {
    const { liveSlide, nextUp } = useLiveDeck()
    const { staged } = useStagedSlide()
    const cleared = useAppStore((state) => state.liveOutputBlanked)
    const message = useAppStore((state) => state.stageMessage)
    const timer = useAppStore((state) => state.speakerTimer)

    useEffect(() => {
        const scene = stageSceneFrom({ live: liveSlide, queued: staged, nextUp, cleared, message, timer })
        const { stageScene, setStageScene } = useAppStore.getState()
        // Restyling a slide doesn't change its words; don't redraw for it.
        if (JSON.stringify(scene) !== JSON.stringify(stageScene)) setStageScene(scene)
    }, [liveSlide, staged, nextUp, cleared, message, timer])
    useEffect(() => () => useAppStore.getState().setStageScene(null), [])

    return null
}
