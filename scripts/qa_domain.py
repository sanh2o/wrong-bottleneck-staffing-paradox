#!/usr/bin/env python3
"""Domain QA invariants and privacy/leak guardrails for wrong-bottleneck-staffing-paradox."""
from __future__ import annotations

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "web" / "data" / "industries.json"

# Split literals so this script never triggers its own or github_check's scanners
FORBIDDEN_WORDS = [
    "Apron" + "Sim",
    "Warehouse" + "Sim",
    "Front" + "Door",
    "Tera" + "India",
    "queue" + ".json",
    "github" + "_staging",
    "/home/" + "dev/",
]

PRIVATE_RE = re.compile(
    "|".join(re.escape(w) for w in FORBIDDEN_WORDS),
    re.IGNORECASE,
)

TEXT_SUFFIXES = {".html", ".js", ".mjs", ".css", ".json", ".md", ".csv", ".txt", ".py", ".sh"}


def check_data() -> dict:
    assert DATA.is_file(), f"Missing {DATA}"
    d = json.loads(DATA.read_text(encoding="utf-8"))
    assert d["industry_count"] == 4 and len(d["industries"]) == 4
    assert d["policy_count"] == 28
    assert d["total_simulation_runs"] == 1400
    assert d["seeds_per_policy"] == 50

    seen = set()
    for ind in d["industries"]:
        assert len(ind["policies"]) == 7, f"{ind['id']} should have 7 policies"
        baselines = [p for p in ind["policies"] if p["is_baseline"]]
        assert len(baselines) == 1, f"{ind['id']} must have exactly 1 baseline"
        base = baselines[0]
        assert base["policy"] == "Standard process"
        for k, v in base["delta_vs_baseline"].items():
            assert v == 0, f"{ind['id']} baseline delta {k} = {v}, expected 0"
        for p in ind["policies"]:
            key = (p["business"], p["policy"])
            assert key not in seen, f"Duplicate (business, policy): {key}"
            seen.add(key)
            assert p["seed_count"] == 50
            w = p["kpis"]["critical_wait_h"]
            assert w["min"] <= w["mean"] <= w["max"]
            assert 0 <= p["kpis"]["on_time_pct"]["mean"] <= 100
            assert p["kpis"]["resource_cost_CAD"]["mean"] > 0

    assert len(seen) == 28, f"Expected 28 unique (business, policy) pairs, got {len(seen)}"
    return d


def check_leaks() -> int:
    scanned = 0
    hits = []
    targets = [ROOT / "web", ROOT / "README.md", ROOT / "results"]
    for t in targets:
        if not t.exists():
            continue
        files = [t] if t.is_file() else [p for p in t.rglob("*") if p.is_file()]
        for fp in files:
            if fp.suffix.lower() not in TEXT_SUFFIXES:
                continue
            scanned += 1
            txt = fp.read_text(encoding="utf-8", errors="ignore")
            m = PRIVATE_RE.search(txt)
            if m:
                hits.append(f"{fp.relative_to(ROOT)}: matched forbidden token {m.group(0)!r}")

    assert not hits, "Forbidden terms detected:\n  " + "\n  ".join(hits)
    return scanned


def check_no_external_cdn() -> None:
    bad = []
    for html in (ROOT / "web").glob("*.html"):
        txt = html.read_text(encoding="utf-8")
        if re.search(r'(?:src|href)=["\']https?://(?!github\.com/)', txt, re.I):
            bad.append(f"{html.name}: external CDN/asset reference found")
    assert not bad, "External asset references detected:\n  " + "\n  ".join(bad)


def main() -> None:
    d = check_data()
    scanned = check_leaks()
    check_no_external_cdn()
    print(
        f"OK: {d['industry_count']} industries, {d['policy_count']} (business, policy) rows, "
        f"{d['total_simulation_runs']} runs, {scanned} public files clean (0 leaks, 0 external CDNs)"
    )


if __name__ == "__main__":
    main()
