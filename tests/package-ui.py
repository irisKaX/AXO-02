"""Build the separately named test ZIP of the application. Verify every byte."""

import hashlib
import json
import re
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path("extension-ui")
core = ["inspector.js", "watch.js", "signals.js", "collect.js", "worker.js", "THIRD-PARTY.txt"]
manifest = json.loads((root / "manifest.json").read_text())
assert manifest["manifest_version"] == 3
assert manifest["permissions"] == ["activeTab", "scripting"]
assert not {"host_permissions", "optional_permissions", "optional_host_permissions", "content_scripts", "web_accessible_resources", "content_security_policy"} & set(manifest)
for name in core:
    assert (root / name).read_bytes() == (Path("extension-core") / name).read_bytes(), name
files = sorted(p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file())
assert all(re.fullmatch(r"[\w./-]+\.(js|json|css|html|svg|png|webp|woff|txt)", f) for f in files), files
own = [f for f in files if f.endswith((".js", ".css", ".html", ".svg")) and f not in core]
text = {f: (root / f).read_text() for f in own}
for name, body in text.items():
    assert "interface/examples" not in body and "sample.js" not in body, name
    # Fonts, icons and pictures are inside. Nothing is loaded from elsewhere.
    for address in re.findall(r"""(?:src|href)=["'](https?:[^"']+)|url\(["']?(https?:[^)"']+)|import[^;]*["'](https?:[^"']+)|fetch\(""", body):
        raise AssertionError((name, address))
# Every icon that the page asks for is there.
symbols = set(re.findall(r'<symbol id="([\w-]+)"', text["icons.svg"]))
used = set(re.findall(r"icons\.svg#([\w-]+)", text["index.html"])) | set(re.findall(r'\bicon\("([\w-]+)"', text["overview.js"] + text["source.js"]))
assert used <= symbols, used - symbols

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
