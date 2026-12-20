# The Wrong-Bottleneck Staffing Paradox Across Four Industries

An open calculation study comparing **28 multi-seed operational interventions** (50 paired seeds each, **1,400 discrete-event simulation runs**) across four public industry workflow benchmarks: emergency care, rail classification, semiconductor fabrication, and a hub-and-spoke airline.

Adding headcount or equipment off the binding constraint buys **~0% queue relief at full added cost**, while relieving the bottleneck cuts delay dramatically. Includes an interactive 2-stage **Kingman / Goldratt bottleneck simulator** (`web/calculator.html`).

## Key Findings (Top Staffing Lever vs. Worst Vanity Addition)

| Industry | Best Staffing Lever | Worst Vanity Staffing Addition |
|---|---|---|
| Emergency Department | Add one bay at Treatment bays (−10.0% wait, +0.2% cost) | Add one desk at Intake (−0.0% wait, +1.0% cost) |
| Rail Classification Yard | Add one team at Classification (−31.2% wait, −8.4% cost) | Add one switch crew at Yard transfer (−0.0% wait, +6.0% cost) |
| Semiconductor Fab | Add one tool at Patterning (−5.1% wait, +3.8% cost) | Add one port at Lot release (0.0% wait, +0.5% cost) |
| Hub-and-Spoke Airline | Add one ground team at Central hub (−21.1% wait, +3.4% cost) | Add one ground team at Lake City (−4.5% wait, +3.3% cost) |

Full 28-policy ledger and CSV export: [`results/RESULTS.md`](results/RESULTS.md) and [`results/results.csv`](results/results.csv).

## Important Caveats

- **Illustrative benchmarks:** All four scenarios are discrete-event workflow benchmarks with illustrative CAD rates. Emergency care models administrative flow only (no clinical decisions).
- **Airline schedule padding:** `Pad the hub turn` raises on-time % from 39.65% to 60.56% by shifting targets, while actual critical wait stays flat (14.80 h → 14.79 h).
- **Omitted downstream capacity:** Emergency `Earlier ward transfer` cuts wait 30.2% and ED cost 20.6%, but ward capacity outside the ED stream is not modeled.
- **Fab yield vs. lateness trade-off:** `Add an extra inspection` increases die yield (86.27% → 91.91%) at the cost of raising late lots from 5.20 to 31.24 out of 53 (+36.6% wait).

## Contents

- `web/index.html` — Mineral Editorial overview, Δ Wait vs. Δ Cost SVG scatter plot, industry cards, and full 28-policy ledger.
- `web/calculator.html` — Interactive 2-stage Kingman VUT bottleneck simulator and empirical policy inspector.
- `web/methods.html` — Data provenance, equations, classification rules, and limits.
- `web/js/model.js` — Pure ESM queueing and leverage model (zero side effects, zero `-0`).
- `scripts/build_data.py` — Aggregates `Industry-study.csv` into compact `web/data/industries.json`.
- `scripts/qa_domain.py` — Domain invariants, zero-leak checks, and zero-external-CDN checks.
- `scripts/results.mjs` — Deterministic generator for `results/results.csv` and `results/RESULTS.md`.
- `tests/model.test.mjs` — 12 Node unit tests.

## Reproduce

```bash
python3 scripts/build_data.py
node --test tests/model.test.mjs
python3 scripts/qa_domain.py
node scripts/results.mjs
```

Open `web/` via any local static HTTP server (e.g. `python3 -m http.server -d web 8080`). No CDN links or build step required.

## License

See [`LICENSE`](LICENSE). Self-hosted Newsreader and JetBrains Mono fonts are licensed under the SIL Open Font License (`web/fonts/OFL.txt`).
