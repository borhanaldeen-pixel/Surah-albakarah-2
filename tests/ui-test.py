#!/usr/bin/env python3
"""اختبار الواجهة على شاشة هاتف صغيرة (يتطلب Playwright): python3 tests/ui-test.py"""
import os, sys, json, threading, functools, http.server
from playwright.sync_api import sync_playwright
root = os.path.dirname(os.path.abspath(__file__)) + '/..'
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(H, directory=root))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{srv.server_port}/'
shots = sys.argv[1] if len(sys.argv) > 1 else None
data = json.load(open(root + '/data/baqarah.json', encoding='utf-8'))
fails = 0
def check(ok, msg):
    global fails
    print(('PASS ' if ok else 'FAIL ') + msg); fails += (not ok)
with sync_playwright() as p:
    br = p.chromium.launch()
    for w, h in [(320, 568), (390, 844), (820, 1180)]:
        ctx = br.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if shots else 1, has_touch=True)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
        pg.goto(base + 'reader.html'); pg.wait_for_selector('body.ready')
        dom = pg.eval_on_selector_all('.ayah', 'x => x.map(e => e.textContent)')
        check(dom == [a['t'] for a in data['ayahs']], f'{w}px: النص المعروض مطابق حرفياً لملف البيانات (286)')
        def overflow():
            return pg.evaluate('''() => { const b = document.querySelector('#book').getBoundingClientRect(); let n = 0;
              for (const e of document.querySelectorAll('.page')) if (e.offsetParent) for (const w of e.querySelectorAll('.w,.num')) { const r = w.getBoundingClientRect(); if (r.left < b.left - 1 || r.right > b.right + 1) n++; } return n; }''')
        check(overflow() == 0, f'{w}px: لا يخرج أي حرف عن حدود الصفحة')
        if shots: pg.screenshot(path=f'{shots}/reader-{w}.png')
        pg.click('#next'); pg.wait_for_timeout(400)
        check('٢' in pg.inner_text('#botPage'), f'{w}px: زر التالي')
        def menu(label): pg.click('#menuBtn'); pg.get_by_role('button', name=label, exact=True).click()
        menu('الإعدادات')
        pg.locator('select').first.select_option('pages')
        pg.locator('.field', has_text='حجم الخط').locator('input').fill('60')
        pg.click('.sheet .x'); pg.wait_for_timeout(300)
        check(overflow() == 0, f'{w}px: وضع الصفحات بأكبر خط دون خروج')
        menu('الإعدادات'); pg.locator('.field', has_text='حجم الخط').locator('input').fill('40'); pg.get_by_role('button', name='ليلي', exact=True).click()
        pg.click('.sheet .x'); pg.wait_for_timeout(300)
        if shots: pg.screenshot(path=f'{shots}/night-{w}.png')
        pg.click('#indexBtn'); pg.get_by_label('رقم الآية').fill('٢٥٥'); pg.get_by_role('button', name='انتقال', exact=True).click(); pg.wait_for_timeout(500)
        check('٩' in pg.inner_text('#botPage'), f'{w}px: الانتقال إلى الآية 255')
        pg.locator('.ayah[data-n="255"] .num').click()
        if shots: pg.screenshot(path=f'{shots}/menu-{w}.png')
        pg.get_by_role('button', name='تفسير الآية', exact=True).click(); pg.wait_for_function("document.querySelector('.tafsir').textContent.length > 100")
        check(True, f'{w}px: التفسير'); pg.click('.sheet .x')
        pg.locator('.ayah[data-n="255"] .num').click(); pg.get_by_role('button', name='إشارة مرجعية', exact=True).click()
        pg.locator('.ayah[data-n="255"] .num').click(); pg.get_by_role('button', name='ملاحظة', exact=True).click(); pg.locator('textarea').fill('<b>تجربة</b>'); pg.get_by_role('button', name='حفظ', exact=True).click()
        menu('البحث'); pg.get_by_role('searchbox').fill('الصيام'); check(pg.locator('.hit').count() >= 2, f'{w}px: البحث بكلمة'); pg.click('.sheet .x')
        menu('تمرير تلقائي'); y = pg.eval_on_selector('#scroller', 'e => e.scrollTop'); pg.wait_for_timeout(1200)
        check(pg.eval_on_selector('#scroller', 'e => e.scrollTop') > y, f'{w}px: التمرير التلقائي'); pg.click('#autoStop')
        menu('وضع التركيز'); check(not pg.is_visible('.bottom'), f'{w}px: وضع التركيز'); pg.click('#exitFocus')
        pg.click('#audioBtn'); check(pg.locator('.sheet select option').count() == 5, f'{w}px: لوحة التلاوة'); pg.click('.sheet .x')
        pg.wait_for_timeout(900); pg.reload(); pg.wait_for_selector('body.ready'); pg.wait_for_timeout(300)
        check(pg.locator('.ayah.marked[data-n="255"]').count() == 1 and '٩' in pg.inner_text('#botPage'), f'{w}px: حفظ الموضع والإشارة بعد إعادة التحميل')
        pg.click('.page.current .page-end button'); check(pg.locator('.sheet').count() == 1, f'{w}px: رسالة الاستراحة')
        pg.goto(base + 'home.html'); pg.wait_for_selector('.stats')
        if shots: pg.screenshot(path=f'{shots}/home-{w}.png')
        check(pg.evaluate('Object.keys(Store.data.read).length') >= 19, f'{w}px: إنجاز الصفحة محفوظ بعد المغادرة الفورية')
        for tab, text in [('stats', 'تقويم'), ('marks', 'الآية ٢٥٥'), ('notes', '<b>تجربة</b>'), ('more', 'العائلي')]:
            pg.goto(base + 'home.html#' + tab); pg.wait_for_timeout(200)
            check(text in pg.inner_text('#main'), f'{w}px: تبويب {tab}')
        with pg.expect_download() as d: pg.get_by_role('button', name='تصدير').click()
        f = d.value.path(); pg.locator('input[type=file]').set_input_files(f); pg.wait_for_timeout(1500)
        check(pg.evaluate('Object.keys(Store.data.marks).includes("255")'), f'{w}px: التصدير والاستيراد')
        pg.evaluate('navigator.serviceWorker.ready'); pg.wait_for_timeout(1000)
        ctx.set_offline(True); pg.goto(base + 'reader.html?a=1'); pg.wait_for_selector('body.ready')
        check(pg.locator('.ayah').count() == 286 and pg.evaluate('document.fonts.check("30px Hafs")'), f'{w}px: يعمل دون إنترنت بالخط المحلي')
        if shots: pg.screenshot(path=f'{shots}/start-{w}.png')
        check(not errs, f'{w}px: لا أخطاء {errs[:3]}')
        ctx.close()
    br.close()
srv.shutdown()
print('failures:', fails); sys.exit(1 if fails else 0)
