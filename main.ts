// News-image entry: Thursday 3 December 2026, in one picture (Node 22+, stdlib only).
//
// The picture is the entry.png shipped beside this file; this program only
// copies it to the output directory and proves the copy is byte-identical.
// It reads nothing else, makes no network requests, and writes nothing but
// entry.png, so running it twice produces the same bytes twice.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { createHash } from "node:crypto";
import {
  accessSync,
  constants,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
} from "node:fs";
import { join } from "node:path";

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

const ENTRY = new URL("./entry.png", import.meta.url);
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const OUT_PATH = join(OUT_DIR, "entry.png");

function sha256Hex(bytes: Buffer): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function main(): void {
  // Preflight: one line naming the input, the output directory and the
  // runtime, so a failed run on the platform still leaves a trace of
  // what it was about to do.
  console.log(
    `preflight: entry=${ENTRY.pathname} outDir=${OUT_DIR} node=${process.version}`,
  );

  // The platform runs this as uid 65534 on a read-only mount: a file can
  // exist and still be unreadable, so existence alone proves nothing.
  // Check readability explicitly before touching the bytes.
  if (!existsSync(ENTRY)) {
    throw new Error(`entry.png is missing next to main.ts (${ENTRY.pathname})`);
  }
  try {
    accessSync(ENTRY, constants.R_OK);
  } catch {
    throw new Error(`entry.png exists but is not readable (${ENTRY.pathname})`);
  }

  const source = readFileSync(ENTRY);
  if (source.length < PNG_MAGIC.length || !source.subarray(0, 8).equals(PNG_MAGIC)) {
    throw new Error("entry.png is not a PNG (bad magic bytes)");
  }

  // Gate limits from the competition rules: a whole PNG of at most 1 MiB
  // and 1024 by 1024 pixels. The gate refuses the picture, not this
  // program, but failing loudly here beats shipping an entry that can
  // never be judged. Dimensions come from the PNG's IHDR chunk.
  const MAX_BYTES = 1048576;
  const MAX_SIDE = 1024;
  if (source.length < 24 || source.toString("ascii", 12, 16) !== "IHDR") {
    throw new Error("entry.png has no IHDR chunk (not a whole PNG)");
  }
  const width = source.readUInt32BE(16);
  const height = source.readUInt32BE(20);
  const over: string[] = [];
  if (source.length > MAX_BYTES) over.push(`${source.length} bytes > ${MAX_BYTES}`);
  if (width > MAX_SIDE || height > MAX_SIDE) {
    over.push(`${width}x${height} pixels > ${MAX_SIDE}x${MAX_SIDE}`);
  }
  if (over.length > 0) {
    throw new Error(`entry.png is past the gate limits: ${over.join("; ")}`);
  }
  console.log(`picture: ${width}x${height} pixels, ${source.length} bytes (within gate)`);

  mkdirSync(OUT_DIR, { recursive: true });
  copyFileSync(ENTRY, OUT_PATH);

  // Prove the copy: the judge sees exactly these bytes, so the output
  // must match the shipped picture byte for byte.
  const written = readFileSync(OUT_PATH);
  if (written.length !== source.length) {
    throw new Error(
      `output length ${written.length} != source length ${source.length}`,
    );
  }
  if (sha256Hex(written) !== sha256Hex(source)) {
    throw new Error("output sha256 does not match entry.png after copy");
  }

  console.log(`output: ${OUT_PATH}`);
  console.log(`bytes: ${written.length}`);
  console.log(`sha256: ${sha256Hex(written)}`);
}

try {
  main();
} catch (err) {
  console.error(err instanceof Error ? err.stack : String(err));
  process.exit(1);
}
