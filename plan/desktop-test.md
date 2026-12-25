# Desktop test: `feat/stage-display`

None of this branch has run in the real desktop app yet. About 40 minutes. Do parts 1 to 3 first:
they cover what automated tests can't.

## Before you start

You need a projector or TV, a second extra screen, and a microphone. With only one extra screen, do
part 1, then use that screen as the stage display for part 2 and skip the steps marked (both).

- Run `bun install`, then `bun run desktop:dev`. The first run downloads the speech model and
  builds the Rust side, so allow time and several GB of free disk.
- **It uses the live church data.** `.env.local` points at production, so make a schedule called
  "Test" and work only in that. Don't start a live session while others are using Selah.
- Quit the installed Selah first.
- Set the computer to extend its screens, not mirror them.

## 1. Projector

- [ ] PRESENT opens the slides on the projector.
- [ ] Add a church logo in Settings → Display. Press `B`: the projector shows the logo. Press `B`
      again: the same slide comes back.
- [ ] Remove the logo and press `B`: plain black, no broken picture.

## 2. Stage display (the most important part)

- [ ] Settings → Display → Alternate Output Display: Layout "Stage display", choose the second
      screen, Enable. It shows the words on air, what comes next and the time.
- [ ] Change slides ten times, some of them quickly. The stage display keeps up.
- [ ] (both) **The projector never shows the stage display**, and the stage display never shows the
      projector's picture.
- [ ] Send a message to the platform and start the speaker timer. Both appear on the stage display
      and (both) **neither appears on the projector**.
- [ ] (both) Press `B`. The projector clears; the stage display keeps its place.
- [ ] Pull out the stage screen's cable, then put it back. Selah keeps running, and the projector
      doesn't change.

If the stage display opens but stays empty or frozen, look first at
`src-tauri/capabilities/alternate-output.json`. That permission is new.

## 3. Sermon listener

- [ ] Turn on auto-show with "Only clear references". Say "John 3:16": it goes up.
- [ ] Quote a well-known verse without naming it. It is listed with a "?" and does **not** go up.
- [ ] Switch to "Likely matches too" and quote another. It can go up now.
- [ ] Each verse in the list says why it was heard.
- [ ] Export the transcript as text and as subtitles. The save window opens and both files read
      properly.

## 4. Service check

- [ ] Run it while talking: everything is green.
- [ ] Mute the microphone at the desk and check again: it says the microphone is silent.
- [ ] Unplug the projector and check again: it says the display isn't connected.
- [ ] Add a small video to Media and to the service order. Then remove it from Media and check
      again: the slide is named as one that won't show.

## 5. Guide

- [ ] Follow "Your first service" exactly as written. Note any step that doesn't match.
- [ ] Better still, ask a volunteer who hasn't used Selah to do it while you watch.

## Afterwards

Delete the "Test" schedule from the schedule menu at the top left. Selah should refuse while one of
its slides is on air. For anything that failed, note the step, what you saw, and whether it
happens twice.
