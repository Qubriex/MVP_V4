# Fault 13: comparing Telugu voices

Sasi's fix list, 26 December 2026. The tutor's Telugu voice did not sound native.
The live voice stays the current one (`gemini-3.8-flash-tts`) until you choose.

## 1. Make the samples

Run this on a machine whose environment already has the keys. Never put keys in
the repo or in a chat.

| Voice | Settings it needs | Paid? |
|---|---|---|
| Current (Gemini) | `GEMINI_API_KEY` | uses your existing Gemini quota |
| Sarvam Bulbul V4 Flash | `SARVAM_API_KEY`, and optionally `SARVAM_TTS_MODEL` and `SARVAM_TTS_SPEAKER` | yes |
| ElevenLabs Eleven v4 | `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, and optionally `ELEVENLABS_TTS_MODEL` | yes |

```
cd backend
npm run voice:samples -- --dry-run                                         # what would run
npm run voice:samples                                                      # current voice only
npm run voice:samples -- --providers=gemini,sarvam,elevenlabs --yes-paid   # all three
```

- **Paid voices:** they run only with `--yes-paid` *and* their keys in place. Any
  voice without its keys is skipped, and the script says which setting is missing.
- **Model IDs:** the default model IDs (`bulbul:v4-flash`, `eleven_v4`) could not be
  checked against the providers' documentation. Copy the exact IDs from each
  dashboard into the settings above. The script lists your ElevenLabs account's
  models and says whether Telugu is supported.
- **Output:** the clips go to `proof/voice-samples/`. The `blind/` folder has the voices
  renamed `voice-A`, `voice-B` and `voice-C`, and `blind/KEY.json` says which is
  which. `manifest.json` records how long each clip took to make.

## 2. Listening test (at least 10 Telugu speakers, from Telangana and Andhra Pradesh)

Give listeners only the `blind/` folder. Do not name the voices. Play the voices
in a different order for each listener.

| Listener | Region | Voice | Natural? (1–5) | "range" right? | "for loop" right? | "print" right? | Easy to follow? (1–5) |
|---|---|---|---|---|---|---|---|
| 1 | Telangana / AP | A | | yes / no | yes / no | yes / no | |
| | | B | | | | | |
| | | C | | | | | |

Then ask: *which voice would you like your tutor to have?*

**Switch only if** one voice clearly wins, says the code words correctly and
starts quickly (see `manifest.json`). To switch, set `QBX_VOICE_PROVIDER` to
`sarvam` or `elevenlabs`, plus that voice's settings, in Vercel and redeploy.
To switch back, delete the setting.

## How code is read aloud (fixed on this branch)

Before this fix, the app dropped everything in brackets before speaking: `range(1, 6)`
was said as just "range", and `5 * i` as "5 i". Now code keeps its meaning:

- `range(1, 6)` is said as "range 1, 6";
- `5 * i` and `n*i` are said as "5 times i" and "n times i";
- English glosses in brackets inside Telugu or Hindi, like "సున్నా (zero)", are
  still left out, and Markdown `*italic*` and `**bold**` are not read aloud.

**Before this goes live, re-record the lesson audio.** 181 of the 2,536
pre-recorded clips (about 56,000 characters, mostly the Telugu and Hindi
"Listen" lines) now have new text. Until they are re-recorded, each of those
lines is made live the first time it plays, and that fails while the Gemini
quota is used up (fault 5). Run `npm run voice:prerender` against the
production database when the quota allows (it resumes if it stops), or
**/dev → Tools → Record lesson audio**. Make the voice samples after this,
so listeners hear the fixed text.
