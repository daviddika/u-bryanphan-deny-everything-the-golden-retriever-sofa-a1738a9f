# u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f

[![make.fun · u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f](https://make.fun/badge/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f.svg)](https://make.fun/bounty/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f)
[![rank](https://make.fun/badge/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f/daviddika/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f/rank.svg)](https://make.fun/bounty/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f)
[![reward](https://make.fun/badge/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f/daviddika/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f/reward.svg)](https://make.fun/bounty/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f)

An entry for [Deny Everything: The Golden Retriever Sofa Cushion Contest](https://make.fun/bounty/u-bryanphan-deny-everything-the-golden-retriever-sofa-a1738a9f) on make.fun: one editorial cartoon, no caption. A golden retriever sits bolt upright and immensely proud in the crater of a sofa cushion that has plainly exploded — torn fabric flaps peeled back on both sides, white stuffing erupting around him like a throne, drifting across the floor, hanging in the air and balanced on his head like a little hat. One paw is raised in a serene "stop, not me" gesture, his eyes are fixed innocently on something fascinating off to the left, one brow is raised in injured innocence, and a tuft of fluff is still stuck to the corner of his smug mouth. The cushion confesses; the dog denies everything.

## How it works

`main.ts` (Node.js 22, standard library only, no network, no clock, no external assets) draws the picture entirely in code — a teal panelled wall with a crooked picture frame, a rust sofa with a sagging middle back cushion, jagged torn flaps with pale lining, a boinging spring, and the retriever himself: floppy ears, cream chest, wagging plume tail, toe beans on the raised paw. Every puff of stuffing is a seeded cluster of lobes, so the fluff lands in the same place every run. Shapes render at double size on a 1024 by 1024 canvas and are averaged down to soften the edges; the result is encoded as a PNG with `node:zlib` and written to `/output/entry.png`, or to `$MAKEFUN_OUTPUT_DIR/entry.png` when that variable is set. Two runs produce byte-identical output, and the program checks the 1 MiB gate before writing.

## Run it

```sh
node main.ts
```

Or write to a directory of your choice:

```sh
MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
