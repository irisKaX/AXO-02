"""N13 regression with a masked O2 info line. No external traffic."""

import runpy
import sys
from contextlib import redirect_stdout
from io import StringIO
from unittest.mock import patch
from urllib.error import HTTPError, URLError

from live import allowed, fetch, run
from playwright.sync_api import Page


def goto(page, url, **kwargs):
    page.context.set_offline(True)
    page.route(
        "**/*",
        lambda route: route.fulfill(
            status=200,
            content_type="text/html;charset=utf-8",
            body='<title>O2</title><h1>Internet 800 02 02 02</h1><a href="tel:+420800020202">800 020 202</a>',
        ),
    )
    return real(page, url, **kwargs)


real = Page.goto
with (
    patch.object(Page, "goto", goto),
    patch.object(sys, "argv", ["tests/live.py", "https://www.o2.cz/osobni/internet"]),
):
    out = StringIO()
    with redirect_stdout(out):
        try:
            runpy.run_path("tests/live.py", run_name="__main__")
        except SystemExit as result:
            assert not result.code
    assert "800020202" not in out.getvalue() and "PASS" in out.getvalue()
print("PASS N13 masked info line")


class Stub:
    def __init__(self):
        self.calls = []

    def open(self, request, timeout):
        self.calls.append(request.full_url)
        if request.full_url.endswith("/ok"):
            return "OK"
        path = request.full_url.rsplit("/", 1)[-1]
        destination = {
            "first": "/jump",
            "jump": "//example.org/no",
            "safe": "/ok",
            "loop": "/loop",
        }[path]
        raise HTTPError(request.full_url, 302, "", {"Location": destination}, None)


for invalid in [
    "https://o2.cz/a",
    "https://www.o2.cz.example.org/a",
    "https://www.o2.cz:444/a",
    "https://u@www.o2.cz/a",
    "file:///test",
    "https://example.org",
]:
    assert not allowed(invalid)
origin = "https://www.o2.cz"
for path, calls in [("/first", 2), ("/loop", 1)]:
    stub = Stub()
    try:
        fetch(origin + path, stub)
    except ValueError:
        pass
    else:
        raise AssertionError("an unapproved redirect was accepted")
    assert len(stub.calls) == calls and all(map(allowed, stub.calls))
assert fetch(origin + "/safe", Stub()) == "OK"
print("PASS N13 host and redirect controls")

# A failed tunnel must yield a bounded, safe result for every viewport.
with patch("live.build_opener") as fake:
    fake.return_value.open.side_effect = URLError("PRIVATE_DIAGNOSTIC")
    out = StringIO()
    with redirect_stdout(out):
        assert run([origin + "/osobni/internet"]) == 1
    assert out.getvalue().count("NEOVĚŘENO") == 2
    assert "PRIVATE_DIAGNOSTIC" not in out.getvalue()
    assert out.getvalue().count("URLError") == 2
print("PASS N13 unavailable response handling")
