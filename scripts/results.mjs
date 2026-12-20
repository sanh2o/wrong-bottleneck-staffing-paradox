import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { industrySummary, rankPolicies } from '../web/js/model.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = JSON.parse(readFileSync(join(ROOT, 'web/data/industries.json'), 'utf-8'));
const OUT_DIR = join(ROOT, 'results');

mkdirSync(OUT_DIR, { recursive: true });

function csvEsc(v) {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function f(x, d = 2) {
  return Number.isFinite(x) ? x.toFixed(d) : '';
}

const header = [
  'business',
  'scenario',
  'rank',
  'policy',
  'kind',
  'classification',
  'seed_count',
  'critical_wait_h_mean',
  'critical_wait_h_min',
  'critical_wait_h_max',
  'delta_wait_h',
  'delta_wait_pct',
  'resource_cost_cad_mean',
  'delta_cost_cad',
  'delta_cost_pct',
  'hours_saved_per_10k_cad',
  'on_time_pct_mean',
  'late_count_mean',
  'p95_cycle_min_mean',
  'peak_tasks_waiting_mean',
  'measure',
  'unit',
  'result_mean',
];

const csvRows = [header.join(',')];
const mdSummaryRows = [];
const mdDetailSections = [];

for (const ind of DATA.industries) {
  const sum = industrySummary(ind);
  const top = sum.bestStaffing;
  const worst = sum.worstStaffing;

  mdSummaryRows.push(
    `| ${ind.label} | ${top.policy} (${f(top.delta_vs_baseline.critical_wait_pct, 1)}% wait, ${top.delta_vs_baseline.resource_cost_pct >= 0 ? '+' : ''}${f(top.delta_vs_baseline.resource_cost_pct, 1)}% cost) | ${worst.policy} (${f(worst.delta_vs_baseline.critical_wait_pct, 1)}% wait, +${f(worst.delta_vs_baseline.resource_cost_pct, 1)}% cost) |`
  );

  const ranked = rankPolicies(ind.policies);
  const secLines = [
    `### ${ind.label} — ${ind.scenario}`,
    '',
    `Baseline (\`Standard process\`, n=${sum.baseline.seed_count} paired runs, ${ind.journeys} journeys/run): **${f(sum.baseline.kpis.critical_wait_h.mean)} h** critical wait, **CAD ${Math.round(sum.baseline.kpis.resource_cost_CAD.mean).toLocaleString('en-US')}** resource cost, **${f(sum.baseline.kpis.on_time_pct.mean)}%** on-time, ${ind.measure}: **${f(sum.baseline.kpis.result.mean)}** ${ind.unit}.`,
    '',
    '| Rank | Policy | Class | Wait (h) | Δ Wait % | Cost (CAD) | Δ Cost % | h saved / $10k | On-time % | Late | p95 (min) |',
    '|---:|---|---|---:|---:|---:|---:|---:|---:|---:|---:|',
  ];

  for (const p of ranked) {
    const k = p.kpis;
    const d = p.delta_vs_baseline;
    const ratio = p.leverage.ratioDefined ? f(p.leverage.hoursPer10kCAD, 1) : (p.leverage.isCostSaving ? 'cost-saving' : '—');
    csvRows.push([
      ind.id,
      ind.scenario,
      p.rank,
      p.policy,
      p.kind,
      p.classification,
      p.seed_count,
      f(k.critical_wait_h.mean, 4),
      f(k.critical_wait_h.min, 4),
      f(k.critical_wait_h.max, 4),
      f(d.critical_wait_h, 4),
      f(d.critical_wait_pct, 2),
      f(k.resource_cost_CAD.mean, 2),
      f(d.resource_cost_CAD, 2),
      f(d.resource_cost_pct, 2),
      p.leverage.ratioDefined ? f(p.leverage.hoursPer10kCAD, 2) : '',
      f(k.on_time_pct.mean, 2),
      f(k.late_count.mean, 2),
      f(k.p95_cycle_min.mean, 2),
      f(k.peak_tasks_waiting.mean, 2),
      p.measure,
      p.unit,
      f(k.result.mean, 2),
    ].map(csvEsc).join(','));

    secLines.push(
      `| ${p.rank === 0 ? 'base' : p.rank} | ${p.policy} | ${p.classification} | ${f(k.critical_wait_h.mean)} | ${d.critical_wait_pct >= 0 && p.rank !== 0 ? '+' : ''}${f(d.critical_wait_pct)}% | ${Math.round(k.resource_cost_CAD.mean).toLocaleString('en-US')} | ${d.resource_cost_pct >= 0 && p.rank !== 0 ? '+' : ''}${f(d.resource_cost_pct)}% | ${ratio} | ${f(k.on_time_pct.mean)}% | ${f(k.late_count.mean)} | ${f(k.p95_cycle_min.mean, 1)} |`
    );
  }
  mdDetailSections.push(secLines.join('\n'));
}

writeFileSync(join(OUT_DIR, 'results.csv'), csvRows.join('\n') + '\n', 'utf-8');

const md = [
  '# Results — The Wrong-Bottleneck Staffing Paradox',
  '',
  `Aggregated from \`${DATA.source_file}\`: **${DATA.industry_count} discrete-event industry workflow benchmarks**, **${DATA.policy_count} policies** (${DATA.seeds_per_policy} paired seeds each, **${DATA.total_simulation_runs.toLocaleString('en-US')} simulation runs**). All monetary values are illustrative CAD.`,
  '',
  '## Top Staffing Lever vs. Worst Vanity Addition per Industry',
  '',
  '| Industry | Best Staffing Lever | Worst Vanity Staffing Addition |',
  '|---|---|---|',
  ...mdSummaryRows,
  '',
  '## Key Caveats',
  '',
  '- **Schedule padding (Airline):** `Pad the hub turn` raises on-time share from 39.65% to 60.56% by shifting the target window, while mean critical wait stays flat (14.80 h → 14.79 h) and p95 cycle time ticks up (298.6 → 301.2 min).',
  '- **Downstream capacity omitted (Emergency):** `Earlier ward transfer` cuts critical wait 30.2% and ED resource cost 20.6%, but ward capacity and costs outside the ED stream are not modeled.',
  '- **Yield vs. lateness trade-off (Semiconductor Fab):** `Add an extra inspection` raises die yield from 86.27% to 91.91% but increases late lots from 5.20 to 31.24 out of 53 (+36.6% critical wait, +11.8% resource cost).',
  '- **Classification saves shift cost (Rail Yard):** Adding one team at Classification clears the yard earlier, cutting both wait (−31.2%) and resource cost (−8.4%).',
  '',
  '## Full 28-Policy Ledger',
  '',
  ...mdDetailSections.flatMap((s) => [s, '']),
].join('\n');

writeFileSync(join(OUT_DIR, 'RESULTS.md'), md, 'utf-8');
console.log(`Wrote results.csv (${csvRows.length - 1} rows) and RESULTS.md`);
