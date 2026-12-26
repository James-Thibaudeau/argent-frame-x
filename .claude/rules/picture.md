---
paths:
  - "src/art/**"
  - "src/render.js"
  - "src/gallery.js"
---

# How the picture is made

- The heat haze (stage 5) is in `src/art/post.js`, and tells what is near by
  the picture's depth: anything drawn over everything uses `ON_TOP` in
  `src/render.js`, not `depthTest: false`, and the check says so.
- The picture is made in `src/art/post.js`, whose comment at the top lists its
  passes in order; the renderer itself does no anti-aliasing, tone mapping or
  shadows of its own. What a thing in the scene says of itself to the passes:
  - Any material that is opaque goes in the solid pass by itself, with its
    depth, normal, roughness and motion (`src/art/gbuffer.js`): light,
    shadow, reflection and blur come from that, so a shader of a place's own
    needs none of its own. A shader that moves what it draws from frame to
    frame (leaves in the wind, waves) says how far in the world in `gSway`, or
    it is smeared. What is transparent is drawn after, as light; so is
    an opaque material with `userData.late` (shots: they are never smeared).
  - `userData.sharp` on an object keeps it and all in it out of the motion
    blur (the player's mech). `userData.slide`, a vector, is how far a mesh's
    picture moved since the last frame where the mesh did not (the desert's
    ground, the sea): without it the anti-aliasing smears it.
    `userData.afresh` on an `InstancedMesh` says it is filled again each frame,
    so that when one is gone the rest change slots (the pools of enemies).
  - `material.userData.finish` is the wear a standard material is given
    (`FINISH` in `src/art/surface.js`; false for none), and `flat` keeps it from
    casting a shadow.
  - Stars in a sky are `STARS_GL` in `src/art/stars.js`, for every place (the
    check says so).
  - Noise in a shader that is to look smooth changes each frame (`gTick`);
    dots fixed to the screen's pixels stay dots.
- How much of each effect a place has is `MOODS` in `src/art/mood.js`, one for
  every `look` (the check holds them to it): `rim` there is how strongly the
  mech's edges are lit from behind. What streams past with speed in a place is
  `DRIFTS` in `src/art/drift.js`: a section's `look`, or failing that its
  stage's, and the check holds every place to one. What a device can afford is
  `TIERS` in `src/art/quality.js`: the options menu chooses one, or leaves it to
  the device, and `?gfx=low|medium|high|ultra` fixes one until something is
  chosen.
  It changes while the game runs (`post.choose()`): anything made to a tier's
  measure is made in `build()` in `post.js`, and the check says so. To see one
  of the buffers, `argent.view.post.show = 'swift'` (or `far`, `surface`,
  `corners`, `mirror`, `air`, `lit`, `light`, `settled`, `near`, `env`).
- The mech's thrusters leave ribbons (`src/art/trail.js`), from the `nozzles`
  that `src/art/mech.js` gives a `trail`. The air wavers behind them (`waver`
  in `TIERS`), but only what is solid is seen to: what is itself light is read
  apart (`loose()` in `post.js`), so shots, marks and ribbons keep their shape.
  In the light pass, what must show by day as well covers a little of what is
  behind it (premultiplied blending), as the ribbons and what drifts do: light
  added alone is lost on sand and sky.
- What covers without being solid (smoke, a burnt mark) has `userData.under =
  true` on its material: it is drawn on the lit picture before any light is
  (`LAYER.UNDER`), so shots, marks and the reticle show through it. So does the
  transparent light of a place's own, even from behind it. That pass is drawn
  only while there is smoke or a mark (`UNDER.any` in `src/art/smoke.js`), so
  nothing else can count on it. What a place has that is see-through, covers,
  and always stands behind any smoke (cloud, blown snow, the dish's shield) has
  `userData.behind = true`: while that pass is drawn it goes there, before the
  smoke, and it is with the light the rest of the time. Without it, it is drawn
  over the smoke and cuts it off.
- A blast is one call, `fx.explosion()` in `src/art/fx.js`: its flash, ring,
  sparks, smoke, light and mark, all by its size. By part:
  - Smoke (`src/art/smoke.js`) is cards turned to the camera, each standing at
    the front of the ball it is a picture of, so that a wall or a floor ends it
    softly and never in a straight line: a shader does the meeting (`tFar`), not
    the depth test. A ring of light does the same. What the place gives it (key
    light, sky, haze, shadow, where it thins out before the camera) is `PLACE`.
    A place whose light would make it the colour of what is behind it has `ash`
    (how grey that light is made on smoke) and `smoke` (a tint) in its mood.
  - Pieces (`src/art/debris.js`) are cut from a thing's own geometry when the
    stage loads (`stock()`), and are solid like anything else.
  - Lamps (`src/art/lamps.js`) are not three.js lights: `shine()` for a moment
    of light where something is, each frame, `flare()` for one that dies away by
    itself. `post.js` lays them on the solid pass, so no material knows of them.
- Nothing may be drawn for the first time in play: the picture stops while the
  driver makes its shader. `warm()` in `src/render.js` draws all that is in the
  scene once behind the launch card, hidden or not, and again when the tier
  changes. So make everything a stage will need when its place is built, and
  leave the number of lit three.js lights alone in play: a change of it makes
  every shader again.
- What is out of focus, and the light on whoever speaks, are for a scene and
  the hangar only, never play (the check says so). `src/art/lens.js` says where
  they are, from `focusOf()` and `speakerOf()` in `src/scene.js`; `post.js` lays
  them, and with neither handed to it draws none of their passes. The speaker's
  light is not a lamp: a lamp takes a surface's colour for part grey, and washed
  out red and dark paint this close.
- The hangar is a place of no stage: `src/art/bay.js`, shown by `render()` in
  place of everything but the mech and its sparks. It sets the scene's lights,
  fog and sky for that one picture (`light()`) and puts them back (`back()`), so
  no stage's place knows of it. Where the gantry's blocks and the camera are is
  `src/bay.js`, and the check (`bay`) flies the whole swing: nothing may come
  between the camera and the mech, or stand forward of the mech's back.
- The image light is caught live from the place about the mech
  (`src/art/probe.js`), not from a picture in a file: there is no `.hdr` to load.
