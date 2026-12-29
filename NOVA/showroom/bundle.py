"""Build NOVA's public static viewer or the offline viewer, using the same kits."""
import base64
import gzip
import json
import re
import struct
from html import escape
from pathlib import Path
from urllib.parse import urlsplit

HERE = Path(__file__).resolve().parent
NOVA = HERE.parent
ROOT = NOVA.parent


def encoded(raw):
    return base64.b64encode(raw).decode('ascii')


def compact(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c')


def source(name):
    return (HERE / name).read_text(encoding='utf-8')


def script(name, text):
    assert '</script' not in text.lower(), name
    return '<script>' + text + '</script>'


def pictures(item):
    suffixes = ['', '-face', '-thumb', '-open']
    if item.get('spread'):
        suffixes.append('-shut')
    suffixes.extend('-' + key for key in item['sets'])
    return [item['id'] + suffix for suffix in suffixes]


def check_output(site, catalog):
    """Refuse to mix user files with files destined for static hosting."""
    allowed = {'mark.svg', 'stage.js', 'showroom.css', 'showroom.js', 'preview.jpg',
               'catalog.js', 'three.min.js', 'LICENSE.txt', 'three-LICENSE.txt',
               'index.html', '.nojekyll', 'models', 'art'}
    for item in catalog:
        allowed.add('models/' + item['id'] + '.bin')
        allowed.update('art/' + art + '.webp' for art in pictures(item))
    if site.is_symlink() or site.resolve() != site.absolute():
        raise ValueError('Use a local showroom output directory')
    for entry in site.rglob('*'):
        if (entry.relative_to(site).as_posix() not in allowed or entry.is_symlink()
                or entry.resolve() != entry.absolute()):
            raise ValueError('Unexpected output entry. Move it out before building: ' + entry.name)


def validate_paint(item, gl, nodes):
    paint = item['paint']
    assert len(paint['groups']) == len(item['swatches']) == 3
    assert all(re.fullmatch('#[0-9a-f]{6}', color) for color in item['swatches'])
    parts = {node['extras']['partId']: node for node in nodes}
    eligible = {p['material'] for part in paint['parts']
                for p in gl['meshes'][parts[part]['mesh']]['primitives']
                if not p.get('extras', {}).get('detail')}
    slots = [i for group in paint['groups'] for i in group] + paint.get('ink', [])
    assert len(slots) == len(set(slots)) and set(slots) <= eligible, item['id']


def published_html(html, url):
    """Only the deployed copy needs absolute URLs for social previews."""
    parts = urlsplit(url)
    if (parts.scheme != 'https' or not parts.hostname or parts.username is not None
            or parts.query or parts.fragment or any(c.isspace() or c in '\\?#' for c in url)):
        raise ValueError('Use an HTTPS site root without credentials, query or fragment')
    root = escape(url.rstrip('/') + '/')
    return html.replace(
        '<meta property="og:image" content="preview.jpg">',
        f'<link rel="canonical" href="{root}">\n'
        f'  <meta property="og:url" content="{root}">\n'
        f'  <meta property="og:image" content="{root}preview.jpg">')


def render(*, site=None, files=None, public_url=None):
    """Return a standalone page, or emit the allowlisted public assets in site.

    If files is provided, only add the K99 to the offline app's model dictionary.
    No settings, bindings or device-control modules are included on the public site.
    """
    if site is not None and files is not None:
        raise ValueError('Choose a web or embedded build')
    html = source('index.html')
    if public_url is not None:
        if site is None:
            raise ValueError('A public URL requires a static site build')
        html = published_html(html, public_url)
    catalog = json.loads(source('catalog.json'))
    if not catalog or len({item['id'] for item in catalog}) != len(catalog):
        raise ValueError('Check the showroom model IDs')
    for item in catalog:
        sets = item['sets']
        if set(sets) != {'nightfall', 'bloom', 'lava'}:
            raise ValueError('Check the showroom wall color sets')
        if any(len(colors) != 3 or not all(re.fullmatch('#[0-9a-f]{6}', c) for c in colors)
               for colors in sets.values()):
            raise ValueError('Expected three RGB colors per wall set')
    if site is not None:
        check_output(site, catalog)
        (site / 'art').mkdir(parents=True, exist_ok=True)
        (site / 'models').mkdir(exist_ok=True)
    art = {}
    models = {}
    for item in catalog:
        key = item['id']
        assert re.fullmatch('[a-z0-9-]+', key)
        kit = item['kit']
        assert Path(kit).name == kit
        model = ROOT / '设备包' / kit / '外观' / (kit + '.glb')
        assert model.resolve().is_relative_to((ROOT / '设备包').resolve())
        with model.open('rb') as f:
            magic, version, size, length, kind = struct.unpack('<4sIII4s', f.read(20))
            assert (magic, version, size, kind) == (b'glTF', 2, model.stat().st_size, b'JSON')
            gl = json.loads(f.read(length))
        assert not any('uri' in ref for ref in gl.get('images', []) + gl['buffers'])
        nodes = [gl['nodes'][i] for i in gl['nodes'][0]['children']]
        assert len(nodes) == len(item['en'])
        validate_paint(item, gl, nodes)
        item['zh'] = [n['name'].removeprefix('part_') for n in nodes]
        path = 'assets/' + key + '/model.glb'
        if files is not None and path in files:
            # Built-in models carry the same geometry but use internal node names.
            internal = NOVA / path
            with internal.open('rb') as f:
                header = f.read(20)
                original = json.loads(f.read(struct.unpack_from('<I', header, 12)[0]))
            def part_ids(doc):
                return [doc['nodes'][i]['extras']['partId'] for i in doc['nodes'][0]['children']]
            assert part_ids(original) == part_ids(gl)
            assert [m['name'] for m in original['materials']] == [m['name'] for m in gl['materials']]
        else:
            compressed = gzip.compress(model.read_bytes(), compresslevel=6, mtime=0)
            if site is not None:
                (site / 'models' / (key+'.bin')).write_bytes(compressed)
            elif files is not None:
                files[path] = encoded(compressed)
            else:
                models[key] = encoded(compressed)
        for name in pictures(item):
            image = (HERE / 'art' / (name + '.webp')).read_bytes()
            assert image[8:12] == b'WEBP'
            if site is not None:
                (site / 'art' / (name + '.webp')).write_bytes(image)
            else:
                art[name] = 'data:image/webp;base64,' + encoded(image)
    data = 'window.NOVA_CATALOG=' + compact(catalog) + ';'
    license_text = (ROOT / 'LICENSE').read_text(encoding='utf-8')
    three = (NOVA / 'lib/three.min.js').read_text(encoding='utf-8')
    notice = (NOVA / 'lib/three-LICENSE.txt').read_text(encoding='utf-8')
    if site is not None:
        for name in ['mark.svg', 'stage.js', 'showroom.css', 'showroom.js', 'preview.jpg']:
            (site / name).write_bytes((HERE / name).read_bytes())
        for name, content in [('catalog.js', data), ('three.min.js', three),
                              ('LICENSE.txt', license_text), ('three-LICENSE.txt', notice),
                              ('index.html', html), ('.nojekyll', '')]:
            (site / name).write_bytes(content.encode('utf-8'))
        return
    html = html.replace('<img src="preview.jpg" alt="NOVA GEAR">', '')
    html = re.sub('  <meta property="og:image[^>]+>\\n', '', html)
    if files is not None:
        data += 'window.NOVA_EMBEDDED=true;'
        # Keep THREE in the iframe realm. It checks typed arrays with instanceof.
    else:
        data += 'window.NOVA_MODELS=' + compact(models) + ';'
    data += 'window.NOVA_ART=' + compact(art) + ';'
    html = html.replace('href="mark.svg"', 'href="data:image/svg+xml;base64,' + encoded((HERE/'mark.svg').read_bytes()) + '"')
    html = html.replace('<link rel="stylesheet" href="showroom.css">', '<style>'+source('showroom.css')+'</style>')
    for name, code in [('catalog.js', '/*\n'+license_text+'*/\n'+data),
                       ('three.min.js', '/*\n'+notice+'*/\n'+three),
                       ('stage.js', source('stage.js')), ('showroom.js', source('showroom.js'))]:
        html = html.replace('<script src="'+name+'"></script>', script(name, code))
    return html
