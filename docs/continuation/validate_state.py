"""Read-only Engineering-OS v2 continuation checks; standard library only."""
import argparse
import hashlib
import json
import re
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]

def check(value, rule, path="$"):
    errors = []
    types = {"object": dict, "array": list, "string": str, "integer": int, "boolean": bool, "null": type(None)}
    allowed = rule.get("type")
    if allowed is not None:
        allowed = allowed if isinstance(allowed, list) else [allowed]
        if not any(type(value) is types[t] for t in allowed):
            return [path + ": wrong type"]
    if "const" in rule and value != rule["const"]:
        errors.append(path + ": const mismatch")
    if "enum" in rule and value not in rule["enum"]:
        errors.append(path + ": enum mismatch")
    if isinstance(value, str):
        if len(value) < rule.get("minLength", 0):
            errors.append(path + ": too short")
        if "pattern" in rule and not re.search(rule["pattern"], value):
            errors.append(path + ": pattern mismatch")
    if type(value) is int and value < rule.get("minimum", value):
        errors.append(path + ": below minimum")
    if isinstance(value, list):
        if len(value) < rule.get("minItems", 0):
            errors.append(path + ": too few items")
        for i, v in enumerate(value):
            errors.extend(check(v, rule.get("items", {}), f"{path}[{i}]"))
    if isinstance(value, dict):
        for k in rule.get("required", []):
            if k not in value:
                errors.append(path + ": missing " + k)
        for k, v in value.items():
            sub = rule.get("properties", {}).get(k, rule.get("additionalProperties", {}))
            if sub is False:
                errors.append(path + ": unexpected " + k)
            elif isinstance(sub, dict):
                errors.extend(check(v, sub, path + "." + k))
    return errors

def validate(s, root=ROOT):
    schema = json.loads((root / "docs/continuation/state.schema.json").read_text(encoding="utf-8"))
    errors = check(s, schema)
    if errors:
        return errors
    digest = hashlib.sha256(json.dumps({k:v for k,v in s.items() if k!="integrity"}, sort_keys=True, separators=(",",":"), ensure_ascii=True).encode("utf-8")).hexdigest()
    if digest != s["integrity"]["canonicalSha256"]:
        errors.append("Integrity mismatch")
    ident = s["repositoryIdentity"]
    if (ident["id"], ident["remoteUrl"], ident["defaultBranch"], ident["visibility"]) != ("academiq-1489848071", "https://github.com/Sonkhe-Shongwe/AcademIQ-.git", "main", "public"):
        errors.append("Repository identity mismatch")
    refs = s["requirementsAndAcceptance"]["specRefs"] + [s["requirementsAndAcceptance"]["acceptanceCriteriaRef"], s["architectureAndDecisions"]["architectureRef"], s["architectureAndDecisions"]["decisionRegisterRef"]] + [r["path"] for r in s["historicalContextRefs"]] + [r["path"] for r in s["artifacts"]] + s["existingGovernance"]["preservedFiles"]
    for p in filter(None, refs):
        target = (root / p.split("#",1)[0]).resolve()
        if Path(p).is_absolute() or not target.is_relative_to(root.resolve()) or not target.is_file():
            errors.append("Missing or escaping reference: " + p)
    matches = [p for p in s["phases"] if p["id"] == s["currentPhase"]["id"]]
    if len(matches) != 1 or matches[0]["status"] != s["currentPhase"]["status"] or s["activePackage"] not in matches[0]["packages"]:
        errors.append("Active phase/package mismatch")
    if s["verification"]["status"] == "passed" and s["verification"]["sourceRevision"]["sourceTreeSha256"] == "0"*64:
        errors.append("Pending digest cannot be passing evidence")
    return errors

def startup_summary(s):
    """Navigation only: never a substitute for reading applicable authority."""
    authorization = s["authorization"]
    package = authorization["nextAuthorizedPackage"]
    verification = s["verification"]
    return {
        "summaryOnly": True,
        "authorityNotice": "Read AGENTS.md and the pinned CONTINUATION_STATE.json, including all applicable prerequisites, before acting. This projection is not an execution grant or a live remote check.",
        **{k: s[k] for k in ("repositoryIdentity", "currentPhase", "activePackage", "branchOwnership", "blockers", "interruptedOperation", "nextAuthorizedAction")},
        "authorization": {
            "authorizedPhases": authorization["authorizedPhases"],
            "nextAuthorizedPackage": {k: v for k, v in package.items() if k != "prerequisites"},
            "approvalRequiredFor": authorization["approvalRequiredFor"],
            "prerequisiteCount": len(package["prerequisites"]),
            "prerequisitesRef": "CONTINUATION_STATE.json#/authorization/nextAuthorizedPackage/prerequisites",
        },
        "verification": {k: verification[k] for k in ("status", "evidenceSummary", "unexecutedChecks", "checkedCriteria") if k in verification},
        "stateDigest": s["integrity"]["canonicalSha256"],
    }

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--startup", action="store_true")
    modes.add_argument("--startup-summary", action="store_true", help="Compact navigation after full structural validation; read applicable authority separately")
    args = parser.parse_args()
    try:
        s = json.loads((ROOT / "CONTINUATION_STATE.json").read_text(encoding="utf-8"))
        errors = validate(s)
    except (OSError, ValueError, TypeError, KeyError) as e:
        errors = [str(e)]
    if errors:
        print(json.dumps({"valid": False, "errors": errors}, indent=2))
        return 1
    result = {"valid": True, "scope": "Structural, digest, identity and local reference checks only; no product credit"}
    if args.startup:
        result.update({k:s[k] for k in ("repositoryIdentity","currentPhase","activePackage","authorization","verification","blockers","interruptedOperation","nextAuthorizedAction")})
    elif args.startup_summary:
        result.update(startup_summary(s))
    print(json.dumps(result, indent=2))
    return 0
if __name__ == "__main__":
    raise SystemExit(main())
