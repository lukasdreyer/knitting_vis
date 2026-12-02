# Geometry golden files

**Not yet approved by a human.** These files were written by the test run that created them and only freeze the current output; nobody has looked at the shapes and signed them off as the plan requires. Approve them (or change the geometry and regenerate) by looking at `npm run geometry:dump -- all`.

The six cases are defined in `tests/support/geometryGolden.ts`: the Western, Combination and "Eastern purl, knit through the front" flat stocking-stitch scenarios of `tests/support/fixtures.ts`, run through `src/core` for three and a half rows (28 stitches), each with the default parameters (0.9 mm yarn on a 4 mm needle) and with thick yarn on a thin needle (1.4 mm on 3 mm, which is `clamped`).
