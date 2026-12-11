#!/usr/bin/env python3
"""Zoekt per zender het logo in de open collectie tv-logo/tv-logos (logo's voor
een donkere achtergrond), verkleint het en zet het in logos/. Schrijft js/logos.js
met zender-key -> bestand. Zenders zonder treffer houden het logo uit iptv-org.

Gebruik:
  git clone --depth 1 https://github.com/tv-logo/tv-logos /tmp/tv-logos
  python3 tools/build-logos.py /tmp/tv-logos
Vereist: Pillow (pip install pillow).
"""
import json, os, re, subprocess, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(sys.argv[1] if len(sys.argv) > 1 else '/tmp/tv-logos', 'countries')
OUT = os.path.join(ROOT, 'logos')
BOX = (176, 96)  # 2x het logovak in de app (64 x 40), met marge

# Landcode uit de iptv-org-ID -> map in tv-logos.
FOLDERS = {
    'nl': 'netherlands', 'uk': 'united-kingdom', 'gb': 'united-kingdom', 'us': 'united-states',
    'de': 'germany', 'fr': 'france', 'be': 'belgium', 'au': 'australia', 'ca': 'canada',
    'it': 'italy', 'es': 'spain', 'in': 'india', 'at': 'austria', 'ch': 'switzerland',
    'ie': 'ireland', 'pt': 'portugal', 'gr': 'greece', 'ro': 'romania', 'br': 'brazil',
    'mx': 'mexico', 'ae': 'united-arab-emirates', 'sg': 'singapore', 'il': 'israel',
    'tr': 'turkey', 'pl': 'poland', 'se': 'nordic', 'fi': 'nordic', 'dk': 'nordic', 'no': 'nordic',
    'hk': 'hong-kong', 'nz': 'new-zealand', 'za': 'south-africa', 'ph': 'philippines',
}
LIST_FOLDER = {'top': 'netherlands', 'nl': 'netherlands', 'uk': 'united-kingdom', 'us': 'united-states'}
# Zenders die in tv-logos onder een andere naam staan.
ALIASES = {
    'Scares by Shudder': 'shudder', 'Grit Xtra': 'grit', 'Bounce XL': 'bounce',
    'The Weather Channel': 'weatherchannel', 'World Channel': 'worldpbs', 'PBS Kids': 'pbskidsdoticon',
    'Bloomberg TV US': 'bloombergtelevision', 'Bloomberg TV Europe': 'bloombergtelevision',
    'Bloomberg Originals': 'bloombergtelevision', 'Bloomberg TV+': 'bloombergtelevision',
    'Al Jazeera English': 'aljazeera', 'Al Jazeera': 'aljazeera', 'ABC News Live 1': 'abcnewslive',
    'Lifetime Movies': 'lifetimemovies', 'Lifetime Movie Favorites': 'lifetimemovies',
}
GLOBAL = ['international', 'world-europe', 'world-middle-east', 'world-asia', 'world-africa', 'world-latin-america']

norm = lambda s: re.sub(r'[^a-z0-9]', '', s.lower().replace('&', 'and').replace('+', 'plus'))

def index():
    """map -> {genormaliseerde naam: (pad, liggend)}; liggende (hz) versies gaan voor."""
    idx = {}
    for folder in os.listdir(SRC):
        top = os.path.join(SRC, folder)
        if not os.path.isdir(top):
            continue
        m = idx.setdefault(folder, {})
        # Eerst de map zelf, daarna submappen (zoals united-states/hd).
        files = [(top, f) for f in sorted(os.listdir(top))]
        files += [(os.path.join(top, s), f) for s in sorted(os.listdir(top)) if os.path.isdir(os.path.join(top, s))
                  for f in sorted(os.listdir(os.path.join(top, s)))]
        for d, f in files:
            if not f.endswith('.png') or '-white' in f or '-light' in f:
                continue
            base = re.sub(r'-[a-z]{2,4}\.png$', '', f)  # landcode-achtervoegsel
            hz = base.endswith('-hz')
            base = re.sub(r'-hz$', '', base)
            k = norm(base)
            if k not in m or (hz and not m[k][1] and os.path.dirname(m[k][0]) == d):
                m[k] = (os.path.join(d, f), hz)
    return idx

def candidates(c):
    names = [c['name'], *c['aliases']]
    out = [ALIASES[c['name']]] if c['name'] in ALIASES else []
    base = (c['id'] or '').split('@')[0].split('.')[0]
    if base:
        names.append(re.sub(r'(?<=[a-z])(?=[A-Z])', ' ', base))
    for n in names:
        n = re.sub(r'\([^)]*\)|\[[^\]]*\]', '', n)
        for v in (n, re.sub(r'\b(hd|tv|channel|uk|us|nl)\b', '', n, flags=re.I)):
            k = norm(v)
            if len(k) >= 2 and k not in out:
                out.append(k)
    return out

def folders(c):
    order = []
    m = re.search(r'\.([a-z]{2})(@|$)', c['id'] or '')
    if c['list'] in LIST_FOLDER:
        order.append(LIST_FOLDER[c['list']])
    if m and m.group(1) in FOLDERS:
        order.append(FOLDERS[m.group(1)])
    return order + GLOBAL + ['*']

def main():
    chans = json.loads(subprocess.check_output(['node', os.path.join(ROOT, 'tools/list-channels.mjs')]))
    idx = index()
    os.makedirs(OUT, exist_ok=True)
    mapping, done, missing = {}, {}, []
    for c in chans:
        if c['key'] in mapping:
            continue
        hit = None
        for folder in folders(c):
            for k in candidates(c):
                # Laatste stap: alle landen, maar alleen bij lange, eenduidige namen.
                if folder == '*' and len(k) < 6:
                    continue
                pools = idx.values() if folder == '*' else [idx.get(folder, {})]
                pool = next((p for p in pools if k in p), None)
                if pool:
                    hit = pool[k][0]
                    break
            if hit:
                break
        if not hit:
            missing.append(f"{c['list']}: {c['name']}")
            continue
        name = os.path.basename(hit).replace('.png', '.webp')
        if hit not in done:
            im = Image.open(hit).convert('RGBA')
            bbox = im.getbbox()
            if bbox:
                im = im.crop(bbox)  # lege rand weg, zodat het logo het vak vult
            im.thumbnail(BOX, Image.LANCZOS)
            im.save(os.path.join(OUT, name), 'WEBP', quality=88, method=6)
            done[hit] = name
        mapping[c['key']] = 'logos/' + done[hit]
    with open(os.path.join(ROOT, 'js/logos.js'), 'w') as f:
        f.write('// Gegenereerd door tools/build-logos.py uit tv-logo/tv-logos (logo\'s voor een donkere achtergrond).\n')
        f.write('export default ' + json.dumps(mapping, indent=1, sort_keys=True) + ';\n')
    print(f'{len(mapping)} zenders met logo, {len(done)} bestanden, {len(missing)} zonder treffer')
    print('\n'.join(missing))

if __name__ == '__main__':
    main()
