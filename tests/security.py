"""Public synthetic data only. Check both the serializable snapshot and analysis."""

import json
import shutil
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

import collector
from collector import analyze, load, run_in_isolation


def boundary(browser, snapshot, forbidden=()):
    """Expose the real local UI to the sealed graph. Look in all expandable details."""
    ui = browser.new_page(offline=True, service_workers="block")
    page_errors = []
    ui.on("pageerror", lambda e: page_errors.append(e.name))
    ui.route(
        "**/*",
        lambda route: (
            route.fulfill(path=Path("extension") / urlsplit(route.request.url).path[1:])
            if urlsplit(route.request.url).path
            in ["/index.html", "/analyze.js", "/http.js", "/ui.js", "/style.css"]
            else route.abort()
        ),
    )
    ui.add_init_script(
        "window.chrome={scripting:{executeScript:async()=>[{result:"
        + json.dumps(snapshot)
        + "}]}}"
    )
    ui.goto("https://www.o2.cz/index.html#1")
    ui.wait_for_selector("nav button")
    panels = []
    for i in range(5):
        ui.locator("nav button").nth(i).click()
        ui.evaluate("()=>document.querySelectorAll('details').forEach(e=>e.open=true)")
        ui.wait_for_function(
            "()=>[...document.querySelectorAll('details')].every(e=>e.querySelector('pre'))"
        )
        value = ui.locator("body").text_content()
        panels.append(value)
        assert all(token not in value for token in forbidden)
        assert all(
            token not in value
            for token in ["PROBE", "TESTA", "TESTB", "777123456", "dXNlclBST0JF"]
        )
    assert not page_errors
    ui.context.close()
    return panels


def forbidden_reads(browser):
    """Fail on access, even if a later masking step removed the value."""
    page = load(
        browser,
        '<form><input value="PROBE"><textarea>PROBE</textarea><select><option selected>PROBE</option></select></form><h1>Test</h1>',
    )
    original = collector.script
    collector.script = (
        """(() => {
        let accesses=0;
        function deny(){accesses++;throw Error('forbidden');}
        for(const [target,key] of [[document,'cookie'],[window,'localStorage'],[window,'sessionStorage'],
          [window,'indexedDB'],[window,'fetch'],[window,'XMLHttpRequest'],
          [HTMLInputElement.prototype,'value'],[HTMLTextAreaElement.prototype,'value'],
          [HTMLSelectElement.prototype,'value']])
            Object.defineProperty(target,key,{get:deny});
        const data = """
        + original
        + """
        return {accesses,errors:data.errors,headings:data.headings.length};
    })()"""
    )
    try:
        assert run_in_isolation(page)() == {"accesses": 0, "errors": [], "headings": 1}
    finally:
        collector.script = original
        page.context.close()
    print("PASS N2 no storage, form value, cookie or network access")


def check(browser):
    failures = []

    def expect(name, condition):
        if not condition:
            failures.append(name)

    broken = [
        '{"access_token":"TESTA,TESTB", bad}',
        '{"password":"TESTA TESTB", bad}',
        '{"password":"TESTA;TESTB", bad}',
        r'{"password":"TESTA\" TESTB",bad}',
        r'{"pass\u0077ord":"TESTA TESTB",bad}',
    ]
    keys = [
        "user_token",
        "reset_token",
        "token[]",
        "jwt",
        "sid",
        "PHPSESSID",
        "sig",
        "clientSecret",
        "access%255Ftoken",
        "token%5Bfoo%5D",
        "auth-token",
        "x-amz-signature",
        "TokenId",
        "refreshToken",
        "session_id",
    ]
    urls = [
        "/?" + k + "=PROBE" + str(i) + "&" + k + "=PROBEagain"
        for i, k in enumerate(keys)
    ] + [
        "/reset/PROBEpath/PROBEtail",
        "/%72eset/PROBEencoded",
        "/login#jwt=PROBEhash",
        "/#/reset/PROBEreset",
        "/?next=%2Freset%2FPROBEinside",
        "/?u=x%40test.cz",
        "/?access_token=A%26PROBEtail",
        "/?%2573id=PROBEenc",
        "/?token=AB,PROBE",
        "/?auth=PROBEa;PROBEb",
        "https://PROBEusr:PROBEpwd@www.o2.cz/foo",
        "sms:+421905123456",
        "https://wa.me/421905123456",
        "tel:+420777123456",
        "/?a=1&reset_token=PROBErepeat&public=ok#token=PROBE2",
        "/?token%3DPROBEbad",
        "/?j=%7B%22jwt%22%3A%22PROBE%22%7D",
    ]
    texts = [
        "Authorization: Basic dXNlclBST0JF",
        "Authorization: Bearer PROBEdata",
        "password: abc,PROBE",
        "Heslo: PROBE",
        "password: abc; PROBE",
        r"{\"password\":\"PROBE\",\"name\":\"demo\"}",
        r'{"pass\u0077ord":"PROBE"}',
        "Bearer PROBE",
        "user_token=PROBE",
        "+421905123456",
        "sms:+421905123456",
        "wa.me/421905123456",
        "777 12 34 56",
        "777/123456",
        "777\u202f123\u202f456",
        "Rodné číslo 900101/1234",
        "Číslo karty 4111 1111 1111 1111",
        "CZ65 0800 0000 1920 0014 5399",
        "IBAN CZ6508000000192000145399",
        "https://www.o2.cz/reset/PROBE",
        "a@sample.invalid",
    ]
    doc = "".join(
        '<script type="application/ld+json">' + v + "</script>" for v in broken
    )
    doc += "".join('<a href="' + u + '">Link</a>' for u in urls)
    doc += "".join("<p>" + t + "</p>" for t in texts)
    doc += """
    <meta name="description" content="Heslo: PROBE">
    <img alt="password: abc,PROBE" src="/reset/PROBE">
    <span itemprop="user_token">PROBEmicro</span>
    <div style="background-image:url('/reset/PROBE')"></div>
    <input value="PROBE"><textarea>PROBE</textarea>
    <div data-private>PROBE</div>
    <script type="application/ld+json">{"@type":"Offer","password":"PROBE\\\" PROBE","price":299,"phone":420777123456}</script>
    """
    page = load(browser, doc, "?u=a%40b.cz")
    collect = run_in_isolation(page)
    d = collect()
    boundary(browser, d)
    expect(
        "N1 invalid source discarded with diagnostic",
        all(b.get("diagnostic") and not b["raw"] for b in d["blocks"][: len(broken)]),
    )
    for stage, result in [("snapshot", d), ("analysis", analyze(d))]:
        wire = json.dumps(result, ensure_ascii=False)
        for value in [
            "TESTA",
            "TESTB",
            "PROBE",
            "dXNlclBST0JF",
            "421905123456",
            "777 12 34 56",
            "777/123456",
            "777\u202f123\u202f456",
            "777123456",
            "900101/1234",
            "4111 1111 1111 1111",
            "0800 0000 1920",
            "080000001920",
            "sample.invalid",
            "a%40b.cz",
        ]:
            expect(f"N1/2 {stage} marker {value[:4]}", value not in wire)
    for i, link in enumerate(d["links"]):
        expect(f"N2 URL {i}", link["private"] and "PROBE" not in str(link))
    expect(
        "N11 distinct address scope",
        d["links"][0]["addressId"] != collect()["links"][0]["addressId"],
    )
    page.close()
    safe = {
        "@type": "Offer",
        "name": "Komfort",
        "promo-code": 2026,
        "price": 199,
        "sku": "777123456",
    }
    doc = (
        """
      <title>Oneplay</title><meta name="description" content="Oneplay">
      <h1>Komfort</h1><h2>Oneplay</h2>
      <a href="?code=Komfort">A</a><a href="?code=Oneplay">B</a>
      <a href="?code=in-viewport">C</a>
      <a href="https://vimeo.com/777123456">Video</a>
      <a href="https://apps.apple.com/cz/app/id777123456">App</a>
      <a href="/Oneplay">Zde</a>
      <img src="/assets/777123456.png">
      <p>SKU 777123456</p><p itemprop="sku">777123456</p><p>499 599 699 Kč</p>
      <script type="application/ld+json">"""
        + json.dumps(safe)
        + "</script>"
    )
    page = load(browser, doc, "?u=a%40b.cz")
    d = analyze(run_in_isolation(page)())
    expect("N3 products", [h["text"] for h in d["headings"]] == ["Komfort", "Oneplay"])
    expect("N3 title and description", all(x["value"] == "Oneplay" for x in d["meta"]))
    expect("N3 state", d["headings"][0]["visibility"]["state"] == "in-viewport")
    block = next(b for b in d["blocks"] if b["kind"] == "JSON-LD")
    expect("N3 typed JSON", bool(block["offers"]) and json.loads(block["raw"]) == safe)
    expect(
        "N3 URL origin",
        d["url"].startswith("https://fixture.invalid/")
        and d["links"][-1]["kind"] == "Interní",
    )
    expect("N3 other URL", d["links"][-1]["raw"] == "/Oneplay")
    expect("N3 asset links", all("777123456" in row["url"] for row in d["links"][3:5]))
    expect("N3 image ID", "777123456.png" in d["images"][0]["url"])
    expect("N3 numeric price", d["priceSources"][0]["amount"] == "499599699")
    expect(
        "N3 price reference",
        next(t for t in d["visible"] if t["priceRefs"])["priceRefs"][0]["amount"]
        == "499599699",
    )
    for expected in ["SKU 777123456", "499 599 699 Kč", "777123456"]:
        expect("N3 " + expected, any(t["value"] == expected for t in d["visible"]))
    page.close()
    if failures:
        raise AssertionError(failures)
    print(
        "PASS N1–3, N11",
        len(broken),
        "malformed blocks,",
        len(urls),
        "URLs,",
        len(texts),
        "texts, negative controls",
    )


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
        forbidden_reads(browser)
        check(browser)
        browser.close()
