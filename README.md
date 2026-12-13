# GrooveCatch — Pocket Jam Companion

**Live App:** [pra7eek.github.io/groovecatch](https://pra7eek.github.io/groovecatch/)

An open-source, zero-dependency-audio **browser drum machine & cajón jam companion** built with React, TypeScript, and the Web Audio API.

GrooveCatch listens to your live acoustic guitar, ukulele, or percussion via your microphone (or tap tempo), locks onto your **BPM**, **time signature** (`4/4` or `3/4`), and **swing feel**, and drops in with synthesized drums or cajón that dynamically follow your playing intensity.

Everything runs 100% locally in your browser—no audio files, no external samples, and no audio ever leaves your device.

---

## Features

- **Listen & Join (Live Beat Catching):** Analyzes microphone transients (`MicInputAnalyzer`) and inter-onset intervals (`TempoTracker`), locking onto your tempo after 4 consistent beats and dropping in on the next beat.
- **Auto-Adapt Style & Feel:** Automatically detects straight vs. swung eighth-note feels and `3/4` vs. `4/4` downbeat accents, adapting groove style and swing ratio to match.
- **Dynamic Intensity (`Support` vs. `Build`):** Tracks your strumming loudness in real time (`Follow loudness`) to shift smoothly between sparser verse pockets (`Support`) and fuller chorus energy (`Build`), or lock either manually.
- **Dual Synthesized Kits:** Switch seamlessly between an acoustic **Drum Kit** (kick, snare, ghost snare, cross-stick, closed/open hi-hat with choke, ride, crash, toms) and an acoustic **Cajón** (bass, tone, slap, brush, side tap), shaped with a Web Audio room convolver, soft-clipping saturator, and bus compressor.
- **6 Built-In Groove Styles:**
  | Style | Meter | Default BPM | BPM Range |
  | --- | --- | --- | --- |
  | **Folk Pop** | `4/4` | 104 | 68–152 |
  | **Acoustic Rock** | `4/4` | 118 | 76–168 |
  | **Funk Pocket** | `4/4` | 96 | 72–136 |
  | **Blues Shuffle** | `4/4` | 92 | 60–144 |
  | **Waltz 3/4** | `3/4` | 102 | 64–150 |
  | **Bossa Nova** | `4/4` | 112 | 76–148 |
- **Feel & Groove Controls:** Adjustable **Swing feel**, **Humanize** micro-timing/velocity variation, optional **4-bar fills**, **Tempo lock**, and interactive **6-pad trigger deck** for either kit.
- **Tap Tempo & Mic-Free Jamming:** Works with or without a microphone using **Tap tempo** / **Test strum** or instant **Jam now** mode.
- **Accessible & Theme-Aware UI:** Supports System, Light, and Dark color schemes, `prefers-reduced-motion`, and full keyboard navigation.

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or newer recommended)
- npm

### Installation & Local Development

```bash
git clone <your-repo-url>
cd groovecatch
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

> **Note on Microphone Access:** Modern browsers require `localhost` or `HTTPS` to grant microphone permission via `navigator.mediaDevices.getUserMedia`.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm test` | Run unit tests with Vitest |
| `npm run build` | Type-check (`tsc -b`) and build production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |

---

## Deploying to GitHub Pages

This repository includes a GitHub Actions workflow at [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) and uses a relative Vite `base: './'` configuration so it works automatically on GitHub Pages (`https://<username>.github.io/<repo>/`) or any static host:

1. Push the repository to GitHub on the `main` branch.
2. Open your repository **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Every push to `main` (or manual workflow run) runs `npm test`, builds `dist/`, and publishes the live site over HTTPS (required by browsers for live microphone access).

---

## Keyboard Shortcuts

| Key | Action |
| --- | --- |
| `Space` | Start or stop jamming |
| `T` | Tap tempo / simulate a test strum |
| `M` | Start listening with microphone |

---

## Architecture

- [`src/audio/tempoTracker.ts`](src/audio/tempoTracker.ts) — Pure TypeScript `TempoTracker` (Gaussian-weighted IOI tempo histogram with octave folding, swing ratio detection, and `3/4` vs. `4/4` accent periodicity) and `MicInputAnalyzer` (Web Audio high-pass + adaptive noise-floor onset detector).
- [`src/audio/percussionSynth.ts`](src/audio/percussionSynth.ts) — Procedural Web Audio synthesizer (`PercussionSynth`) for all 11 drum voices and 5 cajón voices routed through a room impulse convolver, wave-shaper saturator, and dynamics compressor.
- [`src/audio/patterns.ts`](src/audio/patterns.ts) — Style definitions (`GROOVE_STYLES`), `supportBars`, `buildBars`, `fillBar`, swing slot timing (`computeSlotOffsetSec`), and drum-to-cajón voice mapping (`mapDrumToCajon`).
- [`src/audio/grooveEngine.ts`](src/audio/grooveEngine.ts) — Lookahead Web Audio scheduler (`GrooveEngine`) coordinating transport, tempo following, dynamic intensity switching, and UI hit snapshots.
- [`src/components/`](src/components) — React UI (`GrooveRing`, `ConsoleControls`, `SettingsDialog`).

---

## Contributing

Contributions are welcome! Feel free to open an issue or submit a pull request for new groove styles, synthesis improvements, MIDI export, or UI enhancements.

1. Fork the repository
2. Create a feature branch (`git checkout -b feat/new-groove`)
3. Run tests and build (`npm test && npm run build`)
4. Commit your changes and open a pull request

---

## License

This project is licensed under the [MIT License](LICENSE).
