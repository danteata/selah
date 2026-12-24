# Service check

## Overview

A volunteer finds out that the projector is unplugged, the microphone is muted or a video is on
someone else's laptop when the service needs it. The service check finds out first. It opens from
the Live header (until the output is open, and where the panel is wide enough) and from the command
bar.

Behold calls its version a sound check. In a church that is the musicians', so this one is the
**service check** (see [GLOSSARY.md](../GLOSSARY.md)).

## What it checks

| Line | How |
|---|---|
| Microphone | Opens the chosen microphone and listens for up to five seconds. Says when it is silent, very quiet, not allowed, or not the one chosen. If the listener is on, it reads the listener's own level. Left out where the listener is turned off. |
| Main output | Open, or its display connected, or only one display found. |
| NDI | Only while it is on: whether frames are going out. |
| Stage display or alternate output | Its error, a missing display, the same display as the main output, or nothing to show. |
| Service order | Loads every picture and video as the output does. Saves a copy of cloud files on the way, so they no longer need the internet. Lists each one that won't show, or that needs the internet. |

`services/serviceCheck/` holds the checks, one file each. `ServiceCheck.tsx` runs and shows them.

## Not in the first version

- Running by itself when the output opens. A check that interrupts going live has to earn it.
- Whether the speech model is downloaded, and playing a test sound through the speakers.
- System sound can't be tested until the listener is on.
