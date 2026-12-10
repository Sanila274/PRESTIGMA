<p align="center">
  <img src="assets/logo/prestigma-logo.png" width="140" alt="PRESTIGMA logo: a sigma over a bell curve" />
</p>

<h1 align="center">PRESTIGMA</h1>
<p align="center"><b>P</b>attern Recognition · <b>R</b>esearch · <b>E</b>xploration · <b>S</b>tatistics · <b>T</b>heory · <b>I</b>nference · <b>G</b>ame Theory · <b>M</b>athematics · <b>A</b>nalysis</p>
<p align="center"><i>Think. Investigate. Discover.</i></p>

A mobile game about probability, patterns and statistical investigation. Players hunt for hidden rules, decide whether patterns are real or noise, and solve evidence-based cases — with every calculation done by tested, deterministic code.

## What's in the game

| Mode | What you do |
|---|---|
| **Pattern Hunter — Number sequences** | Find the rule (arithmetic, geometric, recurrences, primes, modular…) and predict the next term. 5 tiers, 18 rule templates. |
| **Pattern Hunter — Visual matrices** | 3×3 grids where shape, count, colour and rotation follow rules. Every wrong option breaks exactly one rule. |
| **Signal or Noise?** | Judge scatter plots: real linear, weak, curved, pure noise or outlier-driven. Request more data, run a correlation test (r, 95% CI, p, Spearman). |
| **Guess the (√r²)²** | Eyeball R² from scatter plots, four ways: 1 Classic (slider, 10 rounds) · 2 Arcade lives (3 lives, a clock, harder plots) · 3 Bet a range (narrow + right pays most) · 4 Higher or lower (which plot has the higher R²? the gap keeps shrinking). |
| **Find the anomaly** | Flag unusual readings; learn z-scores vs IQR fences — and that "unusual" ≠ "error". |
| **Case files (17 investigations)** | Detective-style cases across crime & forensics, medicine, markets, society & behaviour, biology and physics. Inspect evidence, run t-tests, χ² tests, proportions, correlation and regression, then file a structured report. Each case teaches one big idea: confounding, base rates, Simpson’s paradox, regression to the mean, sampling bias, Benford’s law, survivorship, randomisation, bias vs precision… |
| **Whodunit** | Procedurally generated mysteries: a floor plan, a timeline, 4–6 suspects with traits and alibi statements, and true evidence (CCTV, keycards, Wi-Fi, security logs, forensics). Work out who could have been in the crime room, when — and who lied. A built-in solver guarantees exactly one answer; Hard uses a minimal clue set and an innocent liar. |
| **Probability Lab** | Predict first, then simulate coins, dice, Monty Hall and the birthday problem against exact theory. |
| **Daily Gauntlet** | Five rounds from five different games (sequence, visual, R², signal/anomaly, whodunit), the same for everyone each day. Difficulty climbs every round and across the week — gentle Monday, brutal weekend. Progress saves mid-run; share your 🟩🟨🟥 result. |
| **Progress** | Accuracy, skills, tiers and history — stored only on the device. |

Difficulty adapts per mode: three results ≥ 80 in a row move you up a tier; two below 40 move you down.

## Principles

- **Maths is deterministic.** The statistics engine (`src/engine/stats.ts`, `distributions.ts`) is checked against SciPy/NumPy to 7–10 decimal places (`tests/stats.test.ts`).
- **Every dataset is labelled.** All current data are simulated with known properties and marked *SIMULATED DATA*.
- **Answers are checked against the data.** For every case, tests confirm the simulated data actually support its answer key (`tests/cases.test.ts`).
- **Correlation is never presented as causation.** Scores describe in-game performance, not intelligence.
- **Offline-first.** No accounts, servers or tracking. SQLite on iOS/Android, localStorage on web.

## Run it

Requirements: [Node.js 20+](https://nodejs.org) and the **Expo Go** app on your phone (App Store / Play Store).

```bash
git clone https://github.com/Sanila274/PRESTIGMA.git
cd PRESTIGMA
npm install
npx expo start
```

Scan the QR code with your iPhone camera (or with Expo Go on Android) and the game opens in Expo Go. Press `w` in the terminal to open the web version instead.

**Single-file version:** `python3 scripts/build_single_html.py` packs the whole game into one HTML file (`dist-single/prestigma.html`, ~2 MB) that runs anywhere as a link — no app store, no install.

**Web demo:** every push to `main` runs the checks and publishes a playable web build to GitHub Pages (`https://sanila274.github.io/PRESTIGMA/`). Turn it on once in *Settings → Pages → Source: GitHub Actions*.

### Installing as a real app

Use [EAS Build](https://docs.expo.dev/build/introduction/): `npx eas-cli@latest build --platform ios` (requires an Apple Developer account) or `--platform android` (an APK you can install directly).

## Development

```bash
npm test           # engine unit tests (Jest)
npm run typecheck  # TypeScript
npm run lint       # ESLint (Expo config)
npm run fixtures   # regenerate SciPy reference values (needs python3 + scipy)
npm run logo       # regenerate logo + app icons (needs python3 + rsvg-convert)
```

```
src/
  app/            Expo Router screens: (tabs)/ home, modes, progress, about; play/ game modes
  engine/         Pure TypeScript game logic — RNG, stats, distributions, puzzle generators, scoring
  storage/        SQLite (native) / localStorage (web) persistence + React context
  ui/             Theme, components, SVG charts, logo, glyphs
tests/            Jest tests + SciPy fixtures
scripts/          Python: fixture generator and logo builder
```

## Roadmap ideas

More investigation cases (medical tests, economics, sport), real-world datasets with provenance (Our World in Data, World Bank, WHO, NASA), hidden-rule experiments, distribution detective and human-bias challenges.
