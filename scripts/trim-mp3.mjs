/**
 * Cut an MP3 without re-encoding, on frame boundaries.
 *   node scripts/trim-mp3.mjs in.mp3 out.mp3 --to=8 [--from=0]
 * Prints the input's duration. Keeps the ID3 tag.
 */
import { readFileSync, writeFileSync } from "node:fs";

const [, , input, output, ...flags] = process.argv;
const opt = Object.fromEntries(flags.map((f) => f.replace(/^--/, "").split("=")).map(([k, v]) => [k, Number(v)]));
const from = opt.from ?? 0;
const to = opt.to ?? Infinity;

const buf = readFileSync(input);
let pos = 0;
if (buf.toString("latin1", 0, 3) === "ID3") {
  const size = ((buf[6] & 0x7f) << 21) | ((buf[7] & 0x7f) << 14) | ((buf[8] & 0x7f) << 7) | (buf[9] & 0x7f);
  pos = 10 + size;
}
const tag = buf.subarray(0, pos);

const BITRATES = {
  // [version][layer] tables, kbps
  1: { 3: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], 2: [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384], 1: [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448] },
  2: { 3: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160], 2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160], 1: [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256] },
};
const RATES = { 1: [44100, 48000, 32000], 2: [22050, 24000, 16000], 2.5: [11025, 12000, 8000] };

const kept = [];
let t = 0;
while (pos + 4 <= buf.length) {
  if (buf[pos] !== 0xff || (buf[pos + 1] & 0xe0) !== 0xe0) { pos++; continue; }
  const vBits = (buf[pos + 1] >> 3) & 3;
  const layerBits = (buf[pos + 1] >> 1) & 3;
  const brIdx = buf[pos + 2] >> 4;
  const srIdx = (buf[pos + 2] >> 2) & 3;
  const pad = (buf[pos + 2] >> 1) & 1;
  if (vBits === 1 || layerBits === 0 || brIdx === 0 || brIdx === 15 || srIdx === 3) { pos++; continue; }
  const version = vBits === 3 ? 1 : vBits === 2 ? 2 : 2.5;
  const layer = 4 - layerBits;
  const bitrate = BITRATES[version === 1 ? 1 : 2][layer][brIdx] * 1000;
  const rate = RATES[version][srIdx];
  const samples = layer === 1 ? 384 : layer === 3 && version !== 1 ? 576 : 1152;
  const len = layer === 1 ? (Math.floor((12 * bitrate) / rate) + pad) * 4 : Math.floor(((samples / 8) * bitrate) / rate) + pad;
  if (len < 4) { pos++; continue; }
  if (t >= from && t < to) kept.push(buf.subarray(pos, pos + len));
  t += samples / rate;
  pos += len;
}
writeFileSync(output, Buffer.concat([tag, ...kept]));
console.log(`${input}: ${t.toFixed(1)}s → kept ${Math.max(0, Math.min(t, to) - from).toFixed(1)}s`);
