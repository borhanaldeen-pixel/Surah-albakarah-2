#!/usr/bin/env python3
"""يبني ملفات data/ من المصادر المعتمدة دون أي تعديل على النص القرآني."""
import json, hashlib, sys, os
SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/src'
raw = json.load(open('tests/source-hafsData_v18.json', encoding='utf-8-sig'))
rows = [x for x in raw if int(x['sora']) == 2]
assert [x['aya_no'] for x in rows] == list(range(1, 287))
bas = [x for x in raw if int(x['sora']) == 1 and x['aya_no'] == 1][0]

# التوازن حسب طول النص: عدد الحروف (دون الحركات)
import unicodedata
w = [sum(unicodedata.category(c) == 'Lo' for c in x['aya_text']) for x in rows]
pre = [0]
for v in w: pre.append(pre[-1] + v)
N, K, target = 286, 10, pre[-1] / 10
best = {(0, 0): (0, None)}
for k in range(1, K + 1):
    for j in range(k, N + 1):
        best[(k, j)] = min((best[(k-1, i)][0] + (pre[j]-pre[i]-target)**2, i)
                           for i in range(k-1, j) if (k-1, i) in best)
cuts = [N]
for k in range(K, 0, -1): cuts.append(best[(k, cuts[-1])][1])
cuts.reverse()
pages = [{'page': i+1, 'from': cuts[i]+1, 'to': cuts[i+1], 'letters': pre[cuts[i+1]]-pre[cuts[i]]} for i in range(K)]

data = {
  'surah': 2, 'name': 'البقرة', 'riwaya': 'حفص عن عاصم',
  'source': 'مجمع الملك فهد لطباعة المصحف الشريف — KFGQPC Uthmanic Hafs Data v18',
  'basmala': bas['aya_text'].rsplit('\xa0', 1)[0],
  'pages': pages,
  'ayahs': [{'n': x['aya_no'], 't': x['aya_text'], 's': x['aya_text_emlaey'], 'juz': x['jozz'], 'mp': int(x['page'])} for x in rows],
}
data['sha256'] = hashlib.sha256('\n'.join(a['t'] for a in data['ayahs']).encode()).hexdigest()
json.dump(data, open('data/baqarah.json', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))

for key, folder in [('muyassar', 'ar-tafsir-muyassar'), ('saadi', 'ar-tafseer-al-saddi')]:
    d = {}
    for n in range(1, 287):
        p = f'{SRC}/taf/tafsir/{folder}/2/{n}.json'
        if os.path.exists(p): d[n] = json.load(open(p, encoding='utf-8'))['text']
    json.dump(d, open(f'data/tafsir-{key}.json', 'w', encoding='utf-8'), ensure_ascii=False)
    print(key, len(d), 'missing', [n for n in range(1, 287) if n not in d])

for f in ['Alafasy_128kbps', 'Husary_64kbps', 'Minshawy_Murattal_128kbps', 'Abdul_Basit_Murattal_64kbps']:
    t = json.load(open(f'{SRC}/alz/{f}.json'))
    d = {x['ayah']: x['segments'] for x in t if x['surah'] == 2}
    json.dump(d, open(f'data/timing/{f}.json', 'w'), separators=(',', ':'))
for p in pages: print(p)
