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
- The image light is caught live from the place about the mech
  (`src/art/probe.js`), not from a picture in a file: there is no `.hdr` to load.
