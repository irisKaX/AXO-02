"""Offline gate. Fail closed if a dependency, suite or packaged file is missing."""
import json
import shutil
import sys
import tempfile
import unittest
from pathlib import Path
from zipfile import ZipFile


def run():
    if not __debug__ or not shutil.which("chromium"):
        sys.exit("NEOVĚŘENO: vyžaduje Chromium a Python bez -O")
    try:
        import collector
        from boundaries import Boundaries
        from contracts import Contracts
    except ModuleNotFoundError as e:
        sys.exit(f"NEOVĚŘENO: chybí {e.name}")
    version = json.loads(Path("package.json").read_text())["version"]
    root = Path("extension")
    manifest = json.loads((root / "manifest.json").read_text())
    assert manifest["version"] == version
    if sys.argv[1:] == ["--zip"]:
        path = Path(f"AXO-{version}.zip")
        with tempfile.TemporaryDirectory() as folder, ZipFile(path) as archive:
            names = [p.name for p in root.iterdir()]
            assert sorted(archive.namelist()) == sorted(names)
            for name in names:
                file = Path(archive.extract(name, folder))
                assert file.read_bytes() == (root / name).read_bytes(), name
            collector.script = (Path(folder) / "collect.js").read_text()
            print(f"{path}: {len(names)} files match extension/", flush=True)
    elif sys.argv[1:]:
        sys.exit("usage: python tests/check.py [--zip]")
    assert f'version: "{version}"' in collector.script
    suite = unittest.TestSuite(map(
        unittest.defaultTestLoader.loadTestsFromTestCase, (Contracts, Boundaries)))
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    if not result.wasSuccessful():
        sys.exit(1)
    if not result.testsRun or result.skipped:
        sys.exit("NEOVĚŘENO: přeskočené kontroly")


if __name__ == "__main__":
    run()
