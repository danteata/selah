import { useEffect, useRef } from 'react'
import { DEFAULT_SLIDE_FONT, loadSlideFont } from '../../lib/fonts'
import { renderStage } from '../../lib/stage/renderStage'
import { stageTick, type StageScene } from '../../lib/stage/stageScene'

/** The stage display, filling its window (see renderStage). */
export function StageView({ scene }: { scene: StageScene }) {
    const canvasRef = useRef<HTMLCanvasElement>(null)

    useEffect(() => {
        const canvas = canvasRef.current
        const ctx = canvas?.getContext('2d')
        if (!canvas || !ctx) return

        let drawnTick = ''
        const draw = () => {
            const now = Date.now()
            drawnTick = stageTick(scene, now)
            // Sized in physical pixels, so text is sharp on a high-density screen.
            const width = Math.round(window.innerWidth * window.devicePixelRatio)
            const height = Math.round(window.innerHeight * window.devicePixelRatio)
            if (canvas.width !== width) canvas.width = width
            if (canvas.height !== height) canvas.height = height
            renderStage(ctx, scene, { width, height, nowMs: now })
        }
        draw()
        // A canvas doesn't wait for web fonts: drawn too early, it keeps the fallback.
        let mounted = true
        void loadSlideFont(DEFAULT_SLIDE_FONT).then(() => { if (mounted) draw() })
        const timer = setInterval(() => { if (stageTick(scene, Date.now()) !== drawnTick) draw() }, 200)
        window.addEventListener('resize', draw)
        return () => {
            mounted = false
            clearInterval(timer)
            window.removeEventListener('resize', draw)
        }
    }, [scene])

    return <canvas ref={canvasRef} className="block h-screen w-screen bg-black" data-testid="stage-view" />
}
