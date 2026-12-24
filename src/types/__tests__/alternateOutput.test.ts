import { describe, expect, it } from 'vitest'
import { alternateNeedsPro, hasOwnContent } from '../alternateOutput'
import capability from '../../../src-tauri/capabilities/alternate-output.json'
import tauriConfig from '../../../src-tauri/tauri.conf.json'

const monitor = { kind: 'monitor', monitorId: 'm' } as const
const ndi = { kind: 'ndi' } as const

describe('alternate output', () => {
    it('is free only as a stage display on a monitor', () => {
        expect(alternateNeedsPro({ layout: 'stage', destination: monitor })).toBe(false)
        expect(alternateNeedsPro({ layout: 'stage', destination: ndi })).toBe(true)
        expect(alternateNeedsPro({ layout: 'follow', destination: monitor })).toBe(true)
        expect(alternateNeedsPro({ layout: 'lower-third', destination: monitor })).toBe(true)
    })

    it('never has its own content as a stage display', () => {
        expect(hasOwnContent({ contentSource: 'independent', layout: 'follow' })).toBe(true)
        expect(hasOwnContent({ contentSource: 'independent', layout: 'stage' })).toBe(false)
        expect(hasOwnContent({ contentSource: 'follow', layout: 'follow' })).toBe(false)
    })

    // Without this the window opens but hears nothing, and stays black.
    it('may listen for what it is sent', () => {
        expect(capability.windows).toEqual(['alternate-output'])
        expect(capability.permissions).toContain('core:event:default')
        expect(tauriConfig.app.security.capabilities).toContain(capability.identifier)
    })
})
