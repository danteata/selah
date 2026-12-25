import type { ModalState } from '../../store/appStore'
import type { SettingsTab } from '../../types'
import type { NavSection } from '../../types/studio'

/** Where a topic's button leads. */
export type GuideAction = { label: string } & (
    | { section: NavSection }
    | { modal: keyof ModalState }
    | { settings: SettingsTab }
)

/**
 * One thing an operator wants to do. In the text, **bold** is a label exactly
 * as it appears on screen (a test holds it to that) and `backticks` are keys,
 * with ⌘ shown as Ctrl where that is the key.
 */
export interface GuideTopic {
    id: string
    group: 'Before the service' | 'During the service' | 'When something goes wrong'
    title: string
    /** Other words people search for. */
    keywords: string
    steps: string[]
    notes?: string[]
    action?: GuideAction
}

export const GUIDE_TOPICS: GuideTopic[] = [
    {
        id: 'first-service',
        group: 'Before the service',
        title: 'Your first service',
        keywords: 'start begin getting started new basics schedule how rename delete old',
        steps: [
            'Open the schedule menu at the top left and choose **Create New Schedule**.',
            'Add what you need from the Bible, Songs & Hymns and Media panels. Each thing you add joins the service order.',
            'Drag the handle beside a slide to change the order.',
            'Press **PRESENT** in the Live panel and choose the display the congregation sees.',
            'Click a slide to queue it. It shows in Preview, and only you can see it.',
            'Press `Enter` or **Send** to put it on air. Double-clicking a slide sends it straight away.',
            'Step through the service with `↓` and `↑`.',
        ],
        notes: ['Rename or delete old schedules from the same menu at the top left. Deleting one removes it for your whole church.'],
        action: { label: 'Create a schedule', modal: 'scheduleModal' },
    },
    {
        id: 'service-check',
        group: 'Before the service',
        title: 'Check everything works',
        keywords: 'test microphone projector sound check preflight sunday morning ready',
        steps: [
            'Connect the projector and the microphone first.',
            'Run the service check. Say something while it listens to the microphone.',
            'Fix anything marked in red, then press **Check again**.',
        ],
        notes: ['The check also saves cloud pictures and videos on this computer where it can, so they still work if the internet drops.'],
        action: { label: 'Run the service check', modal: 'serviceCheck' },
    },
    {
        id: 'songs',
        group: 'Before the service',
        title: 'Add songs and hymns',
        keywords: 'lyrics worship chorus verse easyworship import song library',
        steps: [
            'Open Songs & Hymns and type a title or a line of the lyrics.',
            'Press the plus button beside a song to add it to the service order. Clicking its title puts it on air at once.',
            'If the song isn\'t there, press the teal plus button beside the search box, paste the lyrics and leave an empty line between verses.',
        ],
        notes: [
            'Moving from EasyWorship? Settings has a page called **Import Songs**.',
            'A song\'s verses stay together in the service order. Use the button titled **Browse verses** on the song to jump to any of them.',
        ],
        action: { label: 'Open songs', section: 'music' },
    },
    {
        id: 'media',
        group: 'Before the service',
        title: 'Add pictures and videos',
        keywords: 'image photo flyer flier video youtube vimeo background upload',
        steps: [
            'Open Media. Use **Upload** for a file on this computer, or **Link** for YouTube and Vimeo.',
            'Choose the item in the **Library** tab and press **USE MEDIA** to add it to the service order.',
        ],
        notes: [
            'Selah keeps its own copy, so you can move or delete the original. Removing it from Media deletes that copy, and slides that use it stop showing it.',
            'The copy stays on the computer you added it from. To use it on another one, sync it to the cloud from its cloud button (Pro).',
            'YouTube and Vimeo need the internet during the service.',
        ],
        action: { label: 'Open media', section: 'media' },
    },
    {
        id: 'powerpoint',
        group: 'Before the service',
        title: 'Bring in a PowerPoint',
        keywords: 'pptx ppt slides import presentation keynote notes',
        steps: [
            'Press `⌘K` and choose **Import PowerPoint**.',
            'Choose **Editable slides** to keep the text editable, or **Pictures** to keep each slide exactly as it was designed.',
            'Untick any slides you don\'t want, then add the rest.',
        ],
        notes: [
            'This needs the desktop app.',
            'Older .ppt files need saving as .pptx first.',
        ],
        action: { label: 'Import a PowerPoint', modal: 'pptxImport' },
    },
    {
        id: 'layout',
        group: 'Before the service',
        title: 'Arrange your desk',
        keywords: 'panels move resize close layout workspace window missing panel',
        steps: [
            'Drag the line between two panels to resize them. You can do that at any time.',
            'To move or close panels, open the Layout menu at the top right and turn on **Edit layout**. Then drag a panel by its tab.',
            'Keep an arrangement you like with **Save as…** in the same menu, and turn **Edit layout** off so nothing moves by accident.',
        ],
        notes: ['Lost a panel? Pick it from the list in the Layout menu, or choose **Reset to Default**.'],
    },
    {
        id: 'present',
        group: 'During the service',
        title: 'Show slides on the projector',
        keywords: 'present output display monitor screen second hdmi tv open',
        steps: [
            'Connect the projector or TV, and set the computer to extend its screen, not mirror it.',
            'Press **PRESENT** in the Live panel.',
            'Choose the display. If you aren\'t sure which is which, identify them: each one flashes a colour.',
            'Press **STOP** when the service is over.',
        ],
        notes: ['To skip choosing each week, set the **Default Output Display** in Settings.'],
        action: { label: 'Open display settings', settings: 'display' },
    },
    {
        id: 'clear',
        group: 'During the service',
        title: 'Clear the screen',
        keywords: 'black blank logo hide emergency remove wrong slide mistake',
        steps: [
            'Press `B`, or the crossed-out eye in the Live panel. The congregation sees your logo, or black if you have none.',
            'Press `B` again to bring the same slide back.',
        ],
        notes: ['You can choose the **Church logo** in display settings. It is kept on this computer.'],
        action: { label: 'Choose a logo', settings: 'display' },
    },
    {
        id: 'scripture',
        group: 'During the service',
        title: 'Show a Bible verse',
        keywords: 'scripture reference john 3:16 version translation kjv niv chapter',
        steps: [
            'Open the Bible and type a reference such as John 3:16, or some words from the verse.',
            'Press `Enter` to put it on air, or `Shift+Enter` to add it to the service order.',
            'With a verse on air, `→` and `←` move to the next and previous verse.',
        ],
        notes: ['`⌘B` opens a small Bible search over whatever you are doing.'],
        action: { label: 'Open the Bible', section: 'bible' },
    },
    {
        id: 'listener',
        group: 'During the service',
        title: 'Follow the sermon',
        keywords: 'sermon listener microphone transcript auto-show heard verses automatic speech live',
        steps: [
            'Open the Sermon Listener and press **Start**.',
            'Verses the preacher mentions appear under **Detected Verses**. Press **Live** beside one to show it.',
            'To show verses without waiting for you, turn on auto-show with its button at the top of the panel.',
        ],
        notes: [
            'With **Only clear references**, auto-show waits for the preacher to name the book, chapter and verse. **Likely matches too** also shows verses it recognises from the words. Choose between them in settings.',
            'On the free plan, listening stops after 40 minutes. Press **Start** to carry on.',
        ],
        action: { label: 'Open the Sermon Listener', section: 'sermon' },
    },
    {
        id: 'stage-display',
        group: 'During the service',
        title: 'Give the platform its own screen',
        keywords: 'stage display confidence monitor foldback preacher singers timer message notes clock',
        steps: [
            'Connect a third display that faces the platform.',
            'In display settings, find **Alternate Output Display**. Set **Layout** to **Stage display** and choose the display under **Output to**.',
            'Press **Enable**. The platform sees the words on air, what comes next and the time.',
            'In the Live panel, type a **Message to the platform** or start the speaker timer. The congregation never sees either.',
        ],
        notes: ['The stage display is free on a connected display. Sending it over NDI needs Pro.'],
        action: { label: 'Open display settings', settings: 'display' },
    },
    {
        id: 'countdown',
        group: 'During the service',
        title: 'Show a countdown',
        keywords: 'timer clock minutes service starts in',
        steps: [
            'Open Countdown, set how long it runs and press **ADD COUNTDOWN**.',
            'It starts counting when you put it on air, not before.',
        ],
        notes: ['This one is for the congregation. For the preacher\'s time, use the speaker timer on the stage display.'],
        action: { label: 'Add a countdown', section: 'countdown' },
    },
    {
        id: 'alerts',
        group: 'During the service',
        title: 'Show an announcement',
        keywords: 'alert banner message car park children notice lower third',
        steps: [
            'Open Alerts and type the message.',
            'Choose **Full Screen**, or **Banner** for a strip along the bottom.',
            'Press **ADD ALERT**. It joins the service order, ready for you to put on air.',
        ],
        action: { label: 'Write an alert', section: 'alerts' },
    },
    {
        id: 'phones',
        group: 'During the service',
        title: 'Work together on a service',
        keywords: 'phone wifi pair team session collaborate operator contributor control remote',
        steps: [
            'To work with your team over the internet, press **Start Session** at the top. Others in your church can then join.',
            'To use a phone with the Selah app on the same Wi-Fi, press **Phones** at the top, then **Pair a phone**, and type the code into the phone.',
            'Choose who can change slides: **Strict** is only you, **Review** lets others suggest and **Open** lets everyone.',
        ],
        notes: ['Pairing a phone needs the desktop app. It works without the internet.'],
        action: { label: 'Open live session settings', settings: 'live' },
    },
    {
        id: 'ndi',
        group: 'During the service',
        title: 'Send slides to a livestream',
        keywords: 'ndi obs vmix stream youtube broadcast network switcher lower third',
        steps: [
            'Press **PRESENT** first. NDI sends what the output window shows.',
            'In display settings, find **Main Output over NDI** and press **Start NDI**.',
            'Add Selah as an NDI source in your streaming software.',
        ],
        notes: ['NDI needs Pro, the desktop app and the free NDI software on this computer.'],
        action: { label: 'Open display settings', settings: 'display' },
    },
    {
        id: 'black-screen',
        group: 'When something goes wrong',
        title: 'The projector is black',
        keywords: 'nothing showing blank no picture screen empty not working output',
        steps: [
            'Look at the Live panel. If it says the output is cleared, press `B`.',
            'If nothing is on air, click a slide and press `Enter`.',
            'If the button says **PRESENT**, the output is closed. Press it and choose the display.',
            'If the wrong screen shows the slides, press **STOP**, then **PRESENT**, and choose the other display.',
            'If the projector isn\'t listed, check its cable and that the computer is set to extend its screen.',
        ],
        action: { label: 'Run the service check', modal: 'serviceCheck' },
    },
    {
        id: 'not-hearing',
        group: 'When something goes wrong',
        title: 'The Sermon Listener hears nothing',
        keywords: 'microphone mic silent muted permission allowed not listening transcript empty no verses',
        steps: [
            'Run the service check. It says if the microphone is silent, blocked or not connected.',
            'In the listener\'s settings, check the **Audio Source**. Church sound usually comes in through a USB or audio interface, not the computer\'s own microphone.',
            'On an interface with several inputs, choose the **Input channel** the sermon comes in on.',
            'If the computer blocks the microphone, allow Selah to use it in the computer\'s own privacy settings, then restart Selah.',
        ],
        action: { label: 'Open listener settings', settings: 'sermon-listener' },
    },
    {
        id: 'missing-media',
        group: 'When something goes wrong',
        title: 'A picture or video won\'t show',
        keywords: 'missing media broken video not playing another computer file deleted',
        steps: [
            'Run the service check. It names each picture and video that won\'t show, and why.',
            'If the file is on another computer, add it again here, or sync it to the cloud from that one.',
            'If it was removed from Media, add it again.',
        ],
        action: { label: 'Run the service check', modal: 'serviceCheck' },
    },
    {
        id: 'offline',
        group: 'When something goes wrong',
        title: 'The internet goes down',
        keywords: 'offline no connection wifi network disconnected',
        steps: [
            'Carry on. The desktop app keeps running on what this computer already holds, and sends your changes when the internet is back.',
            'Avoid YouTube and Vimeo slides, and anything the service check said needs the internet.',
            'Don\'t sign out: you can\'t sign back in until you\'re connected.',
        ],
        notes: ['Phones paired over Wi-Fi keep working as long as the Wi-Fi itself does.'],
    },
]

const plain = (text: string) => text.replace(/[*`]/g, '').toLowerCase()

/** Topics holding every word of the query, with matching titles first. */
export function searchGuide(query: string): GuideTopic[] {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean)
    if (words.length === 0) return GUIDE_TOPICS
    const holds = (text: string) => words.every((word) => text.includes(word))
    const rank = (topic: GuideTopic) => {
        const heading = `${topic.title} ${topic.keywords}`.toLowerCase()
        if (holds(topic.title.toLowerCase())) return 0
        if (holds(heading)) return 1
        return holds(`${heading} ${plain([...topic.steps, ...(topic.notes ?? [])].join(' '))}`) ? 2 : 3
    }
    return GUIDE_TOPICS
        .map((topic) => ({ topic, rank: rank(topic) }))
        .filter((found) => found.rank < 3)
        .sort((a, b) => a.rank - b.rank)
        .map((found) => found.topic)
}
