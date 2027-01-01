"""Build the separately named test ZIPs of the new core. Verify every byte."""

import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

files = [
    "manifest.json",
    "worker.js",
    "index.html",
    "ui.js",
    "inspector.js",
    "watch.js",
    "signals.js",
    "collect.js",
    "THIRD-PARTY.txt",
]
packages = {
    "extension-core": ["activeTab", "scripting"],
    "extension-previews": ["activeTab", "scripting", "debugger"],
}
for folder, permissions in packages.items():
    root = Path(folder)
    manifest = json.loads((root / "manifest.json").read_text())
    assert manifest["manifest_version"] == 3
    assert manifest["permissions"] == permissions
    assert not {"host_permissions", "optional_permissions", "optional_host_permissions", "content_scripts", "web_accessible_resources"} & set(manifest)
    assert {p.name for p in root.iterdir()} == set(files)
    # The Collector is the one that was distributed, and the old analysis is not inside.
    assert (root / "collect.js").read_bytes() == Path("extension/collect.js").read_bytes()
    for name in files:
        text = (root / name).read_text()
        assert "interface/examples" not in text and "analyze.js" not in text, name
        # Both packages run the same code. Only the manifest differs.
        if name != "manifest.json":
            assert (root / name).read_bytes() == (Path("extension-core") / name).read_bytes(), name
    dest = Path(f"AXO-{manifest['version_name']}.zip")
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
    digest = hashlib.sha256(dest.read_bytes()).hexdigest()
    Path(str(dest) + ".sha256").write_text(f"{digest}  {dest.name}\n")
    print(dest, "verified", len(files), "files", digest)
