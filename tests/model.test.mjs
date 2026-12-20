import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  MAX_RHO,
  classifyPolicy,
  compareTwoStageStaffing,
  delayReductionPer10k,
  industrySummary,
  kingmanWait,
  rankPolicies,
  roundClean,
  z0,
} from '../web/js/model.js';

const DATA = JSON.parse(
  readFileSync(new URL('../web/data/industries.json', import.meta.url), 'utf-8')
);

function hasNegZero(val) {
  if (typeof val === 'number') return Object.is(val, -0);
  if (Array.isArray(val)) return val.some(hasNegZero);
  if (val && typeof val === 'object') return Object.values(val).some(hasNegZero);
  return false;
}

describe('industries.json integrity', () => {
  it('loads exactly 4 industries and 28 (business, policy) records', () => {
    assert.equal(DATA.industries.length, 4);
    assert.equal(DATA.policy_count, 28);
    const total = DATA.industries.reduce((acc, ind) => acc + ind.policies.length, 0);
    assert.equal(total, 28);
    assert.deepEqual(
      DATA.industries.map((i) => i.id).sort(),
      ['airline', 'emergency', 'fab', 'rail']
    );
  });

  it('has 50 paired seeds per policy and 1,400 total runs', () => {
    assert.equal(DATA.total_simulation_runs, 1400);
    for (const ind of DATA.industries) {
      assert.equal(ind.policies.length, 7);
      for (const p of ind.policies) {
        assert.equal(p.seed_count, 50);
        assert.ok(p.kpis.critical_wait_h.min <= p.kpis.critical_wait_h.mean);
        assert.ok(p.kpis.critical_wait_h.mean <= p.kpis.critical_wait_h.max);
      }
    }
  });

  it('has exact zero deltas for every industry Standard process baseline', () => {
    for (const ind of DATA.industries) {
      const base = ind.policies.find((p) => p.is_baseline);
      assert.ok(base, `missing baseline for ${ind.id}`);
      assert.equal(base.policy, 'Standard process');
      for (const [k, v] of Object.entries(base.delta_vs_baseline)) {
        assert.equal(v, 0, `${ind.id} baseline delta ${k} should be 0`);
        assert.ok(!Object.is(v, -0), `${ind.id} baseline delta ${k} should not be -0`);
      }
    }
  });

  it('contains zero -0 values anywhere in dataset', () => {
    assert.equal(hasNegZero(DATA), false);
  });
});

describe('policy classification & leverage metrics', () => {
  it('classifies all four policy regimes cleanly', () => {
    assert.equal(classifyPolicy(-10.0, 0.2), 'True bottleneck lever');
    assert.equal(classifyPolicy(-30.2, -20.6), 'Cost-saving process redesign');
    assert.equal(classifyPolicy(-0.02, 1.0), 'Zero-gain vanity addition');
    assert.equal(classifyPolicy(36.6, 11.8), 'Trade-off');
  });

  it('computes positive delayReductionPer10k for bottleneck levers and null for cost-saving policies', () => {
    const er = DATA.industries.find((i) => i.id === 'emergency');
    const base = er.policies.find((p) => p.is_baseline);
    const bay = er.policies.find((p) => p.policy === 'Add one bay at Treatment bays');
    const intake = er.policies.find((p) => p.policy === 'Add one desk at Intake');
    const transfer = er.policies.find((p) => p.policy === 'Earlier ward transfer');

    const bayLev = delayReductionPer10k(base, bay);
    const intakeLev = delayReductionPer10k(base, intake);
    const transferLev = delayReductionPer10k(base, transfer);

    assert.equal(bayLev.ratioDefined, true);
    assert.ok(bayLev.hoursPer10kCAD > 1000, 'Treatment bay leverage should be very high');
    assert.ok(intakeLev.hoursPer10kCAD < 5, 'Intake desk leverage should be near zero');
    assert.ok(bayLev.hoursPer10kCAD > intakeLev.hoursPer10kCAD * 100);
    assert.equal(transferLev.isCostSaving, true);
    assert.equal(transferLev.hoursPer10kCAD, null);
  });

  it('ranks policies with baseline at rank 0 and non-baseline ordered by critical wait', () => {
    for (const ind of DATA.industries) {
      const ranked = rankPolicies(ind.policies);
      assert.equal(ranked.length, 7);
      const nonBase = ranked.filter((p) => !p.is_baseline);
      for (let i = 1; i < nonBase.length; i++) {
        assert.ok(nonBase[i - 1].kpis.critical_wait_h.mean <= nonBase[i].kpis.critical_wait_h.mean + 1e-9);
      }
      assert.equal(ranked[ranked.length - 1].rank, 0);
    }
  });

  it('identifies true best vs. worst staffing levers in every industry', () => {
    const byId = Object.fromEntries(DATA.industries.map((i) => [i.id, industrySummary(i)]));
    assert.equal(byId.emergency.bestStaffing.policy, 'Add one bay at Treatment bays');
    assert.equal(byId.rail.bestStaffing.policy, 'Add one team at Classification');
    assert.equal(byId.fab.bestStaffing.policy, 'Add one tool at Patterning');
    assert.equal(byId.airline.bestStaffing.policy, 'Add one ground team at Central hub');
    assert.ok(byId.emergency.worstStaffing.policy !== byId.emergency.bestStaffing.policy);
  });
});

describe('Kingman / Goldratt bottleneck calculator', () => {
  it('exhibits convex queue wait explosion as rho approaches 1', () => {
    const r50 = kingmanWait({ lambdaPerHr: 3.0, serviceTimeMin: 10, servers: 1, ca: 1, cs: 1 });
    const r80 = kingmanWait({ lambdaPerHr: 4.8, serviceTimeMin: 10, servers: 1, ca: 1, cs: 1 });
    const r90 = kingmanWait({ lambdaPerHr: 5.4, serviceTimeMin: 10, servers: 1, ca: 1, cs: 1 });
    const r95 = kingmanWait({ lambdaPerHr: 5.7, serviceTimeMin: 10, servers: 1, ca: 1, cs: 1 });

    assert.ok(r50.wqMin < r80.wqMin);
    assert.ok(r80.wqMin < r90.wqMin);
    assert.ok(r90.wqMin < r95.wqMin);
    assert.ok(r95.wqMin / r50.wqMin > 15, 'wait at rho=0.95 should be >15x wait at rho=0.50');
    assert.ok(Math.abs(r50.wqMin - 10) < 0.01, 'M/M/1 rho=0.5, ts=10 should give Wq=10');
  });

  it('clamps utilization cleanly when saturated and never returns Infinity or NaN', () => {
    const sat = kingmanWait({ lambdaPerHr: 12, serviceTimeMin: 15, servers: 2, ca: 1.2, cs: 0.9 });
    assert.equal(sat.saturated, true);
    assert.equal(sat.rho, MAX_RHO);
    assert.ok(Number.isFinite(sat.wqMin));
    assert.ok(Number.isFinite(sat.totalStageMin));
  });

  it('shows adding 1 server at the bottleneck slashes far more wait than at a non-bottleneck', () => {
    for (const ind of DATA.industries) {
      const p = ind.kingman_preset;
      const cmp = compareTwoStageStaffing({
        lambdaPerHr: p.lambda_per_hr,
        bnServiceMin: p.bn_service_min,
        bnServers: p.bn_servers,
        nbServiceMin: p.nb_service_min,
        nbServers: p.nb_servers,
        ca: p.ca,
        cs: p.cs,
      });
      assert.ok(
        cmp.addBottleneck.deltaWqMin < cmp.addNonBottleneck.deltaWqMin * 5,
        `${ind.id}: bottleneck relief should dwarf non-bottleneck relief`
      );
      assert.ok(cmp.addBottleneck.deltaWqPct < -40);
      assert.ok(Math.abs(cmp.addNonBottleneck.deltaWqPct) < 5);
      assert.equal(hasNegZero(cmp), false);
    }
  });

  it('returns zero -0 and finite numbers under edge-case inputs', () => {
    assert.equal(Object.is(z0(-0), -0), false);
    assert.equal(Object.is(roundClean(-0.0001, 2), -0), false);
    assert.equal(z0(NaN), 0);
    assert.equal(z0(Infinity), 0);
    const zeroFlow = kingmanWait({ lambdaPerHr: 0, serviceTimeMin: 10, servers: 2, ca: 0, cs: 0 });
    assert.equal(zeroFlow.wqMin, 0);
    assert.equal(Object.is(zeroFlow.wqMin, -0), false);
    const cmpZero = compareTwoStageStaffing({
      lambdaPerHr: 0,
      bnServiceMin: 20,
      bnServers: 2,
      nbServiceMin: 10,
      nbServers: 2,
      ca: 1,
      cs: 1,
    });
    assert.equal(hasNegZero(cmpZero), false);
    assert.ok(Number.isFinite(cmpZero.addBottleneck.totalLeadMin));
  });
});
