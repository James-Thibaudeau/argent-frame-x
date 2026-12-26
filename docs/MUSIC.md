# Music: a score for each stage

Built. This replaced the music there was (one path track and one arena
track for every stage, in A minor, played on plain Web Audio) with a rig
built on Tone.js and a suite of tracks for each stage: its path, its mid-boss
where it has one, and its boss. The rules for music that `docs/PLAN.md` had
settled stay; they are listed under Kept. What is left is judging it by ear,
in `jukebox.html` and in each stage: see Still to do.

## In short

- Tone.js, loaded from the CDN as three.js is. Nothing to install.
- One rig, shared by every track: a detuned supersaw pad through a low-pass
  that an LFO moves; an FM bass with a sub under it, distorted, and pumped
  down on every quarter note; hi-hats of filtered noise with accents; a kick
  and snare made in code; a high arpeggio lead; and the drone. No plain sine
  or square wave is heard dry.
- Each stage is a suite: its own key, tempo, chords, grooves and sound
  settings. A suite has a path track, a boss track, and a mid-boss track if
  the stage has a mid-boss. The three share material, so a switch is the same
  piece changing, not another song.
- Every track is an eight-bar loop that comes round without a seam.
- Two numbers move it. Drive is the throttle, as now: drums and bass come in
  with speed. Intensity, 0 to 1 (`setIntensity`), opens the filters and
  brings in the arpeggio lead as the mech's locks gather.
- Stage 1's path track is the reference: 132 bpm, F minor.

## Kept from the music there was

Settled in `docs/PLAN.md` (Music) and the stages' own files in `docs/plan/`. The score
keeps all of it:

- The music is always under the sound: shots, hits and alarms are heard
  first, and the sounds in `MUSIC.DUCK` push it down.
- On the path the tempo never follows the throttle; speed is heard as layers
  coming in. A boost adds the ride and doubles the lead an octave up.
- Into an arena: two bars of build-up, then the drop (one bar into a
  mid-boss). A boss track has no rising notes and no pips: those are
  the boss's warnings.
- A boss's second phase is busier. Once a boss is down there is only the
  drone (`MUSIC.REST`).
- Stage 3's blackout: the music cuts dead with the lights, leaving the drone
  and a half-time kick, and builds back over two bars as the power returns.
- Stage 4's way out: the boss track goes on at its busiest, with the ride,
  and cuts to the drone in the light.
- Stage 5's fly-off: only the drone, and the wind.
- Pausing fades it out, and it carries on from the top of the bar it stopped
  in. A result card stops it, and the next run starts from the top.
- Nothing in the music changes the simulation.

What changed: one key and two tempos for every stage gave way to each
stage's own; the instruments were rebuilt on Tone.js; intensity is new.

## Files

| File | What it is |
|---|---|
| `index.html` | The import map gets `"tone": "https://cdn.jsdelivr.net/npm/tone@15.1.22/+esm"`, pinned as three.js is. jsDelivr's `+esm` build resolves Tone's own import (`standardized-audio-context`); the plain `build/esm` does not. |
| `src/score.js` | The notes: every suite as data, the rig's settings as data (`RIG`), the sequencer (`createScore`), what plays on each sixteenth (`notesAt`), which track is wanted now (`scene`), how intense it is (`intensity`), and how the sound follows it (`toneOf`). No Tone, no three.js, no DOM: the check runs it in Node, and it is on CLAUDE.md's list of such files. |
| `src/music.js` | The rig: the instruments and effects, Tone's and `voices.js`'s, built from `score.js`'s settings, playing the notes the sequencer hands over at the times it gives. Browser only, as `render.js` is. Nothing else in the game knows Tone is there. |
| `src/voices.js` | The chords, leads and drums, a note at a time on plain Web Audio, and the filters and distortion: see What it costs. |
| `src/audio.js` | Loads Tone on the first key press (`import('tone')`), hands it its AudioContext and master gain, and passes frames and events on as now. If Tone fails to load (offline, the CDN down) there is no music, a line in the console, and every sound effect still plays. The story's two sounds are here too (Helm's voice and the radio's click: see Cutscenes and the radio). |
| `src/config.js` | `MUSIC`: the mix (`MIX`), the ducking, the pump, intensity's floors (`FLOORS`) and what it moves (`TONE`), smoothing times, the layers' thresholds (`PATH_LAYERS`, `FIGHT_LAYERS` for drive, `LEVEL_LAYERS` for intensity), the lead-in and the rest. Tempos and keys are the suites' in `score.js`. |
| `src/stage.js` | Every stage, practice arena and practice path names its suite (`music`). A fight or section says which track it takes where the default is wrong (`cue`). |
| `src/main.js` | Each frame, asks `score.js` for the scene and the intensity, and hands them on. |
| `jukebox.html`, `src/jukebox.js` | What `gallery.html` is for the models: every suite and track on its own, with sliders for the throttle and the locks, and buttons for what the game does (a second phase, a new fight, the boss down, a clear, the power out, stage 4's way out, a cutscene up), and two that play the story's sounds (Helm, Radio). A meter shows the level. `?suite=&track=&throttle=&locks=` sets it, `&scene` starts it under a cutscene, and `&lite` plays it as a phone does. It is where the music is judged by ear. |
| `tools/check/sound.mjs` | The music's checks (`node tools/check.mjs sound`), rewritten against `score.js`: see Checks. |

### Why the notes are apart from the sound

The check runs in Node, with no browser. The old music was driven there
through a stand-in AudioContext; Tone wants a real one. Keeping every
decision in `score.js` (what plays, when, when it switches, how loud each
layer is) keeps all of that checked, timing included; `music.js` only turns
notes into sound. What the check cannot hear is the sound itself, which
`jukebox.html` is for.

## The rig

One set of instruments, built once, when Tone has loaded. A suite changes
their settings (its `tone`: see Suites); it does not build its own. The
numbers are `RIG` in `score.js` and `MUSIC.MIX` in config, set by measuring
(the whole about as loud as the old music) and to be tuned by ear.

```
drone ──────────────────────────────────────────────────────┐
pad ── low-pass (LFO) ── chorus ─────── pump ──────────┐   │
bass: FM ── distortion ── LP ─────┬── pump ──┐          │   │
      sub ── saturation ──────────┘          │          │   │
kick, snare, hats, ride, crash ──────────────┼─ band ───┼── warmth ── glue ── limiter ── duck ── fader ──> audio.js: a gain sfx.js dips ── master ── limiter
arp lead ── low-pass ── delay ───────────────┤
stabs, motif ────────────────────────────────┘
sends: one reverb, one delay in time with the tempo
```

- **The band** is everything but the pad and the drone, on a gain of its
  own, so that under a cutscene it can go and they stay. The sends to the
  reverb and the delay are taken before it, so what was ringing dies away in
  them rather than stopping.
- **Drone.** Two detuned sawtooths, a triangle a fifth up and one an octave
  up, through a low-pass at 300 to 700 Hz, as now, tuned to the suite's
  root. It is what is left when everything else stops.
- **Pad.** `createVoices` with seven saws spread over 35 cents (the supersaw): attack 0.5 s,
  release 1.6 s, twelve voices (a chord of four, and at 150 bpm the tails of
  the two before it). Through a little distortion where the suite asks for
  grit, into a 24 dB low-pass (`rolloff: -24`, Q 2.5) whose cutoff a
  `Tone.LFO` moves, its rate set from the tempo: one cycle in two bars unless
  the suite says otherwise (`lfoBars`). Where the LFO swings between is where
  intensity is heard most (see Intensity). Then a light `Tone.Chorus` for
  width, and the pump.
- **Bass.** Two layers, both mono. A `Tone.FMSynth` (harmonicity 1,
  modulation index 6 to 14, a modulation envelope that falls away in 60 to
  120 ms: the punch is the index dying) through distortion (`grind()`, 0.3 to
  0.6, oversampled 2x) and a low-pass at 400 to 3000 Hz. Under it, a sub an
  octave down: a sine through `Tone.Chebyshev` (order 2, mostly dry), so it
  has a harmonic a phone's speaker can play and is never a dry sine. Both go
  through the pump.
- **The pump.** The sidechain sound, made by hand. On every quarter note the
  pad's and the bass's gain drops at the beat and comes back over about a
  dotted sixteenth (two `setTargetAtTime`s), scheduled by the sequencer
  whether the kick plays that beat or not. Depth from 0.35 with
  no drive to 0.7 at full (`MUSIC.PUMP`). Drums, arp and drone are not
  pumped.
- **Kick.** `createHits`, a falling sine (pitch decay 0.03 to 0.06, 6 to 8 octaves,
  decay 0.3 to 0.45) with a click on top, 3 ms of noise high-passed at 3 kHz,
  and a little saturation so it reads on small speakers.
- **Snare.** Noise (white, decay 0.12 to 0.2) through a
  band-pass at 1.6 to 2.2 kHz, over a body: a triangle at 180 to
  220 Hz falling an octave in 40 ms. A short room on the reverb send.
- **Hats.** Noise through a high-pass at 7 to 9 kHz and a gentle
  peak near 10 kHz. Closed: decay 25 to 40 ms. Open: 120 to 250 ms, choked by
  the next closed one. Velocity from the pattern: accent, normal and ghost
  are 1, 0.6 and 0.35.
- **Ride and crash.** Noise through high-passes at 6.5 and 7 kHz, longer
  decays, as now.
- **Arp lead.** `createVoices` with three saws (spread 20) and a filter envelope (attack 0, decay 120 ms), ten
  voices, so its notes can ring into each other; into a low-pass that
  intensity opens, a dotted-eighth `Tone.FeedbackDelay` and the reverb send. It runs
  the chord's tones two to three octaves over the bass, in the order the track
  gives. Silent at low intensity: see Intensity.
- **Stabs** (fights, and stage 4's fleet). `createVoices` again,
  with a short envelope (a suite can slow its attack and
  lengthen its release): chords off the beat, through the delay.
- **Motif** (where a track has a tune). Two detuned saws, a longer release, and a second voice under it
  where a track has one (`harm`, in steps of the scale). Nothing in the rig
  slides between notes.
- **Effects.** One `Tone.Reverb` (decay 2 to 5 s by suite; it makes its
  impulse response once, at load, and the rig waits on `reverb.ready`), and
  one `Tone.FeedbackDelay` in time with the tempo. Over everything: warmth
  (15% of the mix through a soft clip, `tanh`, scaled so quiet passages pass
  unchanged, the rest dry: `MUSIC.WARMTH`), a gentle `Tone.Compressor` (3:1,
  an attack slow enough to let the kick through), a `Tone.Limiter` at -3 dB,
  the duck (as now), and the fader (pauses and result cards), into
  `audio.js`'s master, so mute works as it does. On the way there it goes
  through one gain of `audio.js`'s, which `sfx.js` turns down for a moment
  under the biggest sound effects (a boss going up, the mech hit) and lets
  come back: by at most `SOUND.DUCK`, and 0 there turns it off. After the
  master, where the sound effects join, one more limiter at -1 dB (`SOUND` in
  config), which does nothing until the two together would clip; the jukebox
  has the same.
- **On phones** (`lite`, when the pointer is coarse): the pad's count 3, no
  chorus, the bass's distortion not oversampled, the reverb at most 2 s.

### What it costs

The audio has 2.7 ms to make each 128 samples, and a phone that misses it
crackles and can lose its output altogether. What the music costs is mostly
how many nodes there are, not what they do. Tone's instruments keep theirs
running whether they sound or not: a `PolySynth` voice is some twenty, a
`Filter` or an envelope several, and in a fight that was some 600 sources that
never rested. So all but the bass, the sub and the drone are `voices.js`'s:
the same waves, levels and envelopes in a few nodes a note, gone when it ends.
On a Mac, old and new side by side for a minute, the music of a fight went from
19% of a core to 8.5% and its slowest blocks from 0.95 ms to 0.45; stage 1's
fight, everything sounding, from 19% to 10%. Three more things went with it:

- Tone takes its ended notes off the graph when the page is next idle, which a
  phone drawing the game never is: `tidy()` gives it 300 ms at most.
- Tone opens an AudioContext of its own on loading, which ran beside the
  game's. `Tone.setContext(ctx, true)` closes it.
- If the sound is stopped anyway, `audio.js` starts it again: when the context
  says so (`statechange`), at a press, or when its clock has stood still for
  two seconds while it says it is running.

One thing sounds a little different. In a roll of snares closer together than
each one lasts, Tone let the last one's noise run on under the next, which made
the highs about 1 dB louder. Now each cuts the last.

No `'square'`, `'pulse'` or plain `'sine'` oscillator is a voice of its own
anywhere in the rig. The rig's settings are data in `score.js`, so the check
holds them to that, and to enough voices that no note is dropped.

## Suites

A suite is data in `score.js`, keyed by name:

```js
meridian: {
  name: 'meridian',
  tone: { reverb: 2, lfoBars: 2, dist: 0.35 },        // the sound's settings
  path: { bpm: 132, key: 'F aeolian', chords, beat, bass, arp, motif, passes },
  boss: { bpm: 140, key: 'F phrygian', chords, stab, phase2 },
  // mid: { ... }        where the stage has a mid-boss
}
```

What a track leaves out it takes from the path's or the fight's defaults in
`score.js` (`PATH`, `FIGHT`). A track has:

- `chords`: eight, one a bar. A chord is its bass note and the tones the arp
  runs over.
- `beat`: sixteen steps a line, lines per drum, each with the layer that
  brings it in: `X` accent, `x` normal, `-` ghost, `.` rest. A pair of lines
  alternates bar by bar.
- `bass`: sixteen steps, each a letter for a note of the bar's chord (`r`
  root, `o` octave, `f` fifth, `t` third, `n` the next chord's root, `p` the
  step below), or a rest.
- `arp`: an order over the chord's tones. Its length need not be sixteen: six
  against sixteen keeps it shifting, as now.
- `motif`: a tune, as `[sixteenth it starts on, note, sixteenths long]` a bar.
- `passes`: what is different the second, third and fourth time round (the
  motif in, the drums broken up, a breakdown with no kick), so an eight-bar
  loop played for three minutes does not wear. The harmony and the loop are
  eight bars; the passes make the piece 32 bars round; a track can still come
  in on any bar.
- `keep`: notes outside the key that are the track's own (the leading note,
  a borrowed chord). The check allows those and no others.
- And where a track wants them: `swing`, `rolls` (the hats' last beat in
  thirty-seconds), `stab`, `harm`, `phase2` (what its second phase changes)
  and `tone`.

A track's last bar leads back into its first (a dominant, or a chord a step
from the tonic), so the loop has no seam: a note may ring over the join, and
nothing stops or starts twice at it.

### The six

| Stage | Suite | Path | Mid-boss | Boss |
|---|---|---|---|---|
| 1 Station Meridian | `meridian` | F minor, 132: the reference | none | The warden: F Phrygian, 140 |
| 2 Ilmara Coast | `ilmara` | C Dorian, 128 | none | The rival, first time: C Phrygian, 144 |
| 3 Veyra by night | `veyra` | B♭ minor, 124, half-time | none | The walker: B♭ Phrygian, 132 |
| 4 Dawn Line | `dawn` | D minor, 136 | none | The relay hall, the rival again: D Phrygian, 148; then the way out |
| 5 Sorrel Flats | `sorrel` | G harmonic minor, 140 | The battle car: G harmonic minor, 140 | The engine: G Phrygian, 150 |
| 6 Starfall | `starfall` | F minor, 144 | The rival, last time: F Phrygian, 148 | The crab: F Locrian, 156 |

Only stages 5 and 6 have a mid-boss, so only their suites have a mid track.
A mid-boss added to another stage later brings one with it.

Every boss track is on its path's root, darkened: Phrygian puts the flat
second under it, which is what the arena's track has now. The game starts and
ends in F minor.

**1. Meridian (Station Meridian).** The reference: the rig as it sounds
plain. Clean and mechanical, little reverb (2 s), a dry snare.

- Path, F minor, 132. Chords: Fm, Fm, D♭, D♭, A♭, A♭, E♭, C. The C major
  (its E natural) in bar 8 pulls back into bar 1. Four on the floor once
  there is drive; the bass in eighths off the beat, jumping the octave, and
  sixteenths at speed; hats in sixteenths, accented on the off-beat eighths;
  the arp up through the chord, in sixteenths. The motif on the second and
  third passes.
- Boss, the warden: F Phrygian (G♭), 140. Chords: Fm, Fm, G♭, Fm, Fm, D♭,
  C♭ (the tritone), G♭. The kick broken (`X.....X...X.....`), stabs of a
  tritone with a fourth on top off the beat every other bar, the bass in
  sixteenths. Second phase: the kick on every beat, the ride, stabs every
  bar.

**2. Ilmara (Ilmara Coast).** Daylight and the open sea; the rival's first
fight.

- Path, C Dorian (minor with a major sixth, A natural: the brightest of the
  six), 128. Chords: Cm, Cm, F, F, E♭, B♭, F, Gm. A broken beat
  (`X..X..X...X.....`), the snare on 2 and 4, the hats swung (`swing: 0.15`),
  long bass notes. The pad's LFO slow (four
  bars) and wide; reverb 3.5 s.
- Boss, the rival: C Phrygian (D♭), 144. It brings in **the rival's motif**:
  five notes, the root, the flat second, the fifth, the flat sixth and the
  fifth again (C, D♭, G, A♭, G). It comes back in each of the rival's
  fights with more to it, as the rival does. Second phase: the motif doubled
  an octave up.

**3. Veyra (Veyra by night).** Night, rain and lit windows; the blackout.

- Path, B♭ minor, 124, in half-time. Chords: B♭m, B♭m, G♭, G♭, E♭m, E♭m,
  F, F (F major, its A natural). The kick on 1 and on the "and" of 3, the
  snare on 3; hats in sixteenths with rolls into bars 4 and 8 (thirty-seconds
  in the last beat); the most distorted bass of the six, and the pad's cutoff
  low. At full drive the snare goes to 2 and 4: double time.
- The blackout and the power back: as now (see Kept), on this suite's drone
  and kick.
- Boss, the walker: B♭ Phrygian (C♭), 132. Half-time while it stands, slow
  and heavy: low stabs, the sub to the front. Down on its last legs
  (`walkerdown`, `src/fallen.js`), the drums go to double time. Its steps are
  sounds of their own; the music is not put in step with them.

**4. Dawn (Dawn Line).** The battle line in space, and the flagship.

- Path, D minor, 136. Chords: Dm, B♭, F, C, Dm, B♭, Gm, A (A major, its
  C♯). A straight eighth-note bass with the sub forward, four on the floor,
  open hats off the beat; the longest reverb (5 s), and the delay on the arp.
  A brass-like stab (the FM bass's voice with a slow attack, index 3) on bars
  1 and 5: the fleet.
- Boss, the relay hall: D Phrygian (E♭), 148. The rival's motif again, now
  with a second voice a fourth under it. Second phase: when the first relay
  breaks (`relay`). Then the way out, as in Kept.

**5. Sorrel (Sorrel Flats).** The train across the desert.

- Path, G harmonic minor (D major is its fifth, with F♯), 140. Chords: Gm,
  Gm, E♭, E♭, Cm, Cm, D, D. The wheels: the hats in one figure all through,
  accented as rail joints go by, which is the figure the wheels' own sound
  keeps (The train's wheels, below); a galloping kick (1, the last sixteenth
  of 2, 3); the bass in a gallop (root, root, octave). A little grit
  (distortion) on the pad, for the heat.
- Mid-boss, the battle car: the same key and tempo, so it comes in on the
  next bar with nothing to change but the parts. The drums full, stabs in
  threes, a motif of its own.
- Boss, the engine in the storm: G Phrygian (A♭), 150. The storm's wind is a
  sound effect: the pad stays under 2 kHz in this track to keep clear of it
  (`padMax`). Second phase: the first time its hood opens (`hoodopen`). The
  fly-off: only the drone.

**6. Starfall.** The last stage: back in F minor, faster, everything in.

- Path (the drop), F minor, 144. Chords: Fm, D♭, B♭m, C, Fm, D♭, G♭ (the
  Neapolitan, borrowed), C. Meridian's motif comes back on it.
- Mid-boss, the rival at the dish: F Phrygian (G♭), 148. The rival's motif
  whole, and a second voice a fifth under it for the great blade.
- The climb: the path track with the mid-boss's drums under it, as the plan
  proposes.
- The hangar door, with the rival on the mech's side: the rival's motif in F
  major (F, G, C, D, C) over the path's drums.
- Inside: only the drone.
- Boss, the crab: F Locrian (G♭ and C♭), 156. The last fight has a track of
  its own, which answers the plan's open question.

## Scenes: which track plays

`scene(sim, stage)` in `score.js` says what is wanted; the sequencer gets
there as the table says.

| Scene | When | What is heard | How it comes in |
|---|---|---|---|
| idle | menus, hangar, cards | the drone, as now | |
| path | `sim.mode` is `'path'` | the suite's path track | from the top of the loop, on a crash |
| dark | the path, `sim.blackout` | the drone and a half-time kick; the track stops dead | at once (its gain to 0 in 25 ms) |
| back | the power back | the path track built back over two bars | on the next bar |
| mid | `sim.mode` is `'held'` (or the hold's own `cue`: the hangar door's is `'door'`), or an arena whose `cue` is `'mid'` | the suite's mid track | a bar of lead-in (the tempo ramping, where it differs), then the drop |
| boss | an arena with its boss up | the suite's boss track | two bars of lead-in (a heartbeat kick, a snare build, the tempo ramping from the path's to the boss's), then the drop |
| phase 2 | the boss's second phase | the boss track's second arrangement | on the next bar |
| chase | stage 4's way out (`chase`, as `main.js` works it out now) | the boss track at its busiest, with the ride | no break |
| rest | `bossdown` (not the hall's), `daylight`, the fly-off | only the drone, for `MUSIC.REST`, and for as long as stage 5's wreck is still slowing; nothing more until the card | at once, fading over half a second |
| after a mid-boss | the hold won (`bossdown` with `held`) | a bar of the drone, then the path track | from the top of the loop, on a crash |

Which event is each boss's second phase: `phase` for the warden and the
rival, `walkerdown` for the walker, `relay` for the hall and `hoodopen` for
the engine.

Stage 6's climb, door and inside are sections with a `cue` of their own
(`'climb'`, `'door'`, `'drone'`). By default a hold is `'mid'` and an arena
`'boss'`; a stage sets `cue` only where that is wrong (stage 6's dish is an
arena and `'mid'`, and the hangar door is a hold and `'door'`: `hangar()`
lays it with the cue). A practice arena or path (`?arena=`, `?path=`) names the
suite of the stage it comes from.

A switch lands on the old track's next beat. The tempo changes only in a
lead-in, ramping over it. Coming back to the path after a fight, the path
track starts again from the top at its own tempo.

## Cutscenes and the radio

The story is told on the radio while the mech is flown, and in cutscenes
where it is not (`docs/plan/story.md`). `main.js` tells the
audio two things: `show`, true on every frame a cutscene is up, and a `line`
event as each line begins, with `who`, `machine` (Helm's voice, under either
of its headings) and `scene` (in a cutscene, or on the radio). A cutscene is
not a pause: the music goes on under it, and `running` is as it would be in
play.

**Under a cutscene** the suite is down to its drone and pad. Which parts
those are is the score's (`UNDER` in `score.js`: the pad of all the notes,
and the drone, which is the sequencer's own); everything else fades out on
the band over about a second (a time constant of 0.3 s), and the pad goes on
through the track's chords in its key and tempo, with no pump, there being
no kick to pump to. The track that was playing is held: nothing changes
under a cutscene, whatever the moment wants.

**Out of one**, what is wanted comes in afresh on the next beat:

| The cutscene | Under it | As it ends |
|---|---|---|
| as a stage begins | the path track's pad | the path track from the top, on a crash |
| at a boss's gate | the drone and pad of what was playing | the two bars of lead-in, then the drop |
| at a fight on the path | the same | the bar of lead-in, then the drop |
| in the middle of a track still wanted after it | its pad | the same track from the top of its loop, with a crash and no second drop |
| after a boss is down, or at a clear | only the drone, as there now | as there now |

So the build-up into a fight begins as a cutscene at its gate ends, not as
the mech comes through it; with no cutscene there (practice, or one already
seen this visit) it begins at the gate, as before. If the lead-in had begun
a frame before the cutscene came up, it begins again from its first bar as
the cutscene ends. A pause in a cutscene is a pause: the music fades, and
comes back still under it.

**Helm's voice.** A line with `machine` set has a sound of its own, the same
every time, so that the voice is known before it is named. It is low, about a
second long, and a little wrong: a struck tone between D♯2 and E2 (a
triangle at 79.9 Hz) that sags about a quarter of a semitone as it dies, with
two partials at 2.83 times it, 2.3 Hz apart, that beat slowly against each
other, and a glint at 5.4 times it that goes first. Every partial is a
quarter-tone or so from any note, so it is in no suite's key and sounds the
same in stage 1 as in stage 6. No noise in it, so it does not vary. It is
played in `audio.js` into the master, under the limiter like everything
else, with its numbers in `HELM` there: 0.2 for the body and 0.06 for each
of the pair, about the low note of a kill, and under a boss's alarms. It is heard on the radio and in a cutscene alike.

**The radio.** A line on the radio that is not Helm's begins with a click: a
12 ms burst of noise band-passed at 3.2 kHz (0.03), the same again 70 ms
later at 0.6 of it, and a short chirp up from 1.9 to 2.3 kHz (0.012), so that
a line arriving is heard without being looked for. It is far under a rifle
shot (0.05). An ordinary line in a cutscene has no sound at all. (Whether each
speaker should have a sound of its own is still open in the plan; none does.)

## Intensity

`setIntensity(x)`, 0 to 1. The music only takes the number. Where it comes
from is `intensity(sim)` in `score.js`, which `main.js` calls each frame.

What raises it is the mech's homing lasers locking on: `sim.player.locks`,
out of `sim.player.laserMax` (0 without emitters, or with the power out).
Each lock is a step up. The launch is the peak, so it holds for a bar after
the locks are spent before it falls. The sequencer puts a floor under it in
a fight, from what it is playing (`MUSIC.FLOORS`), so a mech without laser
emitters still has it:

```
level = floor + (1 - floor) * locks / laserMax
```

| Where | Floor |
|---|---|
| the path | 0 |
| a mid-boss | 0.35 |
| a boss | 0.4, and 0.6 in its second phase |
| the way out | 0.9 |
| the power out | 0: nothing works, the music neither |

The sequencer smooths it: up with a time constant of 0.25 s, and down with
one of 2.5 s once the bar's hold is over (`MUSIC.INTENSITY_RISE`, `_FALL`).

What it does, from nothing to full (the values in between follow on):

| | Pad | Bass | Arp lead | Hats |
|---|---|---|---|---|
| 0 | LFO between 300 Hz and 1.1 kHz, over two bars | low-pass at 500 Hz, index 5 | silent | closed only |
| 0.25 | | | fades in, in eighths | |
| 0.5 | | | all there | an open hat off the beat |
| 0.7 | | | sixteenths | |
| 0.85 to 1 | LFO between 1.2 and 6 kHz, over one bar | 3 kHz, index 14, more distortion | doubled an octave up | |

Cutoffs follow intensity exponentially, as the ear hears them, not in a
straight line (`toneOf` in `score.js`). The thresholds are
`MUSIC.LEVEL_LAYERS` and the ranges `MUSIC.TONE`.

Drive is apart from it, and stays the throttle's (0.6x to 1.6x, more in a
boost; the mech's speed in an arena, as now). It decides the drums and the
bass (`MUSIC.PATH_LAYERS`, `FIGHT_LAYERS`). So a slow mech with every lock on has an open filter
and the arp lead over a half-time kick, and a fast one with no locks has
full drums under a closed filter.

"Lock-ons" here are the mech's locks on enemies. The other reading, enemies
locking on the mech (the boss's beam, gun and fin locks), would make the
music louder just when `MUSIC.DUCK` pushes it down so the warning is heard,
so it is not used.

## What music.js offers

```js
// In audio.js, on the first key press:
const Tone = await import('tone');
Tone.setContext(ctx, true);                          // the AudioContext audio.js made; Tone's own is closed
const music = await createMusic(Tone, master, { lite, joint });   // once the reverb is made; joint(n) plays a wheel

music.setIntensity(x);      // the locks' share, 0 to 1: intensity(sim)
music.update(frame);        // each frame: { running, suite, track, chase, dark, show, train, drive }
music.consume(events);      // ducking, arena, hold, phase, bossdown, daylight, dead, clear
music.state                 // what it is playing: suite, track, bar, bpm, level, drive
```

`window.argent.music` is the music once Tone has loaded; its `state` says
what is playing, for the console.

### The sequencer

- Tone's transport is not used. The sequencer is `createScore()` in
  `score.js`, run each frame as the old music was: it hands over every
  sixteenth that falls within `MUSIC.AHEAD` (0.2 s), each with its time on
  the AudioContext's clock, and `music.js` starts Tone's instruments at those
  times. The pump, the bus and the fader come the same way. So the timing is
  in `score.js`, where the check runs it.
- After a stall the sequencer jumps ahead rather than play what it missed:
  no burst of missed notes, as before.
- Paused, the fader closes (`MUSIC.FADE`); on play it goes back to the start
  of the bar it was in.
- With the page hidden, `audio.js` suspends the context as before.
- `score.js` uses no `Math.random`, so the check sees the same notes every
  run.

### The train's wheels

Stage 5's wheels on the rail joints are a sound effect (`joint` in
`src/sfx.js`), but the sequencer says when.

- The figure is `JOINTS` in `score.js`: a clack and then a double one, twice
  a bar, on the hats' own accents in all three of Sorrel's tracks. Each is
  handed over with the notes of its sixteenth, at the same time on the same
  clock, so the two cannot drift, whatever the throttle, the frame rate or a
  stall does.
- The music comes out 12 ms after its time (its compressor and its limiter
  each look 6 ms ahead) and a sound effect does not, so `music.js` holds a
  wheel back by that much (`LATE`). Another compressor in the rig is 6 more.
- It does not hang on what the music plays: it goes on with the power out,
  under a cutscene, and through the rest after a boss. With the music off, or
  Tone not loaded, `audio.js` runs a sequencer of its own for it.
- How loud, and on which side, is `rails()` in `score.js` (`HEARD`): by the
  nearest of the train's wheels. It is none on the flats, comes up over the
  run-in, and in the storm is by the cars and the engine. As the wreck slows
  the wheels slow with it, off the tempo, and stop.
- `WHEELS` in `sfx.js` is the rest: they are duller far off and in the storm,
  louder in it, or the wind would cover them, and stand back under every
  sound but the small constant ones (the rifle, a hit).
- Measured, not heard: a clack is some 16 dB under the path's tune on average,
  and is heard because it sits where the tune has least, between 250 and
  2000 Hz. The two sound within about 1 ms of each other.

### Loading Tone

- The version is pinned in the import map. The `+esm` build is about 230 kB
  with its one dependency, fetched on the first key press, not with the page.
- Tone plays on `audio.js`'s own context (`Tone.setContext` takes the native
  AudioContext), into its master, so mute and the effects' levels work as
  before. If Tone does not load (offline, the CDN down) there is no music, a
  line in the console, and every sound effect still plays.

## Checks

The check's music section runs `score.js`. It holds:

- Every stage, practice arena and practice path names a suite there is, and
  every track it can call for is in that suite (path; mid where it has a hold
  or an arena whose `cue` is mid; boss). Each stage has a suite, and a key
  and tempo, of its own; no fight is slower than its path.
- Every track is eight bars: eight chords, every line of the beat and the
  bass sixteen steps; played round, bar 8 runs into bar 1 with nothing
  started twice or cut off.
- Every note is in its track's key, or in its `keep`.
- The rig: no `'square'`, `'pulse'` or plain `'sine'` voice (the sub's sine
  goes through saturation); nothing slides; at its busiest no track asks a
  part for more notes at once than it has voices.
- The layers grow with drive and with intensity: over a loop, more notes at
  1.0x than at 0.6x and more at 1.6x than at 1.0x; the arp lead silent below
  its threshold and there above it; no cutoff falls as intensity rises.
- `intensity(sim)`: 0 with no locks; up with each lock; nothing without
  emitters or power. Locks bring the arp in, and it holds a bar after a
  launch before it falls.
- `scene(sim, stage)`: path, dark, mid (a hold), boss (stage 3's and a
  practice arena's), and chase on stage 4's way out until the ship ends.
- Kept from before: nothing plays before a run or while paused; it comes back
  after a pause; no burst after a gap; it fills out with speed; with the power
  out only a slow kick is left, and it builds again over two bars; a boss's
  lead-in ramps the tempo from the path's and drops; the second phase is
  busier; only the drone once the boss is down; another run starts it again;
  a mid-boss's bar of lead-in, and the path from the top once it is won;
  notes handed over just ahead and never late, every one with an end and
  numbers the sound can use.
- Under a cutscene: every suite's every track is its drone and pad, and not
  silence. A cutscene at a boss's gate plays over them and the lead-in
  begins as it ends (and starts over if it had begun a frame before); with
  none, the lead-in begins at the gate. A cutscene as a stage begins leads
  into the path from the top; one in the middle of a fight lets it back in
  with no second drop; a fight on the path has its bar of lead-in after one;
  a pause in a cutscene keeps it under.
- Helm's voice is low, about a second, beats, and is in no key; the radio's
  click is far under a rifle shot.
- Stage 5's wheels: on the hats' accents in all three tracks and at every
  speed, held back as the music is; steady on a 90 ms frame, no burst after a
  gap, none when paused or with no train; on through a scene, the dark and
  the rest, and slowing with the wreck, with no tune before it has stopped;
  louder nearer, on the train's side, in no other stage; under every warning,
  and nothing left on the bus.

## Still to do

- Judge every suite by ear, in `jukebox.html` and in its stage, stage 1's
  path first: it is the reference for the others. The levels were set by a
  meter, so the whole is about as loud as the old music; the balance between
  the parts is a first guess.
- Phones: `lite`, judged on a real one, a whole stage through: that the sound
  neither breaks up nor stops was only measured on a Mac.
- Helm's voice and the radio's click, judged by ear against the music, in
  `jukebox.html` (Scene, Helm, Radio) and in the stages.
- Stage 5's wheels, judged by ear: how loud they are against the tune and in
  the storm, and whether they tire. The Wheels slider in `jukebox.html`, with
  Sorrel's tracks and without.

## Original work

The feel aimed at is early-2000s rail and mech shooters, as the art is.
Every note is written for this game: no melodies, bass lines or samples are
taken from any game's music.

## Settled

- Tempos vary by stage (settled): 132 for stage 1's path, and every other
  stage a tempo of its own: the paths between 124 and 144, faster towards the
  end of the game, and each boss faster than its path. Not every path at 132: the tempo is much of
  what gives a stage its own feel.

## Open

- Whether the menus and the hangar get music of their own (the next stage's
  pad, filtered low?) or keep the drone.
- Whether each lock also sounds as a note of the arp, put on the beat, as
  well as its own sound in `audio.js`.
