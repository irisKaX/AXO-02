"""Build the installable ZIP from an explicit allowlist. Verify every byte."""

import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path("extension")
files = [
    "manifest.json",
    "worker.js",
    "collect.js",
    "analyze.js",
    "http.js",
    "index.html",
    "ui.js",
    "style.css",
    "THIRD-PARTY.txt",
]
manifest = json.loads((root / "manifest.json").read_text())
assert manifest["version"] == json.loads(Path("package.json").read_text())["version"]
assert manifest["manifest_version"] == 3
assert set(manifest["permissions"]) == {"activeTab", "scripting"}
assert set(manifest["optional_host_permissions"]) == {
    "http://www.o2.cz/*",
    "https://www.o2.cz/*",
}
assert {p.name for p in root.iterdir()} == set(files)
dest = Path(f"AXO-{manifest['version']}.zip")
with ZipFile(dest, "w") as archive:
    for name in files:
        info = ZipInfo(name)
        info.external_attr = 0o100644 << 16
        info.create_system = 3
        archive.writestr(info, (root / name).read_bytes(), compress_type=ZIP_DEFLATED)
with ZipFile(dest) as archive:
    assert archive.testzip() is None
    assert archive.namelist() == files
    for name in files:
        assert archive.read(name) == (root / name).read_bytes()
print(dest, "verified", len(files), "files")
