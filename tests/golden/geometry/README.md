# Geometry golden files

**Not yet approved by a human.** These files were written by the test run that created them and only freeze the current output; nobody has looked at the shapes and signed them off as the plan requires. Approve them (or change the geometry and regenerate) by looking at `npm run geometry:dump -- all`.

The six cases are defined in `tests/support/geometryGolden.ts`. They are built by hand to match what the Western, Combination and "Eastern purl, knit through the front" styles produce, because `src/core` did not exist when plan 03 was implemented; replace them with states run through `src/core` once the fixtures exist.
