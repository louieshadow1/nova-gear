"""Run with Python 3.10+ from the repository root. No browser or network required."""
import base64
import gzip
import json
import re
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'NOVA'))
from showroom import bundle


class ShowroomTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Keep temporary output inside the ignored build directory.
        dist = ROOT / 'dist'
        dist.mkdir(exist_ok=True)
        cls.tmp = tempfile.TemporaryDirectory(dir=dist)
        cls.site = Path(cls.tmp.name) / 'showroom'
        cls.addClassCleanup(cls.tmp.cleanup)
        bundle.render(site=cls.site)
        catalog = (cls.site / 'catalog.js').read_text(encoding='utf-8')
        cls.items = json.loads(catalog.removeprefix('window.NOVA_CATALOG=').removesuffix(';'))

    def test_catalog_and_model_payloads(self):
        self.assertEqual(len(self.items), 7)
        self.assertEqual(sum(len(dev['en']) for dev in self.items), 80)
        self.assertEqual(sum(dev['type'] == 'keyboard' for dev in self.items), 3)
        for dev in self.items:
            with self.subTest(device=dev['id']):
                self.assertEqual(len(dev['zh']), len(dev['en']))
                self.assertTrue(all(dev['en'] + dev['zh']))
                model = ROOT / '设备包' / dev['kit'] / '外观' / (dev['kit'] + '.glb')
                compressed = self.site / 'models' / (dev['id'] + '.bin')
                self.assertEqual(gzip.decompress(compressed.read_bytes()), model.read_bytes())

    def test_only_public_assets(self):
        actual = {p.relative_to(self.site).as_posix() for p in self.site.rglob('*') if p.is_file()}
        expected = {'index.html', 'preview.jpg', 'mark.svg', '.nojekyll', 'catalog.js',
                    'stage.js', 'showroom.js', 'showroom.css', 'three.min.js',
                    'LICENSE.txt', 'three-LICENSE.txt'}
        for dev in self.items:
            expected.add('models/' + dev['id'] + '.bin')
            expected.update('art/' + name + '.webp' for name in bundle.pictures(dev))
        self.assertSetEqual(actual, expected)
        html = (self.site / 'index.html').read_text(encoding='utf-8')
        for name in re.findall(r'<(?:script|link|img) [^>]*?(?:href|src)="([^"]+)"', html):
            self.assertIn(name, actual)
        self.assertIn('LicenseRef-MITNC-1.0', (self.site / 'LICENSE.txt').read_text(encoding='utf-8'))
        self.assertIn('Copyright', (self.site / 'three-LICENSE.txt').read_text(encoding='utf-8'))

    def test_public_preview_links(self):
        source = bundle.source('index.html')
        root = 'https://show.example.org/nova-gear/'
        html = bundle.published_html(source, root.rstrip('/'))
        self.assertIn(f'<link rel="canonical" href="{root}">', html)
        self.assertIn(f'property="og:image" content="{root}preview.jpg"', html)
        self.assertIn(f'property="og:url" content="{root}"', html)
        self.assertIn('src="showroom.js"', html)
        for bad in ('http://example.org', 'file:///tmp', '//example.org', root + '?secret',
                    root + '#test', 'https://name@example.org/', 'https://ex ample.org'):
            with self.subTest(url=bad), self.assertRaises(ValueError):
                bundle.published_html(source, bad)
        with self.assertRaises(ValueError):
            bundle.render(public_url=root)

    def test_wall_presets(self):
        # Every studio has a matching standalone wall image for each set.
        for dev in self.items:
            with self.subTest(device=dev['id']):
                self.assertEqual(set(dev['sets']), {'nightfall', 'bloom', 'lava'})
                faces = set()
                for key, colors in dev['sets'].items():
                    self.assertEqual(len(colors), 3)
                    for color in colors:
                        self.assertRegex(color, r'^#[0-9a-f]{6}$')
                    face = self.site / 'art' / (dev['id'] + '-' + key + '.webp')
                    data = face.read_bytes()
                    self.assertEqual(data[:4], b'RIFF')
                    self.assertEqual(data[8:12], b'WEBP')
                    faces.add(data)
                self.assertEqual(len(faces), 3)

    def test_prevent_mixed_output(self):
        target = Path(self.tmp.name) / 'unrelated'
        target.mkdir()
        sentinel = target / 'private.json'
        sentinel.write_bytes(b'{}')
        with self.assertRaisesRegex(ValueError, 'Unexpected output entry'):
            bundle.render(site=target)
        self.assertEqual(list(target.iterdir()), [sentinel])
        self.assertEqual(sentinel.read_bytes(), b'{}')

    def test_standalone(self):
        html = bundle.render()
        self.assertIn('LicenseRef-MITNC-1.0', html)
        self.assertNotIn('<script src=', html)
        self.assertNotIn('href="showroom.css"', html)
        self.assertNotIn('src="preview.jpg"', html)
        self.assertNotIn('window.NOVA_EMBEDDED=true', html)
        self.assertIn('window.NOVA_ART=', html)
        encoded = html.split('window.NOVA_MODELS=', 1)[1].split(';', 1)[0]
        models = json.loads(encoded)
        self.assertEqual(set(models), {dev['id'] for dev in self.items})
        for key, data in models.items():
            self.assertEqual(base64.b64decode(data, validate=True),
                             (self.site / 'models' / (key + '.bin')).read_bytes())

    def test_embedded(self):
        files = {}
        for item in self.items:
            path = 'assets/' + item['id'] + '/model.glb'
            if (bundle.NOVA / path).exists():
                files[path] = 'already bundled'
        self.assertEqual(len(files), 6)
        html = bundle.render(files=files)
        self.assertIn('window.NOVA_EMBEDDED=true', html)
        self.assertNotIn('window.NOVA_MODELS=', html)
        self.assertNotIn('window.THREE=parent.THREE', html)
        self.assertEqual(len(files), 7)
        self.assertEqual(list(files.values()).count('already bundled'), 6)
        self.assertEqual(base64.b64decode(files['assets/k99-v2/model.glb']),
                         (self.site / 'models/k99-v2.bin').read_bytes())


if __name__ == '__main__':
    unittest.main()
