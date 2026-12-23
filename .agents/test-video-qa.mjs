// Tests of video-prod/scripts/video-qa.mjs. The integration tests need ffmpeg and ffprobe in PATH and are skipped without them.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  evaluate, FORMATS, inferFormat, parseArgs, parseBlack, parseLoudness, parseProbe, parseSilence, safeZones, sheetArgs, sheetTimes,
} from './skills/video-prod/scripts/video-qa.mjs';

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'skills', 'video-prod', 'scripts', 'video-qa.mjs');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pingelo-video-qa-'));
after(() => fs.rmSync(temp, { recursive: true, force: true }));

const qa = (args, env = process.env) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: temp, env, encoding: 'utf8' });
const noFfmpeg = ['ffmpeg', 'ffprobe'].some((t) => spawnSync(t, ['-version']).error) && 'ffmpeg and ffprobe are not in PATH';

const stream = (extra) => ({ codec_type: 'video', codec_name: 'h264', pix_fmt: 'yuv420p', width: 1080, height: 1920, avg_frame_rate: '30/1', r_frame_rate: '30/1', duration: '3.000000', ...extra });
const sound = { codec_type: 'audio', codec_name: 'aac', duration: '3.020000' };

test('1. ffprobe: size, rate and durations, with rotation, cover art, Matroska tags and variable rate', () => {
  const meta = parseProbe({ streams: [stream(), sound], format: { duration: '3.02' } });
  assert.deepEqual([meta.width, meta.height, meta.aspect, meta.fps, meta.variableFps], [1080, 1920, 0.5625, 30, false]);
  assert.deepEqual([meta.videoDurationSec, meta.audioDurationSec, meta.audioCodec], [3, 3.02, 'aac']);

  const phone = parseProbe({ streams: [stream({ width: 1920, height: 1080, side_data_list: [{ rotation: -90 }] })] });
  assert.deepEqual([phone.width, phone.height, phone.audioCodec, phone.audioDurationSec], [1080, 1920, null, null]);
  assert.equal(parseProbe({ streams: [stream({ width: 1440, height: 1080, sample_aspect_ratio: '4:3' })] }).width, 1920);
  assert.equal(parseProbe({ streams: [stream({ sample_aspect_ratio: '0:1' })] }).width, 1080);
  assert.equal(parseProbe({ streams: [stream({ avg_frame_rate: '30000/1001', r_frame_rate: '30000/1001' })] }).fps, 29.97);
  assert.equal(parseProbe({ streams: [stream({ avg_frame_rate: '24/1' })] }).variableFps, true);
  assert.equal(parseProbe({ streams: [stream({ duration: undefined, tags: { DURATION: '00:01:03.500000000' } })] }).videoDurationSec, 63.5);
  assert.equal(parseProbe({ streams: [{ ...stream(), disposition: { attached_pic: 1 } }, sound] }), null, 'cover art is not a video');
});

test('2. Logs: loudness summary, silent audio, black frames and silence up to the end', () => {
  const log = `[Parsed_ebur128_1 @ 0x1] t: 0.1 TARGET:-23 LUFS M: -20.1 S:-120.7 I: -99.9 LUFS LRA: 0.0 LU
[Parsed_ebur128_1 @ 0x1] Summary:

  Integrated loudness:
    I:         -14.3 LUFS
    Threshold: -24.4 LUFS

  Loudness range:
    LRA:         2.0 LU

  True peak:
    Peak:       -1.2 dBFS
`;
  assert.deepEqual(parseLoudness(log), { integratedLufs: -14.3, truePeakDbtp: -1.2 });
  assert.deepEqual(parseLoudness('Summary:\n I: -70.0 LUFS\n Peak: -inf dBFS'), { integratedLufs: -70, truePeakDbtp: -Infinity });
  assert.deepEqual(parseLoudness(''), { integratedLufs: null, truePeakDbtp: null });
  assert.deepEqual(parseBlack('[blackdetect @ 0x1] black_start:1 black_end:1.5 black_duration:0.5'), [{ startSec: 1, endSec: 1.5 }]);
  const silence = 'silence_start: -0.01\nsilence_end: 2 | silence_duration: 2.01\nsilence_start: 7.25\n';
  assert.deepEqual(parseSilence(silence, 10), [{ startSec: 0, endSec: 2 }, { startSec: 7.25, endSec: 10 }]);
});

test('3. Safe zones: exact areas per format, inside the frame and without overlap', () => {
  assert.deepEqual(safeZones('9:16', 1080, 1920), [
    { side: 'top', x: 0, y: 0, w: 1080, h: 269 },
    { side: 'bottom', x: 0, y: 1440, w: 1080, h: 480 },
    { side: 'right', x: 918, y: 269, w: 162, h: 1171 },
  ]);
  const free = (format, w, h) => w * h - safeZones(format, w, h).reduce((sum, z) => sum + z.w * z.h, 0);
  assert.equal(free('16:9', 1920, 1080), 1920 * 0.9 * 1080 * 0.9);
  assert.equal(free('1:1', 1080, 1080), 972 * 972);
  for (const [format, { cell: [w, h] }] of Object.entries(FORMATS)) {
    for (const z of safeZones(format, w, h)) assert.ok(z.x >= 0 && z.y >= 0 && z.x + z.w <= w && z.y + z.h <= h, `${format} ${z.side}`);
  }
  assert.deepEqual([0.5625, 1.7778, 1, 0.8, 2.35].map(inferFormat), ['9:16', '16:9', '1:1', '1:1', '16:9']);
});

test('4. Contact sheet: 9 or 12 frames, first and last included, one tint per zone', () => {
  assert.deepEqual([sheetTimes(3).length, sheetTimes(3)[0], sheetTimes(3).at(-1)], [9, 0, 2.8]);
  assert.equal(sheetTimes(60).length, 12);
  assert.ok(sheetTimes(0.1).every((t) => t === 0));
  const graph = sheetArgs('in.mp4', 'out.png', '9:16', sheetTimes(60)).join(' ');
  assert.match(graph, /tile=4x3/);
  assert.equal(graph.match(/drawbox/g).length, 12 * 3);
});

test('5. Verdict: each measurement moves the result on its own', () => {
  const meta = { width: 1080, height: 1920, fps: 30, variableFps: false, audioCodec: 'aac', videoDurationSec: 10, audioDurationSec: 10 };
  const good = { meta, format: '9:16', loudness: { integratedLufs: -14.5, truePeakDbtp: -1.2 }, black: [], silence: [], targetLufs: -14 };
  const status = (change, metaChange) => evaluate({ ...good, ...change, meta: { ...meta, ...metaChange } }).status;
  assert.equal(status(), 'PASS');
  const sound2 = (integratedLufs, truePeakDbtp = -2) => ({ loudness: { integratedLufs, truePeakDbtp } });
  assert.deepEqual([-16.5, -20, null].map((l) => status(sound2(l))), ['WARN', 'FAIL', 'FAIL']);
  assert.deepEqual([-0.5, 0.4, null].map((p) => status(sound2(-14, p))), ['WARN', 'FAIL', 'FAIL']);
  assert.equal(status({ format: '16:9' }), 'FAIL');
  assert.equal(status({}, { width: 720, height: 1280 }), 'WARN');
  assert.equal(status({}, { fps: 12 }), 'WARN');
  assert.equal(status({}, { audioCodec: null }), 'FAIL');
  assert.deepEqual([10.05, 10.3, 11].map((s) => status({}, { audioDurationSec: s })), ['PASS', 'WARN', 'FAIL']);
  assert.equal(status({ silence: [{ startSec: 2, endSec: 4 }] }), 'WARN');
  const black = (startSec, endSec) => status({ black: [{ startSec, endSec }] });
  assert.deepEqual([black(9.4, 10), black(0, 0.5), black(8, 10), black(0, 10)], ['PASS', 'WARN', 'WARN', 'FAIL']);
});

test('6. Arguments: negative loudness, both spellings, and clear errors', () => {
  assert.equal(parseArgs(['--input', 'a.mp4', '--target-lufs', '-16']).targetLufs, -16);
  assert.equal(parseArgs(['--input=a=b.mp4', '--json']).input, 'a=b.mp4');
  for (const bad of [[], ['--input'], ['--input', '--format'], ['--input', 'a', '--format', '4:3'], ['--input', 'a', '--target-lufs', 'x'],
    ['--input', 'a', '--out-sheet', 'a.mp4'], ['--wat']]) {
    const res = qa(bad);
    assert.equal(res.status, 2, bad.join(' '));
    assert.match(res.stderr, /^video-qa: /);
    assert.doesNotMatch(res.stderr, /\n\s+at /);
  }
});

test('7. Without ffmpeg: exit 3 with a clear message and no stack trace', () => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => k.toUpperCase() !== 'PATH'));
  const plain = qa(['--input', 'a.mp4'], { ...env, PATH: temp });
  assert.equal(plain.status, 3, plain.stderr);
  assert.match(plain.stderr, /^video-qa: ffmpeg is not in PATH\. Install FFmpeg/);
  assert.doesNotMatch(plain.stderr, /\n\s+at /);
  const json = JSON.parse(qa(['--input', 'a.mp4', '--json'], { ...env, PATH: temp }).stdout);
  assert.equal(json.status, 'ERROR');
});

/** Synthetic clip: test pattern and a tone at a chosen volume. */
function clip(name, { size = '1080x1920', video = '', audio = 'volume=0dB', seconds = 3 } = {}) {
  const res = spawnSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=s=${size}:r=30:d=${seconds}`,
    '-f', 'lavfi', '-i', `sine=f=440:r=48000:d=${seconds}`, '-vf', `${video ? `${video},` : ''}format=yuv420p`, '-af', audio,
    '-c:v', 'libx264', '-preset', 'ultrafast', '-c:a', 'aac', path.join(temp, name)], { encoding: 'utf8' });
  assert.equal(res.status, 0, res.stderr);
}
const pngSize = (file) => {
  const data = fs.readFileSync(file);
  assert.equal(data.toString('latin1', 1, 4), 'PNG');
  return [data.readUInt32BE(16), data.readUInt32BE(20)];
};
const check = (report, name) => report.checks.find((c) => c.name === name)?.status;

test('8. Real video: a clean clip passes, and its sheet has the expected size', { skip: noFfmpeg }, () => {
  clip('clean ñ.mp4');
  const measured = JSON.parse(qa(['--input', 'clean ñ.mp4', '--json']).stdout).metrics.integratedLufs;
  clip('mastered.mp4', { audio: `volume=${(-14 - measured).toFixed(1)}dB` });
  const res = qa(['--input', 'mastered.mp4', '--format', '9:16', '--out-sheet', 'out/contact-sheet.png', '--target-lufs', '-14', '--json']);
  const report = JSON.parse(res.stdout);
  assert.deepEqual([res.status, report.status], [0, 'PASS'], res.stdout);
  assert.deepEqual([report.metrics.width, report.metrics.height, report.metrics.fps], [1080, 1920, 30]);
  assert.ok(Math.abs(report.metrics.videoDurationSec - 3) < 0.05);
  assert.deepEqual(pngSize(path.join(temp, 'out', 'contact-sheet.png')), [3 * 270 + 4 * 6, 3 * 480 + 4 * 6]);
  assert.match(qa(['--input', 'mastered.mp4']).stdout, /^PASS mastered\.mp4 \(9:16\)/);
});

test('9. Real video: wrong format, low volume, black frames and silence are found', { skip: noFfmpeg }, () => {
  clip('bad.mp4', { size: '1280x720', seconds: 5, video: "drawbox=t=fill:color=black:enable='between(t,1,2)'", audio: "volume=-40dB,volume=0:enable='between(t,2,4)'" });
  const res = qa(['--input', 'bad.mp4', '--format', '9:16', '--json']);
  const report = JSON.parse(res.stdout);
  assert.deepEqual([res.status, report.status], [1, 'FAIL']);
  assert.deepEqual(['resolution', 'loudness', 'blackFrames', 'silence', 'contactSheet'].map((n) => check(report, n)), ['FAIL', 'FAIL', 'WARN', 'WARN', 'PASS']);
  assert.ok(Math.abs(report.metrics.black[0].startSec - 1) < 0.1);
  fs.writeFileSync(path.join(temp, 'fake.mp4'), 'not a video');
  assert.equal(qa(['--input', 'fake.mp4']).status, 2);
  assert.equal(qa(['--input', 'missing.mp4']).status, 2);
});
