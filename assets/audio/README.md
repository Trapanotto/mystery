# Altgrund field effects

Original game sound effects generated with Sound for this project. The mono PCM bank uses 24 kHz and contains separate rain and wind loops, thunder, a bronze bell, wet gravel and wood footsteps, mud, creaking and a mechanical switch. The seams of the two loops were crossfaded before export.

The cue table in js/audio.js gives each offset and length in seconds. The camera and clue effects combine several clips at different playback rates. A single Web Audio buffer is decoded after the first click. The low-pass filter muffles weather indoors and the wind and bell pan with the player's viewing direction.

The tape encounter adds two original Sound effects to the same bank. A crossfaded seven-second hover loop follows the aircraft in stereo, with speed, level and panning driven by its flight and the player's orientation. A five-second radio interference sample punctuates playback, beam activation and departure. No new audio is fetched at the church.

The compact graphics profile uses a lossless FLAC copy of the same bank after the first interaction. Browsers without compatible decoding fall back to the WAV. To regenerate on macOS, run `afconvert -f flac -d flac assets/audio/altgrund.wav assets/mobile/altgrund.flac` from the repository root.
