#!/usr/bin/env python3
"""اختبار آلي: python3 tests/verify-quran.py — يخرج برمز غير صفري عند أي اختلاف."""
import json, hashlib, re, unicodedata, os
os.chdir(os.path.dirname(os.path.abspath(__file__)) + '/..')
fails = 0
def check(ok, msg):
    global fails
    print(('PASS ' if ok else 'FAIL ') + msg); fails += (not ok)
src = [x for x in json.load(open('tests/source-hafsData_v18.json', encoding='utf-8-sig')) if int(x['sora']) == 2]
app = json.load(open('data/baqarah.json', encoding='utf-8'))
a = app['ayahs']
check(len(a) == 286, 'عدد الآيات 286')
check([x['n'] for x in a] == list(range(1, 287)), 'الترقيم متسلسل 1..286 دون حذف أو تكرار')
check(all(x['t'] == y['aya_text'] for x, y in zip(a, src)), 'تطابق حرفي (كل حرف وحركة) مع مصدر مجمع الملك فهد')
D = str.maketrans('٠١٢٣٤٥٦٧٨٩', '0123456789')
check(all(int(x['t'].split('\xa0')[-1].translate(D)) == x['n'] for x in a), 'رقم الآية داخل النص يطابق ترتيبها')
cover = [n for p in app['pages'] for n in range(p['from'], p['to'] + 1)]
check(len(app['pages']) == 10 and cover == list(range(1, 287)), 'الصفحات العشر تغطي 1..286 مرة واحدة وبالترتيب')
joined = '\n'.join(a[n - 1]['t'] for n in cover)
check(joined == '\n'.join(y['aya_text'] for y in src), 'سلامة النص بعد التقسيم')
check(hashlib.sha256(joined.encode()).hexdigest() == app['sha256'], 'بصمة SHA-256 مطابقة')
# مقارنة مع مصدر مستقل (هيكل الحروف، لاختلاف ترميز الرسم بين المصدرين)
if os.path.exists('tests/second-source.json'):
    o = json.load(open('tests/second-source.json', encoding='utf-8'))['verses']
    sk = lambda s: re.sub('[ءأإآٱاىيیئؤوۥۦ]', '', ''.join(c for c in s if unicodedata.category(c) == 'Lo' and c != 'ـ'))
    bad = [i + 1 for i, (x, y) in enumerate(zip(a, o)) if sk(x['t']) != sk(y['text'])]
    check(len(o) == 286 and not bad, f'هيكل الحروف يطابق مصدراً ثانياً (quran-json 3.1.2) {bad[:10]}')
else:
    check(False, 'المصدر الثاني مفقود')
sizes = [p['letters'] for p in app['pages']]
print('توازن الصفحات (حروف):', sizes)
raise SystemExit(1 if fails else 0)
