# Stage display, clear and auto-show

## Overview

Speakers and musicians need their own picture: what is on air, what comes next, how long they
have left, and the odd word from the operator. Today Selah gives them a copy of the
congregation's screen. Clearing the output also does less than its button says: the words go
but the slide's background stays up.

This plan covers four parts, built in order. Each one ships on its own, and work stops after
each so it can be reviewed. Vocabulary is in [GLOSSARY.md](../GLOSSARY.md).

No Convex schema changes. Everything here is kept on the desk's own computer.

### Decisions (settled 2026-12-24)

| | |
|---|---|
| Stage display | A role for the existing **alternate output**, not a third window. A church can't yet run a stage display and a streamed lower third at the same time. |
| Price | Free on a connected monitor. Pro over NDI. |
| Order | Connected monitor first, NDI after. It must be offered on a computer without NDI installed. |
| Clear | The congregation sees the church logo, or black if there is none. The stage display keeps its slide, marked **Cleared**. |
| Logo | Stored on the desk's computer. Syncing it to the church account comes later. |
| Speaker timer | One timer, separate from countdown slides, never shown to the congregation. After zero it counts up in red. |
| Speaker notes | Shown on the stage display in place of the next slide, when a PowerPoint slide has them. |
| Stage message | Sent only from the operator's desk. It stays until the operator clears it. |
| Heard verses | They stay suggestions. Auto-show is an option, with "Only clear references" (default) or "Likely matches too". No percentages. |
| Existing auto-show users | Keep "Likely matches too". Everyone else starts on "Only clear references". |
| Out of scope | Following a service on a phone without an account (after 1 February 2027), stage messages from other devices, several stage displays. |

## Parts

### 1. Clear and logo

**What the operator gets**

- Settings → Display → **Church logo**: choose, replace or remove an image, previewed on black.
- Clear covers the whole picture, background and visuals included, with the logo or black.
- The logo is also what the projector shows when nothing is on air.

**How each output behaves when cleared**

| Output | Shows |
|---|---|
| Projector, and the main output over NDI (captured from it) | Logo, or black |
| Alternate output following the main one, full picture | Logo, or black |
| Alternate output as a lower third, or an NDI feed with transparency | Empty: a logo there would cover the stream's own video |
| Alternate output with its own content | Unchanged. It isn't showing the main output. |

**Build**

- `settings.outputLogo` (`OutputLogo`) holds a reference, never the image. On desktop the file
  is copied into the app's `media-library` folder, so moving the original doesn't lose it. In
  the browser it goes into IndexedDB. The reference is small enough for the
  `selah-live-state` snapshot.
- `services/outputLogo.ts` picks, stores and deletes it. `hooks/useOutputLogoUrl.ts` resolves it.
- `ClearedScreen` draws the logo on black. `SlideView` puts it over everything while cleared,
  and `LiveView` shows it when there is no slide. An image that fails to load leaves black.
- `useLiveOutputSettings` carries the logo to the projector alongside `liveOutputBlanked`.
- `useAlternateOutput` sends no slide while cleared, and says whether to rest on the logo or
  on black. Previously Clear never reached this output.

Tests: cleared with and without a logo, a broken image, nothing on air, each row of the table
above, and storing, replacing and removing the logo.

### 2. Stage display

**What the people on the platform see:** the words on air as large as they fit, the next slide
smaller below it, and the time of day. A photo or other slide without words shows its name.
While the congregation's screen is cleared, the words stay, dimmed and marked **Cleared**.

- `'stage'` is a value of `AlternateLayout`. It always follows the main output.
- `lib/stage/stageScene.ts` turns the desk's state into plain text. `OutputFeeds` works it out
  once, from the same places as the Preview panel, so a queued slide wins over the one that
  simply follows.
- `lib/stage/renderStage.ts` draws it on a canvas. The monitor's window (`StageView`) and the
  NDI feed both use it, so they can't drift apart.
- The alternate output's settings are offered without NDI. `alternateNeedsPro` is the one
  rule for what is free, and a running free stage display can't be switched into a Pro output.
- Choosing another destination while the output is on now moves it. Before, only the setting
  changed.
- Slides reach the alternate window at once instead of 400 ms late. The window says when it is
  ready (`alternate-ready`) and is then sent everything again.
- The alternate window had no permission to receive events
  (`src-tauri/capabilities/alternate-output.json` adds it). This needs checking in a desktop
  build, because no automated test covers it.

- **Each window hears only its own events.** `onLiveWindowEvent` now listens with the window's
  label. Without one, Tauri delivers every event to every listener, whatever window it was
  addressed to, so the projector would have drawn the stage display.
- A slide imported from PowerPoint with speaker notes shows them in place of the next slide
  (agreed 2026-12-24).

### 3. Message and speaker timer

- `stageMessage` and `speakerTimer` in the store. Neither is saved between runs or shared in a
  live session, and both go when the person signs out.
- `lib/stage/speakerTimer.ts` holds when the timer ends, not a ticking number, so the desk and
  the stage display agree. Start, pause, add a minute, reset, remove. After zero it counts up
  in red.
- `StageControls` sits in the Live panel, only while a stage display is on.
- The message is a yellow band across the stage display, up until the operator clears or
  replaces it.
- Both travel inside the stage scene, to the alternate output only. The projector's page
  doesn't listen for that event, and tests hold both lines
  (`useLiveSync.privacy.test.tsx`, `LiveView.cleared.test.tsx`).

### 4. Auto-show setting

- `settings.sermonListener.autoDisplayLevel`: `'clear' | 'likely'`, `'clear'` by default. In
  settings: "Only clear references" and "Likely matches too", shown while auto-show is on.
- **Not mapped to the follower's `minConfidence`**, as first planned. That threshold also decides
  which verses are listed, so raising it would hide the suggestions. And confidence isn't
  clarity: an ordinary "John 3:16" is only medium, while a close wording match is high.
- Instead each heard verse records what the speaker named (`DetectedVerse.named`). Clear means
  book, chapter and verse. A chapter alone, a passage recognised from its words, a run-together
  number ("Matthew 542") and an LLM answer are likely matches.
- A chapter held back goes up once its verse is said ("Joshua 24" … "verse 15"). A suggestion
  goes up when the speaker then names it.
- With clear references only, "next verse" moves on from what is on screen, never from a
  suggestion the room hasn't seen.
- Saved settings move to version 2: an install that has ever switched auto-show gets
  `'likely'`, on or off at the time. Everyone else gets `'clear'`.
- Spoken commands heard clearly ("open Joshua 24") keep working with auto-show off, as before.
- The live app's speech provider is `native`, checked read-only on 2026-12-24. Tests cover the
  decisions from text; real speech through the on-device listener still needs a trial.

- The heard verses bar says why each verse is there ("Named by the speaker", "Matches the words
  quoted") and marks with "?" any the speaker didn't name (`whyHeard.ts`). Phones in a live
  session don't show this yet: it would need a Convex schema change.

## Risks

- **A dark logo disappears on black.** The setting previews the logo exactly as the projector
  shows it.
- **Collaborators' devices.** The logo lives on one computer, so a cleared screen on someone
  else's device is black until the logo syncs to the church account.
- **The alternate window in a real desktop build.** Its permission to receive events is new and
  can only be proved by running the app with a second display.
