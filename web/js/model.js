// Pure ESM queueing & policy-leverage model (zero side effects, zero DOM access)

export const MAX_RHO = 0.99;

/** Normalize -0 to +0 while preserving finite numbers. */
export function z0(x) {
  const n = Number(x);
  if (!Number.isFinite(n)) return 0;
  return n === 0 ? 0 : n;
}

/** Round to d decimals without ever returning -0. */
export function roundClean(x, d = 2) {
  const f = 10 ** d;
  return z0(Math.round(z0(x) * f) / f);
}

/**
 * Delay reduction (hours of critical wait shaved) per CAD 10,000 of added resource cost.
 * Returns { waitReducedH, deltaCostCAD, hoursPer10kCAD, isCostSaving, ratioDefined }.
 */
export function delayReductionPer10k(baseline, policy) {
  const bWait = Number(baseline?.kpis?.critical_wait_h?.mean ?? baseline?.critical_wait_h ?? 0);
  const pWait = Number(policy?.kpis?.critical_wait_h?.mean ?? policy?.critical_wait_h ?? 0);
  const bCost = Number(baseline?.kpis?.resource_cost_CAD?.mean ?? baseline?.resource_cost_CAD ?? 0);
  const pCost = Number(policy?.kpis?.resource_cost_CAD?.mean ?? policy?.resource_cost_CAD ?? 0);

  const waitReducedH = z0(bWait - pWait);
  const deltaCostCAD = z0(pCost - bCost);

  if (deltaCostCAD <= 0) {
    return {
      waitReducedH: roundClean(waitReducedH, 4),
      deltaCostCAD: roundClean(deltaCostCAD, 2),
      hoursPer10kCAD: null,
      isCostSaving: deltaCostCAD < 0,
      ratioDefined: false,
    };
  }

  const ratio = z0(waitReducedH / (deltaCostCAD / 10000));
  return {
    waitReducedH: roundClean(waitReducedH, 4),
    deltaCostCAD: roundClean(deltaCostCAD, 2),
    hoursPer10kCAD: roundClean(ratio, 2),
    isCostSaving: false,
    ratioDefined: true,
  };
}

/**
 * Classify a policy from its % change in critical wait and % change in resource cost vs. baseline.
 * Categories:
 *   - "True bottleneck lever"
 *   - "Cost-saving process redesign"
 *   - "Zero-gain vanity addition"
 *   - "Trade-off"
 */
export function classifyPolicy(deltaWaitPct, deltaCostPct) {
  const w = z0(deltaWaitPct);
  const c = z0(deltaCostPct);

  if (w <= -1.5 && c <= -0.5) return 'Cost-saving process redesign';
  if (w <= -1.5) return 'True bottleneck lever';
  if (w >= 2.0) return 'Trade-off';
  if (c > 0 && w > -1.5) return 'Zero-gain vanity addition';
  if (c <= -0.5 && w < 0) return 'Cost-saving process redesign';
  return 'Trade-off';
}

/**
 * Return enriched & ranked policy list for an industry.
 * Sorted by critical wait ascending (largest wait reduction first), tie-broken by resource cost ascending.
 */
export function rankPolicies(policies) {
  const baseline = policies.find((p) => p.is_baseline) ?? policies[0];
  const enriched = policies.map((p) => {
    const dw = z0(p.delta_vs_baseline?.critical_wait_pct ?? 0);
    const dc = z0(p.delta_vs_baseline?.resource_cost_pct ?? 0);
    const leverage = delayReductionPer10k(baseline, p);
    const classification = p.is_baseline ? 'Baseline' : classifyPolicy(dw, dc);
    return {
      ...p,
      classification,
      leverage,
    };
  });

  const nonBase = enriched
    .filter((p) => !p.is_baseline)
    .sort((a, b) => {
      const wa = a.kpis.critical_wait_h.mean;
      const wb = b.kpis.critical_wait_h.mean;
      if (Math.abs(wa - wb) > 1e-9) return wa - wb;
      return a.kpis.resource_cost_CAD.mean - b.kpis.resource_cost_CAD.mean;
    })
    .map((p, idx) => ({ ...p, rank: idx + 1 }));

  const base = enriched.filter((p) => p.is_baseline).map((p) => ({ ...p, rank: 0 }));
  return [...nonBase, ...base];
}

/**
 * Summarize best overall lever, best staffing lever, and worst vanity staffing addition for an industry.
 */
export function industrySummary(industry) {
  const ranked = rankPolicies(industry.policies);
  const baseline = ranked.find((p) => p.is_baseline);
  const nonBase = ranked.filter((p) => !p.is_baseline);
  const staffing = nonBase.filter((p) => p.kind === 'staffing');
  const topLever = nonBase[0];
  const bestStaffing = staffing[0];
  // Worst vanity staffing addition: lowest wait reduction per CAD added (or smallest wait drop among positive-cost staffing adds)
  const worstStaffing = [...staffing]
    .sort((a, b) => {
      const ra = a.leverage.ratioDefined ? a.leverage.hoursPer10kCAD : (a.leverage.waitReducedH > 0 ? Infinity : -Infinity);
      const rb = b.leverage.ratioDefined ? b.leverage.hoursPer10kCAD : (b.leverage.waitReducedH > 0 ? Infinity : -Infinity);
      if (ra !== rb) return ra - rb;
      return b.kpis.resource_cost_CAD.mean - a.kpis.resource_cost_CAD.mean;
    })[0];
  const processPolicies = nonBase.filter((p) => p.kind === 'process');

  return {
    id: industry.id,
    label: industry.label,
    short: industry.short,
    scenario: industry.scenario,
    bottleneck_stage: industry.bottleneck_stage,
    journeys: industry.journeys,
    measure: industry.measure,
    unit: industry.unit,
    baseline,
    topLever,
    bestStaffing,
    worstStaffing,
    processPolicies,
    ranked,
  };
}

/**
 * Single-station Kingman (VUT) queue wait approximation:
 *   Wq ≈ (rho / (1 - rho)) * ((ca^2 + cs^2) / 2) * t_s
 * Utilization rho = (lambda_per_min * t_s) / servers.
 * Clamps rho to MAX_RHO (0.99) so outputs remain strictly finite, exposing `saturated: rhoRaw >= 1`.
 */
export function kingmanWait({ lambdaPerHr, serviceTimeMin, servers, ca = 1.0, cs = 1.0 }) {
  const lamMin = Math.max(0, Number(lambdaPerHr) || 0) / 60;
  const ts = Math.max(0.01, Number(serviceTimeMin) || 0);
  const s = Math.max(1, Math.round(Number(servers) || 1));
  const caSafe = Math.max(0, Number(ca) || 0);
  const csSafe = Math.max(0, Number(cs) || 0);

  const rhoRaw = z0((lamMin * ts) / s);
  const saturated = rhoRaw >= 1;
  const rho = z0(Math.min(Math.max(rhoRaw, 0), MAX_RHO));
  const vFactor = z0((caSafe * caSafe + csSafe * csSafe) / 2);
  const uFactor = z0(rho / (1 - rho));
  const wqMin = z0(uFactor * vFactor * ts);
  const totalStageMin = z0(wqMin + ts);

  return {
    lambdaPerHr: z0(lamMin * 60),
    serviceTimeMin: z0(ts),
    servers: s,
    ca: z0(caSafe),
    cs: z0(csSafe),
    rhoRaw: roundClean(rhoRaw, 4),
    rho: roundClean(rho, 4),
    saturated,
    vFactor: roundClean(vFactor, 4),
    uFactor: roundClean(uFactor, 4),
    wqMin: roundClean(wqMin, 2),
    totalStageMin: roundClean(totalStageMin, 2),
  };
}

/**
 * Compare adding `deltaServers` (+1 by default) at the bottleneck stage vs. at the non-bottleneck stage
 * in a two-stage serial workflow under Kingman's approximation.
 */
export function compareTwoStageStaffing({
  lambdaPerHr,
  bnServiceMin,
  bnServers,
  nbServiceMin,
  nbServers,
  ca = 1.0,
  cs = 1.0,
  deltaServers = 1,
}) {
  const ds = Math.max(1, Math.round(Number(deltaServers) || 1));

  const evalPair = (sBn, sNb) => {
    const bn = kingmanWait({ lambdaPerHr, serviceTimeMin: bnServiceMin, servers: sBn, ca, cs });
    const nb = kingmanWait({ lambdaPerHr, serviceTimeMin: nbServiceMin, servers: sNb, ca, cs });
    const totalWqMin = z0(bn.wqMin + nb.wqMin);
    const totalLeadMin = z0(bn.totalStageMin + nb.totalStageMin);
    return { bn, nb, totalWqMin: roundClean(totalWqMin, 2), totalLeadMin: roundClean(totalLeadMin, 2) };
  };

  const base = evalPair(bnServers, nbServers);
  const addBn = evalPair(bnServers + ds, nbServers);
  const addNb = evalPair(bnServers, nbServers + ds);

  const pctChange = (after, before) => (before > 0 ? roundClean(((after - before) / before) * 100, 1) : 0);

  const curve = [];
  for (let r = 0.1; r <= 0.9601; r += 0.04) {
    const rho = roundClean(r, 2);
    const vFactor = z0((ca * ca + cs * cs) / 2);
    const wq = z0((rho / (1 - rho)) * vFactor * bnServiceMin);
    curve.push({ rho, wqMin: roundClean(wq, 2) });
  }

  return {
    deltaServers: ds,
    baseline: base,
    addBottleneck: {
      ...addBn,
      deltaWqMin: roundClean(addBn.totalWqMin - base.totalWqMin, 2),
      deltaWqPct: pctChange(addBn.totalWqMin, base.totalWqMin),
      deltaLeadMin: roundClean(addBn.totalLeadMin - base.totalLeadMin, 2),
      deltaLeadPct: pctChange(addBn.totalLeadMin, base.totalLeadMin),
    },
    addNonBottleneck: {
      ...addNb,
      deltaWqMin: roundClean(addNb.totalWqMin - base.totalWqMin, 2),
      deltaWqPct: pctChange(addNb.totalWqMin, base.totalWqMin),
      deltaLeadMin: roundClean(addNb.totalLeadMin - base.totalLeadMin, 2),
      deltaLeadPct: pctChange(addNb.totalLeadMin, base.totalLeadMin),
    },
    leverageAdvantageRatio:
      Math.abs(base.totalWqMin - addNb.totalWqMin) > 0.01
        ? roundClean((base.totalWqMin - addBn.totalWqMin) / Math.max(0.01, base.totalWqMin - addNb.totalWqMin), 1)
        : null,
    curve,
  };
}
