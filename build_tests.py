import re, json
d = open('src/docs.js').read()
ents = re.findall(r"\['([a-z0-9/_-]+)',\s*'[^']*',\s*(\[\[[^\]]*\]\]|\[\])\]", d)
tests = []
for p, params in ents:
    try:
        pairs = eval(params)
    except Exception:
        pairs = []
    kv = []
    for k, _desc in pairs:
        key = k.lower()
        if key in ('q', 'query'): v = 'tokyo'
        elif key == 'url': v = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
        elif key == 'text': v = 'The quick brown fox jumps over the lazy dog near the river bank at dawn.'
        elif key == 'prompt': v = 'a cat astronaut'
        elif key == 'id': v = 'test'
        elif key == 'to': v = 'fr'
        elif key == 'g': v = 'Action'
        elif key == 'season': v = 'SUMMER'
        elif key == 'year': v = '2025'
        elif key == 'name': v = 'water'
        elif key == 'job': v = 'x'
        else: v = '1'
        kv.append(f"{k}={v}")
    tests.append({"path": p, "qs": "&".join(kv)})
json.dump(tests, open('tests_full.json', 'w'))
print("tests:", len(tests))
