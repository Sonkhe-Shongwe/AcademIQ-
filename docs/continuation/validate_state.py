"""Read-only local continuation checks. No network or dependencies."""
import argparse
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REQUIRED = set(["schema_version","schema_family","repository","checkpoint","product","phase","task","operation","authority","pending_runs","pending_operations","unpublished_custody","context","remaining_risks","framework"])
TASKS = {"READY", "PREPARED", "IN_PROGRESS", "VERIFYING", "PUBLISHED", "BLOCKED", "CLOSED"}
OPS = {"NONE", "PREPARED", "ISSUED", "UNKNOWN", "RECONCILED"}

def validate(s, root=ROOT):
    errors = []
    def check(ok, label):
        if not ok:
            errors.append(label)
    def ref(p):
        if not isinstance(p, str) or Path(p).is_absolute():
            errors.append("Invalid reference")
            return
        t = (root / p.split("#", 1)[0]).resolve()
        check(t.is_relative_to(root.resolve()) and t.is_file(), "Missing/escaping ref: " + p)
    if not isinstance(s, dict) or set(s) != REQUIRED:
        return ["Invalid state fields"]
    try:
        check(s["schema_version"] == 2 and s["schema_family"] == "academiq-pilotodin-continuation", "Unsupported schema")
        check(s["repository"]["name"] == "Sonkhe-Shongwe/AcademIQ-" and s["repository"]["branch"] == "main", "Repository mismatch")
        c = s["checkpoint"]
        check(c["state"] in OPS - {"NONE"}, "Invalid checkpoint state")
        for key in ("parent_sha", "previous_snapshot_sha"):
            check(c[key] is None or bool(re.fullmatch(r"[0-9a-f]{40}", c[key])), "Invalid SHA: " + key)
        ref(c["receipt"])
        check(s["task"]["status"] in TASKS and s["operation"]["state"] in OPS, "Invalid lifecycle")
        if s["operation"]["state"] in {"PREPARED", "ISSUED", "UNKNOWN"}:
            check(all(s["operation"].get(k) for k in ("id", "expected_head", "scope", "recovery")), "Missing recovery metadata")
        for p in s["task"]["read"]:
            ref(p)
        for k, p in s["context"].items():
            if k != "reference":
                ref(p)
        a = s["phase"]["acceptance"]
        for prefix in ("foundation", "product"):
            n, total = a[prefix+"_passed"], a[prefix+"_total"]
            check(type(n) is int and n >= 0 and ((total is None and n == 0) or (type(total) is int and n <= total)), "Invalid acceptance count")
        if s["product"]["sha"] is None:
            check(not s["product"]["verification"] and a["product_passed"] == 0, "Unimplemented product has credit")
        if s["authority"]["hold"]["active"]:
            check(s["task"]["status"] in {"BLOCKED", "CLOSED"}, "Held task executable")
        check(all(isinstance(s[k], list) for k in ("pending_runs", "pending_operations")), "Invalid pending lists")
    except (KeyError, TypeError, ValueError, AttributeError) as e:
        errors.append("Malformed state: " + str(e))
    return errors

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--startup", action="store_true")
    a = p.parse_args()
    try:
        s = json.loads((ROOT / "CONTINUATION_STATE.json").read_text(encoding="utf-8"))
        errors = validate(s)
    except (OSError, ValueError) as e:
        errors = [str(e)]
    if errors:
        print(json.dumps({"valid": False, "errors": errors}, indent=2))
        return 1
    if a.startup:
        keys = ("repository", "checkpoint", "product", "phase", "task", "operation", "authority", "pending_runs", "pending_operations", "unpublished_custody", "remaining_risks", "framework")
        print(json.dumps({k:s[k] for k in keys}, indent=2))
    else:
        print(json.dumps({"valid": True, "scope": "Local structural checks only"}))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
