"""Unmodified ZIP in real Chrome: real service worker, action triggered over CDP, real pages.

  python -B tests/native.py https://www.o2.cz/osobni/oneplay ...
Prints counts only. Clicking the icon by hand and the permission dialog stay manual.
"""
import shutil
import sys
import tempfile
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright, expect
targets = sys.argv[1:]
with tempfile.TemporaryDirectory() as f, sync_playwright() as pw:
    ext = Path(f) / "ext"; ZipFile("AXO-1.1.6.zip").extractall(ext)
    ctx = pw.chromium.launch_persistent_context(Path(f) / "p", executable_path=shutil.which("chromium"), headless=True, locale="cs-CZ", 
        args=[f"--disable-extensions-except={ext}", f"--load-extension={ext}", "--enable-unsafe-extension-debugging"])
    w = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event("serviceworker", timeout=15000)
    print("manifest", w.evaluate("chrome.runtime.getManifest().version"), w.evaluate("chrome.runtime.getManifest().permissions"))
    b = ctx.browser
    print("chrome", b.version)
    cdp = b.new_browser_cdp_session()
    for url in targets:
        page = ctx.new_page(); page.goto(url, wait_until="load"); page.wait_for_timeout(4000); page.bring_to_front()
        ts = cdp.send("Target.getTargets", {"filter": [{"type": "tab"}]})["targetInfos"]; tid = [t for t in ts if t["url"] == page.url][0]["targetId"]
        with ctx.expect_page() as ev:
            cdp.send("Extensions.triggerAction", {"id": w.url.split("/")[2], "targetId": tid})
        ui = ev.value; expect(ui.locator("#status")).to_contain_text("Hotovo", timeout=30000)
        n = [x.inner_text().replace("\n", " ") for x in ui.locator("nav button").all()]
        tab = int(ui.url.split("#")[1])
        r = "async id=>(await chrome.scripting.executeScript({target:{tabId:id},files:['collect.js']}))[0].result"
        page.wait_for_timeout(1500); snap = w.evaluate(r, tab)
        assert snap["version"] == "1.1.6" and not snap["errors"]
        print("PASS", url, n, "cen", len(snap["priceSources"]))
    ctx.close()
