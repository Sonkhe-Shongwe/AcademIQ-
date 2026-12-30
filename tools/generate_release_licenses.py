"""Generate the shipped notices from the pinned release inputs without fetching dependencies."""
import argparse
import base64
import hashlib
import io
import json
import tarfile
import tomllib
import zipfile
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parent.parent
LOCAL = ROOT / ".academiq-local"
INPUTS = LOCAL / "release-licence-inputs"
NPM_CACHE = LOCAL / "npm-cache" / "_cacache" / "content-v2" / "sha512"
WIN_GRAPH = "34309709eb118c9c9d7720af8cc2b144fd904ef39ba41d75c891642104f0b4d0"
NODE_EXE = "ba93f9a70bd86fce3ebbb39ec758501458453467aa92a34a0a3602d1e3fc2b9c"
CUSTODY = "314b8b222f0ca1bd2a09ee3bdc8d2a1fce4dbd8f4ac760e077f1a98b3d224575"
VENDOR_BLOBS = {
    "node-v24.22.0-LICENSE.txt": "9cc3315dd388a004c225620b30c5806bba3151d5",
    "rust-1.99.1-LICENSE-MIT.txt": "a2070c4be7acd5316f8d0357ca3c12419a2f3c62",
    "rust-1.99.1-LICENSE-APACHE.txt": "1b5ec8b78e237b5c3b3d812a7c0a6589d0f7161d",
    "rust-1.99.1-COPYRIGHT.txt": "4dad74f234eaaaa3c311ca031216e16fc9c4e940",
}
NSIS_COPYING = "388357c1215ff403c5ebde3a5ecd273e68f8b79a579996775245d1ee65442aba"
PREFIXES = ("license", "licence", "notice", "copying", "copyright", "ofl")
PDF_VENDOR = ROOT / "src/portable/core/vendor/pdfjs-serverless"
PDF_ARCHIVE_INTEGRITY = "fvJQpnCxdzqN/t8jKUuogQOMMd7v3c3uAbDU/Lz1u6wkoP7lJWj2bEwNL4SccF8JSPG543UcXVuLBa4iLy1AlA=="
PDF_INPUTS = {
    "index.mjs": ("package/dist/index.mjs", "f942755f2e67a2113f7fe64162e9f0b570fe92599a3f0e0a395141c0f329c5af"),
    "pdfjs-rolldown-runtime.mjs": ("package/dist/pdfjs-rolldown-runtime.mjs", "8e71375d1edbaa32cd99f02e42e912893fe128fa59612354e80d0e526637b5e4"),
    "LICENSE.MIT": ("package/LICENSE", "4a57080b8ecdb3a53ec678828121849ce5df877a99b1ad8d50e165d8a2aded1b"),
    "LICENSE.PDFJS": ("package/dist/licenses/LICENSE_PDFJS", "0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594"),
}


def require(test, message):
    if not test:
        raise ValueError(message)


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def text(raw):
    lines = raw.decode("utf-8-sig").splitlines()
    return "\n".join(line.rstrip() for line in lines).rstrip() + "\n"


def block(title, members):
    return "\n" + "-" * 72 + "\n" + title + "\n" + "".join(
        "\n[" + name + "]\n" + text(data) for name, data in members
    )


def vendor(name):
    raw = (INPUTS / name).read_bytes()
    blob = hashlib.sha1(f"blob {len(raw)}\0".encode("ascii") + raw).hexdigest()
    require(blob == VENDOR_BLOBS[name], f"Changed upstream licence blob: {name}")
    return raw


def verify_pdf_vendor(archive_path=None):
    local = {name: (PDF_VENDOR / name).read_bytes() for name in PDF_INPUTS}
    for name, (_, expected) in PDF_INPUTS.items():
        require(digest(local[name]) == expected, f"Changed PDF reader distribution input: {name}")
    if archive_path is not None:
        raw = archive_path.read_bytes()
        pin = base64.b64decode(PDF_ARCHIVE_INTEGRITY, validate=True)
        require(hashlib.sha512(raw).digest() == pin, "PDF reader archive integrity mismatch")
        with tarfile.open(fileobj=io.BytesIO(raw), mode="r:gz") as archive:
            for name, (source, _) in PDF_INPUTS.items():
                extracted = archive.extractfile(source)
                require(extracted is not None and extracted.read() == local[name], f"PDF reader archive contents differ: {name}")


def frontend_notices(lock):
    packages = []
    for place, entry in sorted(lock["packages"].items()):
        if not place or entry.get("dev"):
            continue
        require(entry["resolved"].startswith("https://registry.npmjs.org/"), place)
        algorithm, value = entry["integrity"].split("-", 1)
        require(algorithm == "sha512", place)
        pin = base64.b64decode(value, validate=True).hex()
        archive = (NPM_CACHE / pin[:2] / pin[2:4] / pin[4:]).read_bytes()
        require(hashlib.sha512(archive).hexdigest() == pin, f"npm integrity mismatch: {place}")
        with tarfile.open(fileobj=io.BytesIO(archive), mode="r:gz") as tar:
            manifests = [member for member in tar.getmembers()
                         if member.isfile() and len(PurePosixPath(member.name).parts) == 2
                         and PurePosixPath(member.name).name == "package.json"]
            require(len(manifests) == 1, f"Missing or ambiguous npm package root: {place}")
            prefix = manifests[0].name.rsplit("/", 1)[0] + "/"
            meta = json.load(tar.extractfile(manifests[0]))
            require(meta["version"] == entry["version"], place)
            require(place.endswith("/node_modules/" + meta["name"]) or place == "node_modules/" + meta["name"], place)
            require(meta.get("license") == entry["license"], f"npm licence metadata mismatch: {place}")
            members = []
            for member in sorted(tar.getmembers(), key=lambda item: item.name):
                if member.isfile() and member.name.startswith(prefix) and member.name.rsplit("/", 1)[-1].lower().startswith(PREFIXES):
                    require(member.size <= 2_000_000, f"Oversized npm licence: {place}")
                    members.append((member.name.removeprefix(prefix), tar.extractfile(member).read()))
        require(members, f"No upstream licence text found: {place}")
        packages.append(block(f"npm {meta['name']}@{entry['version']} — {entry['license']}\n"
                              f"Archive: {entry['resolved']}\nIntegrity: {entry['integrity']}", members))
    require(len(packages) == 59, "Frontend lock changed. Review release attribution before regenerating.")
    return packages


def native_notices():
    review = (LOCAL / "p0-native/store/store-dependency-review.zip").read_bytes()
    require(digest(review) == WIN_GRAPH, "Changed native dependency review archive")
    with zipfile.ZipFile(io.BytesIO(review)) as archive:
        index = json.loads(archive.read("review-index.json"))
        lock = archive.read("Cargo.lock")
        require(digest(lock) == index["lockSha256"], "Changed Rust lock")
        packages = {(p["name"], p["version"]): p for p in tomllib.loads(lock.decode())["package"]}
        selected = index["packages"]
        require(index["target"] == "x86_64-pc-windows-msvc" and len(selected) == 20, "Changed native graph")
        result = []
        for entry in sorted(selected, key=lambda item: (item["name"], item["version"])):
            key = entry["name"], entry["version"]
            record = packages[key]
            require(record["checksum"] == entry["checksum"] and record["source"] == "registry+https://github.com/rust-lang/crates.io-index", f"Changed crate pin: {key}")
            slug = "-".join(key)
            members = []
            for name in sorted(entry["licenseFiles"]):
                data = archive.read(f"{slug}/{name}")
                require(digest(data) == entry["files"][name], f"Changed crate licence: {slug}/{name}")
                members.append((name, data))
            require(members, f"No native licence text: {slug}")
            result.append(block(f"Cargo {slug} — {entry['license']}\nRegistry archive SHA-256: {entry['checksum']}", members))
        return result, digest(lock)


def build():
    lock = (ROOT / "frontend/package-lock.json").read_bytes()
    native, rust_lock = native_notices()
    nsis = (LOCAL / "p0-native/tools/nsis-3.13-retry-002/extracted/nsis-3.13/COPYING").read_bytes()
    require(digest(nsis) == NSIS_COPYING, "Changed NSIS licence input")
    preact = (ROOT / "src/portable/workspace/PREACT-LICENSE.txt").read_bytes()
    header = (
        "AcademIQ v2.0.0 — Third-party licence texts\n"
        f"Frontend lock SHA-256: {digest(lock)}\n"
        f"Node win-x64 executable SHA-256: {NODE_EXE}\n"
        f"Custody worker executable SHA-256: {CUSTODY}\n"
        f"Custody worker reviewed Windows graph SHA-256: {WIN_GRAPH}\n"
        f"Custody worker Cargo.lock SHA-256: {rust_lock}\n"
        "The npm section covers the production graph. The Cargo section includes reviewed build dependencies.\n"
    )
    result = [header,
              block("Node.js v24.22.0 — https://github.com/nodejs/node/blob/v24.22.0/LICENSE",
                    [("LICENSE", vendor("node-v24.22.0-LICENSE.txt"))]),
              block("Rust runtime v1.99.1 — https://github.com/rust-lang/rust/tree/1.99.1",
                    [(name, vendor(f"rust-1.99.1-{name}.txt")) for name in ("COPYRIGHT", "LICENSE-MIT", "LICENSE-APACHE")]),
              block("NSIS 3.13 — https://nsis.sourceforge.io/License (zlib compression and nsExec)", [("COPYING", nsis)]),
              block("Preact 10.28.4 — retained workspace client", [("LICENSE", preact)]),
              *frontend_notices(json.loads(lock)), *native]
    return "".join(result).encode("utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify the tracked bundle without rewriting it")
    parser.add_argument("--pdf-archive", type=Path, help="compare vendored PDF files against this retained exact npm archive")
    args = parser.parse_args()
    output = ROOT / "THIRD_PARTY_LICENSES.txt"
    verify_pdf_vendor(args.pdf_archive)
    rendered = build()
    if args.check:
        require(output.read_bytes() == rendered, "Tracked licence bundle differs from pinned inputs")
    else:
        output.write_bytes(rendered)
    print(json.dumps({"npm": 59, "cargo": 20, "pdfVendoredInputs": len(PDF_INPUTS),
                      "pdfArchiveCompared": args.pdf_archive is not None, "bytes": len(rendered), "sha256": digest(rendered)}))
