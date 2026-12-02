# Knitting model

This is the single source of truth for knitting terms and rules in this repository. Code, tests and UI text follow it. If code and this document disagree, one of them is a bug; fix it in the same change.

## Scope of version 1

- Right-handed knitting: stitches travel from the left needle to the right needle.
- Knit and purl only. No increases, decreases, slipped stitches, yarn-overs or cables.
- Cast-on is abstracted: a foundation row of loops with a configurable mount. Bind-off is not modelled.
- Flat knitting (work is turned after each row) and knitting in the round (never turned).

### Working direction and the foundation row

- Columns of the fabric are counted on the RS from left to right. A right-handed knitter works an RS row (and every round) from the fabric's right edge to its left, so the first stitch of an RS row is in the highest column. A WS row runs the other way across the fabric.
- A new loop is in the same column as the loop it was pulled through.
- Flat: the working yarn leaves the foundation row at the loop that is worked first. The yarn therefore runs through the foundation row in the opposite direction to row 1, like through any two consecutive rows.
- Round: the foundation row is joined into a ring. The yarn runs through it in the same direction as through every round, and each round starts in the same column.
- In the round the RS always faces the knitter.

## Coordinate system and units

- Units are millimetres.
- `+x`: along the needles, to the knitter's right. `+y`: up (direction in which the fabric grows). `+z`: towards the knitter (front).
- "Front" and "back" always mean relative to the knitter, not relative to the right side of the fabric.

## Terms

| Term                  | Meaning                                                                                                                                                                                                                                                                                                                                                  |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loop / stitch         | One loop of yarn. _Live_ while it sits on a needle, _worked_ once a new loop has been pulled through it.                                                                                                                                                                                                                                                 |
| Legs                  | The two strands of a live loop that go down from the needle into the fabric.                                                                                                                                                                                                                                                                             |
| Leading leg           | The leg of a loop on the left needle that is nearer the needle tip (the knitter's right leg). The geometry extends this to every loop: the leading leg is the leg on the knitter's right, on either needle and in the fabric, so "leading leg in front" means Western everywhere. The label therefore moves to the other strand when the work is turned. |
| Mount                 | Where the leading leg sits. **Western:** leading leg in front of the needle. **Eastern:** leading leg behind the needle.                                                                                                                                                                                                                                 |
| Wrap direction        | The direction the working yarn is taken around the right needle when a new loop is formed. Convention: named as seen when looking at the tip of the right needle with the tip pointing at the viewer. `ccw` = counter-clockwise, `cw` = clockwise.                                                                                                       |
| Entry                 | Which leg the right needle goes through: `front` (through the front loop) or `back` (through the back loop).                                                                                                                                                                                                                                             |
| Twisted               | A worked loop whose legs cross at the base.                                                                                                                                                                                                                                                                                                              |
| Working yarn position | `front` or `back` of the work. Knit needs it in back, purl in front.                                                                                                                                                                                                                                                                                     |
| RS / WS               | Right side / wrong side of the fabric. In flat knitting the side facing the knitter alternates each row.                                                                                                                                                                                                                                                 |
| Face                  | Whether a worked loop shows as a knit "V" or as a purl bump on the RS.                                                                                                                                                                                                                                                                                   |

### Formal definition of mount

A live loop is a piece of a helix around the needle axis. **Mount is the handedness of that helix.** This definition does not depend on which hand holds the needle or on camera angle, and it does not change when the work is turned. The mapping from handedness sign to `western`/`eastern` is fixed once in `src/geometry` and guarded by tests.

Consequence used throughout: **turning the work does not change the mount of any loop.**

### Wrap direction seen from the other needle

The `ccw`/`cw` convention is defined at the right needle's tip, where the loop is made. After the work is turned (flat knitting) the same loop sits on the left needle and its wrap still looks the same from that needle's tip. At the start of a new round the loop moves to the left needle without a turn, and from that tip a `ccw` wrap looks clockwise. Views that draw a wrap arrow therefore show it only while it matches the convention.

## Rules

These three rules are the whole core of the model.

1. **Wrap decides the mount of the new loop.**
   `ccw` → new loop is Western-mounted. `cw` → new loop is Eastern-mounted. This holds for knit and for purl.

2. **Entry versus mount decides twist of the old loop.**
   Working through the leading leg leaves the old loop open. Working through the trailing leg twists it.

   | Mount of old loop | Entry | Old loop becomes |
   | ----------------- | ----- | ---------------- |
   | Western           | front | open             |
   | Western           | back  | twisted          |
   | Eastern           | back  | open             |
   | Eastern           | front | twisted          |

3. **Stitch kind and facing side decide the face.**
   Knit while the RS faces the knitter, or purl while the WS faces → knit face on RS. Otherwise → purl face on RS.

Rule 1 looks one row ahead (it sets up what the next row finds on the needle). Rule 2 looks one row back. This offset is the thing the tool is meant to make visible: a purl technique chosen now only shows its effect when that loop is worked a row later.

## Knitting styles

A style says, for knit and for purl, which entry and which wrap the knitter uses. `leading` means "whichever leg is leading", that is, the knitter reads the mount and adapts.

| Style               | Knit entry | Knit wrap | Purl entry | Purl wrap | Result in flat stocking stitch                                                                      |
| ------------------- | ---------- | --------- | ---------- | --------- | --------------------------------------------------------------------------------------------------- |
| Western             | front      | ccw       | front      | ccw       | All loops Western-mounted, open.                                                                    |
| Eastern (uncrossed) | back       | cw        | back       | cw        | All loops Eastern-mounted, open.                                                                    |
| Combination         | leading    | ccw       | leading    | cw        | Loops made by purl rows are Eastern-mounted, loops made by knit rows are Western-mounted; all open. |
| Western crossed     | back       | ccw       | back       | ccw       | Every loop twisted on purpose.                                                                      |
| Eastern crossed     | front      | cw        | front      | cw        | Every loop twisted on purpose.                                                                      |
| Custom              | user       | user      | user       | user      | Whatever follows from the rules.                                                                    |

Purl techniques (standard Continental purl, Norwegian purl, Russian/"lazy" purl, English throw, Portuguese) differ in hand motion. For this model each one reduces to a wrap direction and an entry, so they are presets of the purl half of a style, with the hand motion as descriptive text only.

### Teaching scenarios that fall out of the rules

These are the scenarios the lessons in [../plans/08-lessons.md](../plans/08-lessons.md) are built on, and they double as acceptance tests for the core.

All scenarios assume a Western-mounted cast-on. "Twists" always refers to rule 2: a loop twists at the moment it is _worked_, so a twisted row is one row below the row whose technique caused it.

- Western, flat stocking stitch: nothing twists.
- Combination, flat stocking stitch: nothing twists, mounts alternate by row.
- Purl with `cw` wrap but knit the next row through the `front` (a Western knitter who picked up an Eastern purl; purl entry `front`): every loop _made by a purl row_ twists when the following knit row works it; loops made by knit rows stay open. Fabric shows alternating twisted rows. The foundation row is also worked by a knit row but stays open, because it is Western-mounted.
- Combination in the round, stocking stitch: only knit stitches occur, so nothing twists.
- Combination in the round with a fixed `front` purl entry (knit `leading`/`ccw`, purl `front`/`cw`), 1×1 ribbing: the loops in the purl columns twist, because each purl works a loop that the purl below it made with a `cw` wrap. The exception is the first purl round, which works the Western cast-on.
- The same style in the round in garter stitch: **nothing twists.** Every purl round works loops made by a knit round, which are Western-mounted, and `front` is their leading leg. (An earlier version of this document claimed that the purl loops twist in garter as well; running the three rules shows they do not. In general a fixed `front` purl only twists where a purl is worked on top of a loop that a purl made: purl columns of ribbing, or reverse stocking stitch in the round.)

The built-in patterns are defined by the fabric they produce, so that flat and round knitting give the same faces on the RS: stocking stitch is knit on RS rows and purl on WS rows when flat, knit every round in the round; garter is knit every row when flat, alternating knit and purl rounds in the round.

The style table above likewise assumes that the cast-on has the mount the style itself produces (for Combination either mount works, since it reads the mount). With the other cast-on mount the foundation row alone deviates: Western style on an Eastern cast-on twists the foundation row and nothing else.

## Physical parameters

| Parameter       | Symbol | Unit                  | UI range | Default |
| --------------- | ------ | --------------------- | -------- | ------- |
| Yarn diameter   | `d_y`  | mm                    | 0.5 – 8  | 0.9     |
| Needle diameter | `d_n`  | mm                    | 2 – 12   | 4       |
| Tension         | `t`    | 0 (loose) – 1 (tight) | 0 – 1    | 0.5     |

**Yarn diameter is the effective diameter**: that of the yarn as it lies compressed in the fabric, which is the diameter of the tube that is drawn. It is much smaller than what the yarn measures lying relaxed on a table (a DK yarn looks 2 mm thick but packs like a 0.9 mm tube). Hand-knitting yarns lie between about 0.5 mm (lace) and 2 mm (super bulky); the range goes up to 8 mm so that the jammed states can be shown, but with yarn thicker than about half the needle diameter the fabric is always jammed.

Presets (`YARN_WEIGHTS` in `src/geometry`), chosen so that the model gives the gauge printed on ball bands at tension 0.5. Gauge is in stitches × rows per 10 cm of stocking stitch:

| Yarn weight | Effective `d_y` | Usual needle | Ball-band gauge | Model: stitch width × row height | Model gauge |
| ----------- | --------------- | ------------ | --------------- | -------------------------------- | ----------- |
| Fingering   | 0.65 mm         | 3 mm         | 28 × 36         | 3.38 × 2.71 mm                   | 29.6 × 36.8 |
| DK          | 0.9 mm          | 4 mm         | 22 × 30         | 4.57 × 3.67 mm                   | 21.9 × 27.2 |
| Worsted     | 1.1 mm          | 5 mm         | 18 × 24         | 5.66 × 4.55 mm                   | 17.7 × 22.0 |
| Bulky       | 1.3 mm          | 6.5 mm       | 14 × 20         | 7.10 × 5.71 mm                   | 14.1 × 17.5 |

DK on a 4 mm needle is the default. Widths are within 6 % of the ball band, row heights within 15 % (the model's rows are a little too tall; see below). `src/geometry/metrics.test.ts` holds this table as a test.

**Tension is defined as slack in stitch length**, nothing else. Stitch length is

```
ℓ = ℓ_min(d_n, d_y) · (1 + s),   s = s_max · (1 − t),   s_max = 0.2

ℓ_min = K_w / (K_w − 0.985) · (π·(d_n + d_y) + 5.8·d_y)
```

`π·(d_n + d_y)` is the centre-line of one turn round the needle. `5.8·d_y` is what a rigid tube needs in addition to get from the row below up to the needle: through the parent loop and past its head. The factor in front accounts for the yarn that links a loop to its neighbour, which is 0.985 stitch widths long, and the stitch width is itself `ℓ / K_w`. At `t = 1` the needle rests on the row below and the loops hug it; at `t = 0` the loops are 20 % longer and hang below the needle.

Stitch width and row height follow from the stitch length (Munden) and never go below the jamming limits (Peirce):

```
stitch width = max(ℓ / K_w, 4.5·d_y),   K_w = 5.95
row height   = max(ℓ / K_c, 3.7·d_y),   K_c = 7.4
```

When a limit applies, or when even the lowest needle position leaves the loops longer than `ℓ`, the scene carries the warning `clamped`.

How this differs from real knitting, and why:

- **The stitch is about 1.5 times too long for its gauge.** Munden measured `K_w ≈ 3.8` and `K_c ≈ 5.0` on relaxed fabric, and real loops are about `π·(d_n + d_y)` long, with little added. Here the yarn is a rigid tube that cannot be squeezed or bent sharply, and live loops sit one stitch width apart on the needle, so a loop cannot be shorter than one turn round the needle plus the way up from the row below plus the link to its neighbour. With `d_y` as the effective diameter and the larger `K` values, the fabric still has the real gauge: stitch width and row height are right, and the loops are rounder and more open than real ones, which flatten against each other.
- **Rows are 10–15 % too tall**, because a lower row height would make the rigid tubes overlap where the loops interlock.
- The constants are tuned by eye and by the gauge table and frozen by golden tests. There is no force simulation in version 1.

Combinations that cannot exist (for example a yarn so thick that neighbouring loops would overlap at the chosen tension) are not errors. The geometry reports a warning and clamps to the nearest feasible layout. With the default yarn that happens on needles of 3 mm and below at medium tension, which is how the app shows "needle too small for this yarn".

## Decisions accepted by the user

These were the open questions of this document. The user, who is the knitting expert, reviewed them on 2026-12-02 and accepted all of them as they stand. Each is still isolated behind one function and one test table, should it need to change.

1. **Twist chirality: accepted by the user on 2026-12-02, default kept.** Which leg crosses in front for "Western mount, back entry" versus "Eastern mount, front entry". The model stores twist as `'left' | 'right'` leg-over. Western mount entered through the back → `'left'`; Eastern mount entered through the front → `'right'` (`TWIST_CHIRALITY` in `src/core/rules.ts`). The model assumes the chirality depends only on mount and entry, not on knit versus purl or on the facing side; that assumption is accepted with it.
2. **Wrap convention wording: accepted by the user on 2026-12-02.** The `ccw`/`cw` viewing convention above (seen looking at the tip of the right needle, tip pointing at the viewer) is how the UI text explains it. Only UI text depends on this; internally wrap is defined by the mount it produces (rule 1).
3. **Purl technique presets: accepted by the user on 2026-12-02 as they stand.** No named purl techniques are listed; the purl half of a style is chosen as an entry and a wrap direction (built-in styles or "Custom").
4. **Garter stitch in the round: correction accepted by the user on 2026-12-02.** With a fixed `front` purl entry nothing twists in garter stitch in the round (see "Teaching scenarios" above), contrary to an earlier version of this document.

## Open questions

None at present. The lesson texts of plan 08 state only what this document states; they are listed for the user's review in the "As built" section of [../plans/08-lessons.md](../plans/08-lessons.md).
