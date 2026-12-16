# Offline and media support

| Capability | Offline condition |
|---|---|
| GRE Quant, Verbal, writing editor | Production cache installed |
| TOEFL Reading and sentence tasks | Production cache installed |
| Lessons, daily plans, analytics, review | Shell, content and IndexedDB available |
| Dictionary and vocabulary | 150 entries in cache. Install full index through Content packs. |
| Listening and spoken cues | An installed local English speech voice |
| Recording | Secure context, MediaRecorder, microphone permission and space |
| Speech recognition | Manual transcription only |
| External feedback | Internet, explicit approval and provider support |

The generated service worker hashes the release, caches core assets, and uses index.html for offline route navigation. Dictionary shards are excluded from precaching. A waiting update can be applied from Content packs when outside a strict session. Storage may be evicted by the browser.

A mock checks the local voice and microphone where applicable. Clips use the installed voices in turn order. Strict playback marks a clip started before speaking. Shared questions do not replay it. Failed playback or capture interrupts a strict run. Practice exposes transcript and replay. Speaking capture chooses a supported WebM, MP4 or Ogg format, limits the clip to 15 MB, releases tracks and stores the Blob locally. Use Settings to export or delete an individual recording.

To verify hardware, start a TOEFL Speaking section, listen to the voice sample, grant microphone permission, repeat a sentence and complete the section. Play the recording from results, reload and play it again. Also try denying permission. Confirm the app offers practice and does not penalize the failure.
