#!/usr/bin/env python3
"""اختبار منطق المشغل بملف صوتي صامت بديل (لا يختبر خوادم التلاوة نفسها)."""
import os, io, wave, threading, functools, http.server, sys
from playwright.sync_api import sync_playwright
root = os.path.dirname(os.path.abspath(__file__)) + '/..'
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=root))
threading.Thread(target=srv.serve_forever, daemon=True).start()
b = io.BytesIO()
with wave.open(b, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(8000); w.writeframes(b'\0\0' * 8000)
urls = []
with sync_playwright() as p:
    br = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    ctx = br.new_context(service_workers='block'); pg = ctx.new_page()
    def serve(r): urls.append(r.request.url.split('/')[-1]); r.fulfill(body=b.getvalue(), content_type='audio/wav')
    pg.route('https://everyayah.com/**', serve)
    pg.goto(f'http://127.0.0.1:{srv.server_port}/reader.html?a=1'); pg.wait_for_selector('body.ready')
    pg.click('#audioBtn'); pg.get_by_role('button', name='السورة كاملة', exact=True).click()
    said = False
    for _ in range(40):
        pg.wait_for_timeout(100); said = said or pg.locator('.w.said').count() > 0
    ok1 = urls[:3] == ['001001.mp3', '002001.mp3', '002002.mp3']
    pg.click('#plClose'); urls.clear()
    pg.click('#audioBtn'); n = pg.locator('.sheet input[type=number]')
    n.nth(1).fill('5'); n.nth(2).fill('6'); n.nth(3).fill('2'); pg.get_by_role('button', name='تشغيل', exact=True).click()
    pg.wait_for_timeout(6500)
    seq = pg.evaluate('document.querySelectorAll(".ayah.playing").length')
    br.close()
srv.shutdown()
print('PASS' if ok1 else 'FAIL', 'البسملة ثم الانتقال التلقائي')
print('PASS' if said else 'FAIL', 'تتبع الكلمات')
ok3 = set(urls) == {'002005.mp3', '002006.mp3'} and seq == 0
print('PASS' if ok3 else 'FAIL', 'تكرار مجموعة آيات ثم التوقف', urls)
sys.exit(0 if ok1 and said and ok3 else 1)
