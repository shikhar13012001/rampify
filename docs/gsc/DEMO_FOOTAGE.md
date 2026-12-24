# Demo footage

The three clips in `public/demo/` are stock footage from Mixkit. `scripts/build-demo-clips.sh` builds them.

| Clip | Mixkit ids | Part used | Speed-up | Result |
|---|---|---|---|---|
| `punch.mp4` | 40966, then 40969 | 2.0 to 9.3 s, then 0 to 3.1 s | 5x | 2.08 s, 960x540, 120 fps |
| `dunk.mp4` | 44455 | from 0.4 s | 2.5x | 2.74 s, 960x540, 60 fps |
| `kick.mp4` | 49634 | 0.3 to 5.7 s | 4x | 1.36 s, 960x540, 96 fps |

Originals: `https://assets.mixkit.co/videos/<id>/<id>-1080.mp4`. They are not in the repo.

## Why the clips are sped up

Mixkit delivers these shots already slowed down. Speeding them up without dropping frames gives a clip that plays at
about real speed and still has 60 to 120 filmed frames a second to spend on slow motion. "Real speed" is judged by eye,
because Mixkit does not publish the camera's frame rate.

## What was changed

Speed, scale and a cut between the two punch shots. The kick is also cropped closer with its midtones lifted. No person,
face or action was altered.

## Licence

[Mixkit Stock Video Free License](https://mixkit.co/license/) and [terms](https://mixkit.co/terms/), read 2026-12-24:
commercial use, editing and distribution are allowed without attribution. Reselling the clips or offering them as stock
is not. The licence does not clear third-party marks.

**For the owner to accept or replace:** a "JG" mark shows on the blue boxing glove, and the dunk shows a jersey and the
gym's fittings.

## The ramps

`src/content/demoClips.ts` holds one Bezier curve per clip. The slowest point sits on the moment of impact, with a slightly
faster point on each side. Two equal slow points in a row make the smoothed line dip below them: 0.2x would have played at
0.1x. `test/homepage/demo-clip.test.ts` fails if a curve plays slower than its label or shows fewer than about 24 filmed
frames a second.
