# Results — The Wrong-Bottleneck Staffing Paradox

Aggregated from `Industry-study.csv`: **4 discrete-event industry workflow benchmarks**, **28 policies** (50 paired seeds each, **1,400 simulation runs**). All monetary values are illustrative CAD.

## Top Staffing Lever vs. Worst Vanity Addition per Industry

| Industry | Best Staffing Lever | Worst Vanity Staffing Addition |
|---|---|---|
| Emergency Department | Add one bay at Treatment bays (-10.0% wait, +0.2% cost) | Add one desk at Intake (-0.0% wait, +1.0% cost) |
| Rail Classification Yard | Add one team at Classification (-31.2% wait, -8.4% cost) | Add one switch crew at Yard transfer (-0.0% wait, +6.0% cost) |
| Semiconductor Fab | Add one tool at Patterning (-5.1% wait, +3.8% cost) | Add one port at Lot release (0.0% wait, +0.5% cost) |
| Hub-and-Spoke Airline | Add one ground team at Central hub (-21.1% wait, +3.4% cost) | Add one ground team at Lake City (-4.5% wait, +3.3% cost) |

## Key Caveats

- **Schedule padding (Airline):** `Pad the hub turn` raises on-time share from 39.65% to 60.56% by shifting the target window, while mean critical wait stays flat (14.80 h → 14.79 h) and p95 cycle time ticks up (298.6 → 301.2 min).
- **Downstream capacity omitted (Emergency):** `Earlier ward transfer` cuts critical wait 30.2% and ED resource cost 20.6%, but ward capacity and costs outside the ED stream are not modeled.
- **Yield vs. lateness trade-off (Semiconductor Fab):** `Add an extra inspection` raises die yield from 86.27% to 91.91% but increases late lots from 5.20 to 31.24 out of 53 (+36.6% critical wait, +11.8% resource cost).
- **Classification saves shift cost (Rail Yard):** Adding one team at Classification clears the yard earlier, cutting both wait (−31.2%) and resource cost (−8.4%).

## Full 28-Policy Ledger

### Emergency Department — Riverbend ED (administrative flow)

Baseline (`Standard process`, n=50 paired runs, 154 journeys/run): **246.29 h** critical wait, **CAD 68,184** resource cost, **81.51%** on-time, Boarding time: **113.52** bed hours.

| Rank | Policy | Class | Wait (h) | Δ Wait % | Cost (CAD) | Δ Cost % | h saved / $10k | On-time % | Late | p95 (min) |
|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | Earlier ward transfer | Cost-saving process redesign | 171.98 | -30.17% | 54,110 | -20.64% | cost-saving | 89.21% | 16.62 | 428.2 |
| 2 | Add one bay at Treatment bays | True bottleneck lever | 221.68 | -9.99% | 68,322 | +0.20% | 1785.7 | 83.38% | 25.60 | 619.4 |
| 3 | Add one physician at Assessment | Zero-gain vanity addition | 245.65 | -0.26% | 70,854 | +3.92% | 2.4 | 81.01% | 29.24 | 629.2 |
| 4 | Add one team at Diagnostics | Zero-gain vanity addition | 245.75 | -0.22% | 69,588 | +2.06% | 3.8 | 81.51% | 28.48 | 631.1 |
| 5 | Add one coordinator at Handover | Zero-gain vanity addition | 245.93 | -0.15% | 69,033 | +1.24% | 4.2 | 81.55% | 28.42 | 631.1 |
| 6 | Add one desk at Intake | Zero-gain vanity addition | 246.23 | -0.02% | 68,885 | +1.03% | 0.8 | 81.49% | 28.50 | 631.7 |
| base | Standard process | Baseline | 246.29 | 0.00% | 68,184 | 0.00% | — | 81.51% | 28.48 | 631.2 |

### Rail Classification Yard — Juniper Junction

Baseline (`Standard process`, n=50 paired runs, 68 journeys/run): **119.87 h** critical wait, **CAD 21,838** resource cost, **87.24%** on-time, Missed connections: **321.12** car-hours.

| Rank | Policy | Class | Wait (h) | Δ Wait % | Cost (CAD) | Δ Cost % | h saved / $10k | On-time % | Late | p95 (min) |
|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | Pre-sort at receiving | Cost-saving process redesign | 78.22 | -34.75% | 19,702 | -9.78% | cost-saving | 96.76% | 2.20 | 262.8 |
| 2 | Add one team at Classification | Cost-saving process redesign | 82.51 | -31.17% | 20,009 | -8.37% | cost-saving | 97.56% | 1.66 | 259.0 |
| 3 | Add one clerk at Release | Zero-gain vanity addition | 119.66 | -0.17% | 22,188 | +1.60% | 5.9 | 87.26% | 8.66 | 324.1 |
| 4 | Add one track at Assembly | Zero-gain vanity addition | 119.82 | -0.04% | 22,449 | +2.80% | 0.8 | 87.24% | 8.68 | 324.6 |
| 5 | Add one track at Receiving | Zero-gain vanity addition | 119.85 | -0.02% | 22,507 | +3.07% | 0.3 | 87.26% | 8.66 | 324.4 |
| 6 | Add one switch crew at Yard transfer | Zero-gain vanity addition | 119.86 | -0.01% | 23,137 | +5.95% | 0.1 | 87.21% | 8.70 | 324.0 |
| base | Standard process | Baseline | 119.87 | 0.00% | 21,838 | 0.00% | — | 87.24% | 8.68 | 324.6 |

### Semiconductor Fab — Violet Ridge (short segment)

Baseline (`Standard process`, n=50 paired runs, 53 journeys/run): **147.90 h** critical wait, **CAD 81,695** resource cost, **90.19%** on-time, Die yield: **86.27** % passing.

| Rank | Policy | Class | Wait (h) | Δ Wait % | Cost (CAD) | Δ Cost % | h saved / $10k | On-time % | Late | p95 (min) |
|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | Add one tool at Patterning | True bottleneck lever | 140.37 | -5.10% | 84,786 | +3.78% | 24.4 | 95.06% | 2.62 | 400.4 |
| 2 | Add one tester at Final test | True bottleneck lever | 145.16 | -1.86% | 81,691 | +0.00% | cost-saving | 93.06% | 3.68 | 407.2 |
| 3 | Add one tool at Processing | Zero-gain vanity addition | 147.44 | -0.32% | 83,980 | +2.80% | 2.0 | 90.45% | 5.06 | 412.4 |
| 4 | Add one tool at Inspection | Zero-gain vanity addition | 147.82 | -0.06% | 83,229 | +1.88% | 0.5 | 90.34% | 5.12 | 413.3 |
| 5 | Add one port at Lot release | Zero-gain vanity addition | 147.91 | +0.00% | 82,066 | +0.45% | -0.1 | 90.19% | 5.20 | 413.4 |
| 6 | Add an extra inspection | Trade-off | 202.04 | +36.60% | 91,308 | +11.77% | -56.3 | 41.06% | 31.24 | 504.3 |
| base | Standard process | Baseline | 147.90 | 0.00% | 81,695 | 0.00% | — | 90.19% | 5.20 | 413.4 |

### Hub-and-Spoke Airline — Meridian Air

Baseline (`Standard process`, n=50 paired runs, 57 journeys/run): **14.80 h** critical wait, **CAD 55,655** resource cost, **39.65%** on-time, Final delay: **1577.02** passenger hours.

| Rank | Policy | Class | Wait (h) | Δ Wait % | Cost (CAD) | Δ Cost % | h saved / $10k | On-time % | Late | p95 (min) |
|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | Add one ground team at Central hub | True bottleneck lever | 11.67 | -21.15% | 57,548 | +3.40% | 16.5 | 45.82% | 30.88 | 293.4 |
| 2 | Add one ground team at Prairie | True bottleneck lever | 13.85 | -6.43% | 57,441 | +3.21% | 5.3 | 41.47% | 33.36 | 296.0 |
| 3 | Add one ground team at Summit | True bottleneck lever | 13.95 | -5.74% | 57,457 | +3.24% | 4.7 | 41.19% | 33.52 | 297.5 |
| 4 | Add one ground team at Harbour | True bottleneck lever | 14.13 | -4.50% | 57,432 | +3.19% | 3.8 | 41.30% | 33.46 | 297.5 |
| 5 | Add one ground team at Lake City | True bottleneck lever | 14.14 | -4.45% | 57,489 | +3.29% | 3.6 | 40.98% | 33.64 | 296.9 |
| 6 | Pad the hub turn | Zero-gain vanity addition | 14.79 | -0.06% | 56,328 | +1.21% | 0.1 | 60.56% | 22.48 | 301.2 |
| base | Standard process | Baseline | 14.80 | 0.00% | 55,655 | 0.00% | — | 39.65% | 34.40 | 298.6 |
