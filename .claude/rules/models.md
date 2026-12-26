---
paths:
  - "assets/models/**"
  - "tools/*_model.mjs"
  - "tools/{model_kit,forma}.mjs"
  - "src/art/{mech_model,rival_model,rival_joints,hard,models,materials,surface,mech,rival,walker,loco,crab,lancer,foes,wear}.js"
  - "src/gallery.js"
  - "tools/check/models.mjs"
---

# Models

- The player's mech and the rival's frame are built in the page from lists of
  corners: `src/art/mech_model.js` and `src/art/rival_model.js`, with the kit in
  `src/art/hard.js` (none of the three imports three.js, so the check can build
  them). Change a number and load `gallery.html` again; there is no export. The
  mech's guns and blade, the upgrades' parts and the rival's weapons are there
  too. `models.js` turns them into geometry and lightens their chamfers.
- What breaks off the mech as its hull goes is `PLATES` in `src/art/mech.js`:
  drawing only. The energy wings' light leaves from `WING_SLOTS` there.
- The enemies and the bosses are modelled in Forma: sources in
  `assets/models/src/*.forma`, exports in `assets/models/*.glb`. Change the
  source and re-export; do not edit a GLB by hand.
- Forma is Z-up with the front at +y. The GLB comes out Y-up facing -Z.
- Material names matter: `glow*` is a lamp, `frame*` the dark inner structure,
  anything else armour. Colours come from `PAINT` in `src/art/materials.js`.
- Both frames are separate parts; the joint positions are in `src/art/mech.js`
  and `src/art/rival_joints.js` and must be kept in step with the models.
- `tools/mech_model.mjs`, `tools/rival_model.mjs`, their `.forma` files and
  `mech_*.glb` and `rival_*.glb` are the frames as they were in Forma, and are
  not used by the game.
- The walker's `.forma` is written by a script, `tools/walker_model.mjs`: change
  the shapes there and run it with `--export` (needs Forma's `forma-3d-mcp` on
  PATH or in `FORMA_MCP`). It exports each shape on its own and merges them per
  part, because Forma's joins fail on overlapping shells; do not add joins
  back. It is made at a
  sixth of its size. Its hull has the shape in `WALKER_HULL` and `WALKER_CUTS`
  in `src/config.js`: after changing those, export again. The turret under its
  chin is a part of its own, made about the point it turns on (`WALKER_CHIN`).
- The engine's is too, by `tools/loco_model.mjs` (`--export` as above), at an
  eighth of its size. Its hull has the shape in `LOCO_HULL` and `LOCO_CUTS`,
  and its gun is made about the point it turns on (`LOCO_TURRET`): after
  changing those, export again. The wheels' size and the hood's hinges are in
  `src/art/loco.js` as well; keep the two in step.
- The crab's is too, by `tools/crab_model.mjs` (`--export` as above), at a
  sixth of its size. Its shell is cut to `CRAB_HULL` and `CRAB_CUTS` in
  `src/config.js`: after changing those, export again. The lengths of its legs
  and arms, its hips and its jaw's hinge are in `src/art/crab.js` as well;
  keep the two in step.
- The lancer's is too, by `tools/lancer_model.mjs` (`--export` as above). Its
  waist and grip are in `src/art/lancer.js` as well; keep the two in step.
- The flyers, gunships, turrets and mines are too, all by
  `tools/foes_model.mjs` (`--export` as above): one part for each look, and
  `post`, the foot a turret stands on, which is one unit tall. Their sizes are
  `LOOKS` in `src/art/foes.js`.
- Panel seams and wear are drawn in code (`src/art/surface.js`), not stored in
  the models: `kind: 'fine'` for the two frames, whose plates are modelled, and
  `'plates'` for everything else.
- The wear on the bosses is `src/art/wear.js`: `wearModel()` once on a model,
  with where its joints and vents are, and `weather()` on its material. A part
  that is hurt by itself needs a material of its own, or all of them burn
  together. Wear a model after `mirrored()`, not before, if its joints are off
  its middle. In a small picture (the low tier) the shader leaves out the
  second noise and the glowing cracks; the burnt paint and bare metal, which
  say how a part is doing, are on every tier. A hit's flash must be faint or
  fall away within the hit: steady fire lands ten a second, and hides it all.
- A boss is photographed close up, hurt and with a part gone in
  `tools/pictures.mjs` (`near()`): the mech stops firing for the last of it, so
  that no flash is in the picture.
