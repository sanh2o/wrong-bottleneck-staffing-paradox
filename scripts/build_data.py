#!/usr/bin/env python3
"""Aggregate Industry-study.csv into compact web/data/industries.json.

Reads exclusively via Path.home() so no local home path is hardcoded.
"""
from __future__ import annotations

import csv
import json
from collections import defaultdict
from pathlib import Path

SOURCE_CSV = Path.home() / "projects/OperationsStudio/main/industries/Industry-study.csv"
OUT_JSON = Path(__file__).resolve().parent.parent / "web" / "data" / "industries.json"

BASELINE_POLICY = "Standard process"

NUMERIC_KPIS = [
    "on_time_pct",
    "late_count",
    "critical_wait_h",
    "p95_cycle_min",
    "resource_cost_CAD",
    "late_value_CAD",
    "peak_tasks_waiting",
    "last_completion_min",
    "result",
]

INDUSTRY_META = {
    "emergency": {
        "label": "Emergency Department",
        "short": "ER Care",
        "scenario": "Riverbend ED (administrative flow)",
        "bottleneck_stage": "Treatment bays",
        "primary_lever_note": "Adding one treatment bay cuts critical wait by 10.0% (+0.2% cost). Earlier ward transfer cuts wait 30.2% and cost 20.6% (ward capacity outside stream omitted).",
        "kingman_preset": {
            "lambda_per_hr": 5.4,
            "bn_label": "Treatment bays",
            "bn_service_min": 52,
            "bn_servers": 5,
            "nb_label": "Intake desk",
            "nb_service_min": 14,
            "nb_servers": 3,
            "ca": 1.15,
            "cs": 0.95,
        },
    },
    "rail": {
        "label": "Rail Classification Yard",
        "short": "Rail Yard",
        "scenario": "Juniper Junction",
        "bottleneck_stage": "Classification",
        "primary_lever_note": "Adding one classification team slashes wait 31.2% and cuts shift cost 8.4% because jobs finish earlier. Pre-sorting cuts wait 34.8% and missed connections 73.0%.",
        "kingman_preset": {
            "lambda_per_hr": 3.8,
            "bn_label": "Classification crew",
            "bn_service_min": 44,
            "bn_servers": 3,
            "nb_label": "Release clerk",
            "nb_service_min": 16,
            "nb_servers": 3,
            "ca": 1.10,
            "cs": 0.90,
        },
    },
    "fab": {
        "label": "Semiconductor Fab",
        "short": "Semi Fab",
        "scenario": "Violet Ridge (short segment)",
        "bottleneck_stage": "Patterning",
        "primary_lever_note": "Adding one patterning tool cuts late lots nearly in half (5.20 → 2.62). Extra inspection boosts die yield (86.3% → 91.9%) but explodes late lots (5.20 → 31.24).",
        "kingman_preset": {
            "lambda_per_hr": 4.6,
            "bn_label": "Patterning tool",
            "bn_service_min": 36,
            "bn_servers": 3,
            "nb_label": "Lot release port",
            "nb_service_min": 12,
            "nb_servers": 2,
            "ca": 0.85,
            "cs": 0.70,
        },
    },
    "airline": {
        "label": "Hub-and-Spoke Airline",
        "short": "Airline",
        "scenario": "Meridian Air",
        "bottleneck_stage": "Central hub",
        "primary_lever_note": "Adding a ground team at the Central hub cuts wait 21.1% (4× more than any spoke). Padding the hub turn boosts on-time % (39.7% → 60.6%) while leaving actual wait unchanged.",
        "kingman_preset": {
            "lambda_per_hr": 4.9,
            "bn_label": "Central hub team",
            "bn_service_min": 34,
            "bn_servers": 3,
            "nb_label": "Spoke ground team",
            "nb_service_min": 18,
            "nb_servers": 3,
            "ca": 1.05,
            "cs": 0.85,
        },
    },
}

INDUSTRY_ORDER = ["emergency", "rail", "fab", "airline"]


def r4(x: float) -> float:
    v = round(float(x), 4)
    return 0.0 if v == 0 else v


def r2(x: float) -> float:
    v = round(float(x), 2)
    return 0.0 if v == 0 else v


def stats(vals: list[float]) -> dict[str, float]:
    return {
        "mean": r4(sum(vals) / len(vals)),
        "min": r4(min(vals)),
        "max": r4(max(vals)),
    }


def policy_kind(policy_name: str) -> str:
    if policy_name == BASELINE_POLICY:
        return "baseline"
    if policy_name.startswith("Add one "):
        return "staffing"
    return "process"


def main() -> None:
    if not SOURCE_CSV.is_file():
        raise FileNotFoundError(f"Missing source CSV: {SOURCE_CSV}")

    with SOURCE_CSV.open(encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))

    grouped: dict[tuple[str, str], list[dict[str, str]]] = defaultdict(list)
    policy_order: dict[str, list[str]] = defaultdict(list)

    for r in rows:
        key = (r["business"], r["policy"])
        if key not in grouped:
            policy_order[r["business"]].append(r["policy"])
        grouped[key].append(r)

    businesses = sorted(policy_order.keys(), key=lambda b: INDUSTRY_ORDER.index(b) if b in INDUSTRY_ORDER else 99)
    assert len(businesses) == 4, f"Expected 4 industries, got {len(businesses)}"

    industries_out = []
    total_policies = 0
    total_runs = 0

    for biz in businesses:
        pol_names = policy_order[biz]
        base_rows = grouped[(biz, BASELINE_POLICY)]
        base_means = {k: sum(float(r[k]) for r in base_rows) / len(base_rows) for k in NUMERIC_KPIS}
        measure = base_rows[0]["measure"]
        unit = base_rows[0]["unit"]
        journeys = int(base_rows[0]["journeys"])

        policies_out = []
        for pol in pol_names:
            rs = grouped[(biz, pol)]
            seeds = sorted({int(r["seed"]) for r in rs})
            kpis = {k: stats([float(r[k]) for r in rs]) for k in NUMERIC_KPIS}
            means = {k: sum(float(r[k]) for r in rs) / len(rs) for k in NUMERIC_KPIS}

            dw_h = means["critical_wait_h"] - base_means["critical_wait_h"]
            dw_pct = (dw_h / base_means["critical_wait_h"] * 100.0) if base_means["critical_wait_h"] else 0.0
            dc_cad = means["resource_cost_CAD"] - base_means["resource_cost_CAD"]
            dc_pct = (dc_cad / base_means["resource_cost_CAD"] * 100.0) if base_means["resource_cost_CAD"] else 0.0
            dr = means["result"] - base_means["result"]
            dr_pct = (dr / base_means["result"] * 100.0) if base_means["result"] else 0.0

            policies_out.append({
                "policy": pol,
                "business": biz,
                "kind": policy_kind(pol),
                "is_baseline": pol == BASELINE_POLICY,
                "change_at_s": int(rs[0]["change_at_s"]),
                "seed_count": len(seeds),
                "measure": measure,
                "unit": unit,
                "kpis": kpis,
                "delta_vs_baseline": {
                    "critical_wait_h": r4(dw_h),
                    "critical_wait_pct": r2(dw_pct),
                    "resource_cost_CAD": r2(dc_cad),
                    "resource_cost_pct": r2(dc_pct),
                    "on_time_pp": r2(means["on_time_pct"] - base_means["on_time_pct"]),
                    "late_count": r2(means["late_count"] - base_means["late_count"]),
                    "p95_cycle_min": r2(means["p95_cycle_min"] - base_means["p95_cycle_min"]),
                    "late_value_CAD": r2(means["late_value_CAD"] - base_means["late_value_CAD"]),
                    "peak_tasks_waiting": r2(means["peak_tasks_waiting"] - base_means["peak_tasks_waiting"]),
                    "last_completion_min": r2(means["last_completion_min"] - base_means["last_completion_min"]),
                    "result": r2(dr),
                    "result_pct": r2(dr_pct),
                },
            })
            total_policies += 1
            total_runs += len(rs)

        meta = INDUSTRY_META[biz]
        industries_out.append({
            "id": biz,
            "label": meta["label"],
            "short": meta["short"],
            "scenario": meta["scenario"],
            "bottleneck_stage": meta["bottleneck_stage"],
            "primary_lever_note": meta["primary_lever_note"],
            "journeys": journeys,
            "measure": measure,
            "unit": unit,
            "baseline_policy": BASELINE_POLICY,
            "seed_count": len(base_rows),
            "kingman_preset": meta["kingman_preset"],
            "policies": policies_out,
        })

    payload = {
        "schema_version": 1,
        "source_file": "Industry-study.csv",
        "baseline_policy": BASELINE_POLICY,
        "industry_count": len(industries_out),
        "policy_count": total_policies,
        "total_simulation_runs": total_runs,
        "seeds_per_policy": total_runs // total_policies if total_policies else 0,
        "currency": "CAD",
        "note": "Illustrative discrete-event industry workflow benchmarks using 50 paired random seeds per policy. All rates and values are illustrative CAD; ED is administrative flow only.",
        "industries": industries_out,
    }

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(payload, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8")
    kb = OUT_JSON.stat().st_size / 1024.0
    print(f"Wrote {OUT_JSON.name}: {len(industries_out)} industries, {total_policies} policies, {total_runs} runs ({kb:.1f} KB)")


if __name__ == "__main__":
    main()
