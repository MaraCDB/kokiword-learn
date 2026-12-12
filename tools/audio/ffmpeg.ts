import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import ffmpegPath from 'ffmpeg-static';

function runFfmpeg(args: string[], input?: Buffer): Promise<Buffer> {
  if (!ffmpegPath) throw new Error('ffmpeg-static has no binary for this platform');
  const binaryPath = ffmpegPath;
  return new Promise((resolve, reject) => {
    const child = spawn(binaryPath, ['-v', 'error', ...args]);
    const output: Buffer[] = [];
    const errors: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => output.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => errors.push(chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve(Buffer.concat(output));
      else reject(new Error(`ffmpeg exited with code ${code}: ${Buffer.concat(errors).toString().trim()}`));
    });
    child.stdin.on('error', () => undefined);
    child.stdin.end(input);
  });
}

/** Decodes any audio file ffmpeg understands to mono float samples at the given sample rate. */
export async function decodeToMono(inputPath: string, sampleRate: number): Promise<Float32Array> {
  const raw = await runFfmpeg(['-i', inputPath, '-f', 'f32le', '-ac', '1', '-ar', String(sampleRate), '-']);
  return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
}

/** Encodes mono float samples to an MP3 file, creating the folder if needed, optionally through an ffmpeg audio filter. */
export async function encodeMp3(
  samples: Float32Array,
  sampleRate: number,
  outputPath: string,
  bitrateKbps: number,
  audioFilter?: string,
): Promise<void> {
  await mkdir(dirname(outputPath), { recursive: true });
  const input = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
  await runFfmpeg(
    ['-f', 'f32le', '-ar', String(sampleRate), '-ac', '1', '-i', 'pipe:0', ...(audioFilter ? ['-af', audioFilter] : []), '-codec:a', 'libmp3lame', '-b:a', `${bitrateKbps}k`, '-y', outputPath],
    input,
  );
}
