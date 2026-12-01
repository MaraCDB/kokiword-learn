# KoKiWord Learn

## Registrare le voci

La pagina di registrazione serve solo in sviluppo e non entra nella build. Usa Chrome (servono le voci Google).

1. Avvia il server: `npm run dev`.
2. Apri `http://localhost:5173/recorder/`.
3. Clicca una lingua. Nella finestra di condivisione scegli "Schermo intero" e spunta "Condividi audio di sistema".
4. La pagina pronuncia il benvenuto e i cinque nomi, poi scarica `voices-<lang>.webm`.
5. Taglia il file in clip: `npm run voices:split -- <file> <lang>`.

Se manca la traccia audio, registra con Audacity in loopback WASAPI mentre la pagina parla.
