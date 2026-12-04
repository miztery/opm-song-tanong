# OPM Song Tanong

A neon-themed, team-based melody guessing game built with React + Vite. Melodies are synthesized in the browser from note sequences (no audio files required).

## Run locally
1. Install Node.js 20 or later.
2. In this folder run `npm install`.
3. Run `npm run dev` and open the local URL shown.
4. Run `npm run build` to verify the production build.

## Add OPM melodies
Open **Song Library → Upload .MID** to import a Standard MIDI File (`.mid` or `.midi`). The game reads the note events and preserves their timing and durations, then synthesizes them with a browser instrument. You can also use **Add Notes** to enter a short sequence manually. Enter the title, artist, and a sequence of MIDI note numbers separated by commas. Example: `60, 64, 67, 69, 67, 64`.
- MIDI note 60 = middle C (C4); 62 = D4; 64 = E4; 65 = F4; 67 = G4; 69 = A4.
- Use only note sequences you created or are authorized to use. The included starter melodies are original practice patterns, not OPM songs.
- Data is saved in the browser's local storage on that device. For a shared event, use the same device/browser for the game and admin setup.

## Deploy to GitHub + Vercel
1. Create a GitHub repository named `opm-song-tanong`.
2. Upload/push this project folder to that repository.
3. In Vercel choose **Add New → Project**, import the GitHub repository.
4. Framework preset: **Vite**. Build command: `npm run build`. Output directory: `dist`.
5. Click **Deploy**. Every push to the connected branch triggers a new deployment.

No API keys or environment variables are required.


## Troubleshooting: no sound
- Click **Play Melody**; browser audio must begin from a user gesture.
- Check the in-game volume slider and computer/browser tab volume.
- If Chrome/Edge blocked audio, allow sound for this site and press Play again.
- MIDI playback is synthesized by Web Audio; it does not reproduce original instrument samples.
