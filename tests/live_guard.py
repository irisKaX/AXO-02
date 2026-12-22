"""N13 regression with a masked O2 info line. No external traffic."""
from contextlib import redirect_stdout
from io import StringIO
import runpy
import sys
from unittest.mock import patch
from playwright.sync_api import Page

def goto(page,url,**kwargs):
    page.context.set_offline(True)
    page.route("**/*",lambda route:route.fulfill(status=200,content_type='text/html;charset=utf-8',
        body='<title>O2</title><h1>Internet</h1><a href="tel:+420800020202">800 020 202</a>'))
    return real(page,url,**kwargs)

real=Page.goto
with patch.object(Page,"goto",goto), patch.object(sys,"argv",["tests/live.py","https://www.o2.cz/osobni/internet"]):
    out=StringIO()
    with redirect_stdout(out):
        try:
            runpy.run_path("tests/live.py",run_name="__main__")
        except SystemExit as result:
            assert not result.code
    assert "800020202" not in out.getvalue() and "PASS" in out.getvalue()
print("PASS N13 masked info line")
