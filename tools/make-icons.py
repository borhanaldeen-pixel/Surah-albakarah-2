from playwright.sync_api import sync_playwright
html = lambda s, pad: f'''<style>@font-face{{font-family:H;src:url(data:font/woff2;base64,{b})}}body{{margin:0;width:{s}px;height:{s}px;background:#ff9900;display:grid;place-items:center}}
div{{width:{s-2*pad}px;height:{s-2*pad}px;border-radius:50%;background:#fdf3e1;border:{s//40}px solid #0b8c9c;box-sizing:border-box;display:grid;place-items:center;font:{(s-2*pad)//4}px H;direction:rtl}}</style><div>البَقَرَة</div>'''
import base64; b = base64.b64encode(open('fonts/hafs.18.woff2','rb').read()).decode()
with sync_playwright() as p:
    br = p.chromium.launch()
    for name, s, pad in [('icon-192', 192, 10), ('icon-512', 512, 28), ('icon-maskable', 512, 72)]:
        pg = br.new_page(viewport={'width': s, 'height': s}); pg.set_content(html(s, pad)); pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(200); pg.screenshot(path=f'images/{name}.png')
    br.close()
