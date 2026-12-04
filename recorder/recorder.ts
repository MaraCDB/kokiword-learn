import { LANGUAGES, LANGUAGE_CODES, type LanguageCode } from '../src/content/languages';
import { buildScript, pickGoogleVoice, type VoiceSet } from './voices';

const SPEECH_RATE = 0.9;
const PAUSE_BETWEEN_PHRASES_MS = 1200;
const VOICE_LOAD_TIMEOUT_MS = 3000;
const FALLBACK_MESSAGE =
  'Nessuna traccia audio condivisa. Ripiego: registra con Audacity in loopback WASAPI mentre la pagina parla.';

interface DisplayMediaOptionsWithSystemAudio extends DisplayMediaStreamOptions {
  systemAudio?: 'include' | 'exclude';
}

const statusElement = document.querySelector<HTMLElement>('#status')!;
const buttons: HTMLButtonElement[] = [];

function showStatus(message: string): void {
  statusElement.textContent = message;
}

function waitFor(milliseconds: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function loadVoices(): Promise<SpeechSynthesisVoice[]> {
  const voices = speechSynthesis.getVoices();
  if (voices.length > 0) return Promise.resolve(voices);
  return new Promise((resolve) => {
    const settle = () => {
      clearTimeout(timeoutId);
      speechSynthesis.removeEventListener('voiceschanged', settle);
      resolve(speechSynthesis.getVoices());
    };
    const timeoutId = setTimeout(settle, VOICE_LOAD_TIMEOUT_MS);
    speechSynthesis.addEventListener('voiceschanged', settle);
  });
}

function speak(text: string, voice: SpeechSynthesisVoice): Promise<void> {
  return new Promise((resolve, reject) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = voice;
    utterance.lang = voice.lang;
    utterance.rate = SPEECH_RATE;
    utterance.onend = () => resolve();
    utterance.onerror = (event) => reject(new Error(event.error));
    speechSynthesis.speak(utterance);
  });
}

function stopRecording(recorder: MediaRecorder, chunks: Blob[]): Promise<Blob> {
  return new Promise((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'audio/webm' }));
    recorder.stop();
  });
}

function download(blob: Blob, fileName: string): void {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(link.href);
}

async function recordLanguage(code: LanguageCode, set: VoiceSet): Promise<void> {
  const options: DisplayMediaOptionsWithSystemAudio = { video: true, audio: true, systemAudio: 'include' };
  const displayStream = await navigator.mediaDevices.getDisplayMedia(options);
  try {
    const voice = pickGoogleVoice(await loadVoices(), LANGUAGES[code].speechLang);
    if (!voice) {
      showStatus(`Nessuna voce Google per ${LANGUAGES[code].speechLang}. Usa Chrome con connessione attiva.`);
      return;
    }
    const audioTracks = displayStream.getAudioTracks();
    if (audioTracks.length === 0) {
      showStatus(FALLBACK_MESSAGE);
      return;
    }
    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(new MediaStream(audioTracks));
    recorder.ondataavailable = (event) => chunks.push(event.data);
    recorder.start();
    showStatus(`Registrazione ${LANGUAGES[code].label} in corso...`);
    for (const phrase of buildScript(code, set)) {
      await speak(phrase, voice);
      await waitFor(PAUSE_BETWEEN_PHRASES_MS);
    }
    const fileName = set === 'numbers' ? `voices-numbers-${code}.webm` : `voices-${code}.webm`;
    download(await stopRecording(recorder, chunks), fileName);
    showStatus(`Fatto: ${fileName} scaricato.`);
  } finally {
    displayStream.getTracks().forEach((track) => track.stop());
  }
}

async function handleClick(code: LanguageCode, set: VoiceSet): Promise<void> {
  buttons.forEach((button) => (button.disabled = true));
  try {
    await recordLanguage(code, set);
  } catch (error) {
    showStatus(`Errore: ${error instanceof Error ? error.message : String(error)}`);
  } finally {
    buttons.forEach((button) => (button.disabled = false));
  }
}

for (const set of ['animals', 'numbers'] as const) {
  const setElement = document.querySelector<HTMLElement>(`#languages-${set}`)!;
  for (const code of LANGUAGE_CODES) {
    const button = document.createElement('button');
    button.textContent = LANGUAGES[code].label;
    button.addEventListener('click', () => void handleClick(code, set));
    buttons.push(button);
    setElement.append(button);
  }
}
