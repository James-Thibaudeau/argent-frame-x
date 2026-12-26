---
paths:
  - "src/{audio,music,voices,sfx,score,jukebox}.js"
  - "jukebox.html"
  - "tools/check/sound.mjs"
  - "docs/MUSIC.md"
---

# Sound and music

- Only `src/music.js` uses Tone.js, and it is handed it: `src/audio.js` loads
  it on the first key press, and the game goes on without music if it
  cannot. Every stage, practice path and arena names its suite (`music`);
  every suite has the tracks its stages call for, every note is in its
  track's key, and the check holds them to it. Each stage has a key and tempo
  of its own (settled).
- The music's chords, leads and drums are `src/voices.js`: a few plain nodes a
  note, off the graph when it ends. Not Tone's `PolySynth`, `NoiseSynth`,
  `MembraneSynth`, `Filter` or `Distortion`: each keeps many nodes running
  whether it sounds or not, and a phone's audio could not keep up in a fight
  (the check holds this). Before adding anything of Tone's, count its nodes.
- The sound can stop without the page being hidden. `wake()` and `watch()` in
  `src/audio.js` start it again; nothing else suspends the context.
- Every sound that is not the music or a line of the story is `src/sfx.js`,
  on plain Web Audio. What an event sounds like is its entry in `SOUNDS`
  there, made of the kit's instruments (`boom()`, `thud()`, `clang()`,
  `zap()`, `whoosh()`, `whine()`, `pip()` and the rest), never a bare
  oscillator or a hiss, and timed on the audio's clock (`t + seconds`), never
  with a timer. A new sound gets one of itself in `SAMPLES`: the jukebox's
  button for it, and what the check plays. Levels are `SOUND` in
  `src/config.js`; a sound's own loudness is its `g`. In the kit a source is
  stopped with `ends()`, never `stop()`, and a sound's way to the bus is `strip()`:
  that is how it is taken off the bus the moment it ends, and counted while
  it sounds (`SOUND.VOICES` is the most at once). Left wired in, ended sounds
  pile up on a busy page until the audio cannot keep up; the check holds
  every sound to it.
- Stage 5's wheels are the one effect the sequencer times: `joint` is handed
  over by `score.js` with the notes (`JOINTS`, on the hats' accents) and
  played by `sfx.js`. `rails()` in `score.js` says how near and on which side.
  `LATE` in `src/music.js` is how long the music's compressors hold it back:
  add or take one away and it changes with it (the check counts them).
