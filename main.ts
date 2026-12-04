// main.ts — the entry program for the make.fun contest
// "news-image-20261203": sum up 3 December 2026's world news in one image.
//
// The image itself is committed next to this file as entry.png: a
// 1024-by-1024 newspaper front page dated Thursday 3 December 2026.
// Its front page leads with the tanker that struck a mine in the
// Strait of Hormuz and caught fire while the US blockade of Iran
// held, and carries Russian strikes on Kyiv and Kharkiv that killed
// fourteen people, Gadi Eisenkot closing in on a coalition to replace
// Benjamin Netanyahu, the first month ever measured more than two
// degrees above pre-industrial temperatures, and the death of Warren
// Buffett at ninety-six. A ticker along the bottom carries the rest
// of the day: the Nobel Peace Prize committee's chair removed, Nepal
// declaring four thousand flood missing dead, Pakistani troops
// landing in Saudi Arabia, Houthi debris over Riyadh, Nvidia's chief
// before the US Senate, and the strongest El Nino on record running
// into 2027.
//
// All this file does is hand that exact image to the grader. It reads
// entry.png, checks it against the contest's gate — a genuine PNG,
// no bigger than one mebibyte, exactly 1024 pixels a side, stored as
// an indexed-colour image, and complete through its IEND chunk — and
// copies it byte for byte to the output directory. No network, no
// randomness: two runs produce the same bytes.
//
// Run it locally with:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Inside the grader the output directory is /output. Node 22,
// standard library only.

import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const IMAGE_FILE = 'entry.png';
const MAX_BYTES = 1_048_576;
const SIDE = 1024;
const INDEXED_COLOUR = 3;
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const IEND_TAIL = [0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82];

function fail(message: string): never {
  console.error(`entry: ${message}`);
  process.exit(1);
}

function u32be(bytes: Buffer, at: number): number {
  return bytes.readUInt32BE(at);
}

function checkMagic(bytes: Buffer): void {
  if (bytes.length < PNG_MAGIC.length) {
    fail('entry.png is shorter than the PNG signature');
  }
  for (let i = 0; i < PNG_MAGIC.length; i++) {
    if (bytes[i] !== PNG_MAGIC[i]) {
      fail('entry.png does not start with the PNG signature');
    }
  }
}

function checkByteLimit(bytes: Buffer): void {
  if (bytes.length > MAX_BYTES) {
    fail(`entry.png is ${bytes.length} bytes, over the ${MAX_BYTES} byte cap`);
  }
}

function checkGeometry(bytes: Buffer): void {
  if (bytes.length < 26) {
    fail('entry.png is too short to hold an IHDR chunk');
  }
  const width = u32be(bytes, 16);
  const height = u32be(bytes, 20);
  if (width !== SIDE || height !== SIDE) {
    fail(`entry.png is ${width}x${height}; it must be ${SIDE}x${SIDE}`);
  }
  if (bytes[25] !== INDEXED_COLOUR) {
    fail(`entry.png colour type is ${bytes[25]}; it must be indexed colour (${INDEXED_COLOUR})`);
  }
}

function checkTrailer(bytes: Buffer): void {
  if (bytes.length < IEND_TAIL.length) {
    fail('entry.png is too short to end with IEND');
  }
  const tail = bytes.subarray(bytes.length - IEND_TAIL.length);
  for (let i = 0; i < IEND_TAIL.length; i++) {
    if (tail[i] !== IEND_TAIL[i]) {
      fail('entry.png does not end with a proper IEND chunk');
    }
  }
}

// A header alone is not a picture: walk the chunk list from the
// first chunk (offset 8) and confirm at least one IDAT chunk holds
// image data before the IEND chunk ends the file.
function checkHasImageData(bytes: Buffer): void {
  let at = 8;
  let found = false;
  while (at + 8 <= bytes.length) {
    const length = u32be(bytes, at);
    const type = bytes.subarray(at + 4, at + 8).toString('latin1');
    if (type === 'IDAT') {
      found = true;
      break;
    }
    if (type === 'IEND') {
      break;
    }
    // Each chunk is 4 bytes of length, 4 of type, `length` of data,
    // and 4 of CRC; a bogus length runs off the end of the file.
    at += 12 + length;
    if (length > bytes.length) {
      fail('entry.png has a chunk length that runs past the end of the file');
    }
  }
  if (!found) {
    fail('entry.png holds no IDAT chunk: no image data');
  }
}

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const source = join(here, IMAGE_FILE);
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const target = join(outDir, IMAGE_FILE);

  let bytes: Buffer;
  try {
    bytes = readFileSync(source);
  } catch {
    fail(`cannot read ${source}`);
  }
  const onDisk = statSync(source).size;
  if (onDisk !== bytes.length) {
    fail(`entry.png changed while reading (${onDisk} vs ${bytes.length} bytes)`);
  }

  checkMagic(bytes);
  checkByteLimit(bytes);
  checkGeometry(bytes);
  checkTrailer(bytes);
  checkHasImageData(bytes);

  mkdirSync(outDir, { recursive: true });
  copyFileSync(source, target);

  const delivered = readFileSync(target);
  if (!delivered.equals(bytes)) {
    fail(`the copy at ${target} differs from ${source}`);
  }
  console.log(`entry: delivered ${bytes.length} bytes (${SIDE}x${SIDE}) to ${target}, verified identical`);
}

main();
