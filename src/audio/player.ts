import { clipUrl, type ClipId } from './clips';

const CLIP_GAP_MS = 150;

export type PlayResult = 'ended' | 'interrupted';

export interface AudioPlayer {
  unlock(): void;
  preload(ids: readonly ClipId[]): Promise<void>;
  play(ids: readonly ClipId[]): Promise<PlayResult>;
  stop(): void;
}

interface Sequence {
  interrupted: boolean;
  source: AudioBufferSourceNode | null;
  timer: ReturnType<typeof setTimeout> | null;
  wake: (() => void) | null;
  finish: (result: PlayResult) => void;
}

interface AudioSessionNavigator {
  audioSession?: { type: string };
}

function preferPlaybackSession(): void {
  const session = (navigator as Navigator & AudioSessionNavigator).audioSession;
  if (session) session.type = 'playback';
}

async function fetchClipBytes(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Clip request failed with status ${response.status}`);
  return response.arrayBuffer();
}

/**
 * Creates a Web Audio player that plays clip sequences one at a time.
 * Clips that cannot be fetched or decoded are skipped in silence.
 */
export function createAudioPlayer(options: {
  base: string;
  createContext?: () => AudioContext;
  fetchClip?: (url: string) => Promise<ArrayBuffer>;
}): AudioPlayer {
  const { base, createContext = () => new AudioContext(), fetchClip = fetchClipBytes } = options;
  const buffers = new Map<ClipId, Promise<AudioBuffer | null>>();
  let context: AudioContext | null = null;
  let current: Sequence | null = null;

  function ensureContext(): AudioContext {
    context ??= createContext();
    return context;
  }

  function loadClip(id: ClipId): Promise<AudioBuffer | null> {
    const cached = buffers.get(id);
    if (cached) return cached;
    const audioContext = ensureContext();
    const loading = fetchClip(clipUrl(id, base))
      .then((bytes) => audioContext.decodeAudioData(bytes))
      .catch(() => {
        buffers.delete(id);
        return null;
      });
    buffers.set(id, loading);
    return loading;
  }

  function wait(sequence: Sequence): Promise<void> {
    return new Promise((resolve) => {
      sequence.wake = resolve;
      sequence.timer = setTimeout(resolve, CLIP_GAP_MS);
    });
  }

  function playBuffer(sequence: Sequence, buffer: AudioBuffer): Promise<boolean> {
    return new Promise((resolve) => {
      try {
        const audioContext = ensureContext();
        const source = audioContext.createBufferSource();
        source.buffer = buffer;
        source.connect(audioContext.destination);
        const finish = () => resolve(true);
        source.onended = finish;
        sequence.source = source;
        sequence.wake = finish;
        source.start();
      } catch {
        sequence.source = null;
        resolve(false);
      }
    });
  }

  async function runSequence(sequence: Sequence, ids: readonly ClipId[]): Promise<void> {
    const loading = ids.map(loadClip);
    let hasPlayed = false;
    for (const pending of loading) {
      const buffer = await pending;
      if (sequence.interrupted) return;
      if (!buffer) continue;
      if (hasPlayed) {
        await wait(sequence);
        if (sequence.interrupted) return;
      }
      const started = await playBuffer(sequence, buffer);
      if (sequence.interrupted) return;
      hasPlayed ||= started;
    }
    if (current === sequence) current = null;
    sequence.finish('ended');
  }

  function stop(): void {
    const sequence = current;
    if (!sequence) return;
    current = null;
    sequence.interrupted = true;
    if (sequence.timer) clearTimeout(sequence.timer);
    if (sequence.source) {
      sequence.source.onended = null;
      try {
        sequence.source.stop();
      } catch {
        sequence.source = null;
      }
    }
    sequence.wake?.();
    sequence.finish('interrupted');
  }

  return {
    unlock() {
      preferPlaybackSession();
      void ensureContext().resume().catch(() => undefined);
    },
    async preload(ids) {
      ensureContext();
      await Promise.all(ids.map(loadClip));
    },
    play(ids) {
      stop();
      return new Promise<PlayResult>((resolve) => {
        const sequence: Sequence = { interrupted: false, source: null, timer: null, wake: null, finish: resolve };
        current = sequence;
        runSequence(sequence, ids).catch(() => {
          if (current === sequence) current = null;
          sequence.finish('ended');
        });
      });
    },
    stop,
  };
}
