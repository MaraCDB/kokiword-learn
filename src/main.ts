import { mountApp } from './app/app';
import { ALL_CLIP_IDS } from './audio/clips';
import { createAudioPlayer } from './audio/player';

const appRoot = document.getElementById('app');
if (appRoot) {
  const audio = createAudioPlayer({ base: import.meta.env.BASE_URL });
  audio.preload(ALL_CLIP_IDS).catch(() => undefined);
  mountApp(appRoot, audio);
}
