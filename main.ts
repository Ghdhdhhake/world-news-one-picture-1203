// main.ts — entry program for the make.fun competition
// "news-image-20261203" (Sum up 3 December's world news in one image).
//
// The picture that does the summing up lives beside this file as
// entry.png: a 1024x1024 front page whose masthead is dated Thursday
// 3 December 2026. Its panels cover that day's biggest stories:
//
//   - A tanker hits a mine in the Strait of Hormuz and catches fire,
//     as the US blockade of Iran holds;
//   - Russian strikes kill 14 people in Kyiv and Kharkiv, and Berlin
//     summons Russia's ambassador after its embassy is damaged;
//   - Israel's prime minister-elect Gadi Eisenkot is on the cusp of
//     ousting Benjamin Netanyahu;
//   - The world crosses the 2°C warming threshold: November 2026 is
//     the first month more than 2°C above pre-industrial levels;
//   - Warren Buffett dies at 96;
//
// and a ticker along the foot of the page carries the day's shorter
// items. This program ships those exact bytes to the grader: it first
// proves the image is intact and inside the competition gate (a real
// PNG, no more than 1 MiB, exactly 1024 pixels on each side, palette
// colour, and a proper IEND trailer), then copies it
// to entry.png in the output directory.
//
// Where the copy lands: /output inside the grader's container, or the
// directory named by MAKEFUN_OUTPUT_DIR when run locally:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Node 22, standard library only, no network access. The program only
// ever copies the one committed file, so two runs write identical
// bytes.

import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const imagePath = join(here, 'entry.png');
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const outPath = join(outDir, 'entry.png');

function die(reason: string): never {
  console.error(`entry: ${reason}`);
  process.exit(1);
}

// 1. The image must be in the repository at all.
if (!existsSync(imagePath)) {
  die(`no entry image at ${imagePath}`);
}

const bytes = readFileSync(imagePath);

// 2. It must really be a PNG: the format's fixed eight-byte signature.
const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
if (bytes.length < SIGNATURE.length || !bytes.subarray(0, 8).equals(SIGNATURE)) {
  die('entry.png does not begin with the PNG signature');
}

// 3. The gate's size cap: 1 MiB exactly.
const BYTE_LIMIT = 1_048_576;
if (bytes.length > BYTE_LIMIT) {
  die(`entry.png is ${bytes.length} bytes; the cap is ${BYTE_LIMIT}`);
}

// 4. The gate's dimension cap, tightened to the exact size this
//    entry ships at. In a PNG the IHDR chunk stores the width and
//    height as big-endian 32-bit integers at offsets 16 and 20
//    from the start of the file, and the colour type byte sits at
//    offset 25: 3 means indexed colour, the palette form.
const SIDE_LIMIT = 1024;
const pxWide = bytes.readUInt32BE(16);
const pxHigh = bytes.readUInt32BE(20);
if (pxWide === 0 || pxHigh === 0) {
  die(`entry.png IHDR reports a zero side (${pxWide}x${pxHigh})`);
}
if (pxWide !== SIDE_LIMIT || pxHigh !== SIDE_LIMIT) {
  die(`entry.png is ${pxWide}x${pxHigh}; this entry must be exactly ${SIDE_LIMIT}x${SIDE_LIMIT}`);
}
if (bytes[25] !== 3) {
  die(`entry.png colour type is ${bytes[25]}; this entry must be a palette PNG (colour type 3)`);
}

// 5. A well-formed PNG ends with its IEND chunk: four zero bytes
//    for the length, the letters IEND, and the fixed CRC AE 42 60 82.
//    A file cut short or with trailing junk fails here.
const IEND = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82]);
if (bytes.length < IEND.length || !bytes.subarray(-IEND.length).equals(IEND)) {
  die('entry.png does not end with the IEND chunk');
}

// All checks passed: deliver the image byte for byte.
mkdirSync(outDir, { recursive: true });
copyFileSync(imagePath, outPath);

// Read the copy back and compare it with the source. The grader runs
// this program twice and both runs must produce the same bytes, and
// the judge scores exactly the file that lands in the output — so a
// short or corrupted copy must fail here, loudly, not at grading.
const written = readFileSync(outPath);
if (!written.equals(bytes)) {
  die(`copy at ${outPath} differs from ${imagePath} (${written.length} vs ${bytes.length} bytes)`);
}
console.log(`entry: copied ${bytes.length} bytes (${pxWide}x${pxHigh}) to ${outPath}, verified identical`);
