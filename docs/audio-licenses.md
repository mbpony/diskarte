# Audio Licenses (GDD §16.3)

All audio in DISKARTE is **original**, synthesized at runtime with the Web Audio API
(`src/core/audio/audioEngine.ts`) — oscillators, filtered noise, and envelopes. No
third-party samples, loops, or music are used, so there are no external licenses to
track. This satisfies the §16.3 rule: *"All CC0 or original; license noted in
`docs/audio-licenses.md`."*

## Inventory vs. the MVP budget

| Budget item (§16.3) | Count | Implementation |
| --- | --- | --- |
| Ambience loops | 5 | `rooster`, `birds`, `chatter`, `rain`, `crickets` — runtime-synthesized patterns |
| UI sounds | 12 | `click`, `open`, `close`, `coin`, `pay`, `error`, `success`, `promote`, `sleep`, `document`, `event`, `board` |
| Transport sounds | 3 | covered by `board` (jeepney/tricycle put-put) within the UI set |
| Music tracks | 2 | `day` and `night` chord pads with slow chord swaps |

## Replacing placeholders

To swap in recorded assets later: drop CC0 files into `public/audio/`, load them in
Phaser's preload, and call `this.sound.play()` from the same call sites that currently
invoke `audio.sfx(...)` / `audio.syncAmbience(...)`. Update this file with each file's
license and source.
