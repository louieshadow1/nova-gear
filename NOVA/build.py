"""Build from local JSON + GLB + WebP. Usage: python build.py"""
import base64, gzip, json, re, struct, sys
from pathlib import Path
D=Path(__file__).resolve().parent
# The embeddable Python distribution can omit the script directory from sys.path.
sys.path.insert(0, str(D))
from showroom.bundle import render as render_showroom
def load(name):return json.loads((D/name).read_bytes())
def code(name):return (D/name).read_text(encoding='utf8')
def b64(data):return base64.b64encode(data).decode()
devices=load('devices.json')
templates=load('templates.json')
showcases=load('showcases.json')
config=load('config.json')
files={}
assert len({d['id'] for d in devices})==len(devices)>0
# Only hardware devices need station bounds and atlas frames.
assert len(showcases)==1 and showcases[0]['id']=='show:mchose-a7-v2-pro'
for d in devices+showcases:
    exhibit=d in showcases
    key=d['id'].removeprefix('show:')
    assert re.fullmatch('[a-z0-9-]+',key) and d['template'] in templates and d['parts']
    if exhibit:
        assert set(d['assets'])=={'hero','front','thumb','model','detail','exploded','poster'}
        assert len(d['angles'])==len(d['stages'])==5 and len(d['views'])==len(d['gallery'])==4
        assert set(d['gallery']) <= set(d['assets']) and len(d['parts'])==11
    else:
        assert set(d['assets'])=={'hero','card','thumb','room','model','detail','exploded','front','desk','atlas','portraitAtlas'}
        assert len(d['stages'])==len(templates[d['template']]['angles'])==5 and len(d['views'])==3
        assert config['profiles'][key]['light'] in range(len(d.get('lights') or templates[d['template']]['lights'])) and config['profiles'][key]['speed'] in (.5,1,1.5)
    for field,uri in d['assets'].items():
        assert re.fullmatch(r'assets/'+key+r'/[a-z0-9-]+\.(webp|glb)',uri)
        raw=(D/uri).read_bytes()
        if field=='model':
            assert raw[:4]==b'glTF' and int.from_bytes(raw[8:12],'little')==len(raw)
            n=struct.unpack_from('<I',raw,12)[0]
            gl=json.loads(raw[20:20+n])
            assert gl['asset']['version']=='2.0' and gl['scenes'][gl.get('scene',0)]['nodes']==[0]
            assert set(gl['nodes'][0]['children'])==set(range(1,len(gl['nodes'])))
            nodes={x['name']:x for x in gl['nodes'][1:]}
            assert len(nodes)==len(d['parts'])==len(set(p['id'] for p in d['parts']))==len(gl['nodes'])-1
            assert all('uri' not in o for o in gl.get('images',[])+gl['buffers'])
            for i,p in enumerate(d['parts']):
                assert p['modelNode']=='part_'+(p['name'] if exhibit else p['id'])
                node=nodes[p['modelNode']]
                ex=node['extras']
                assert ex['partId']==p['id'] and ex['assemblyOrder']==i+1 and ex['explodeAxis'] in 'xyz'
                assert 'explodeDistance' in ex and ex['motion'] and len(ex['fitHull'])>=9
                assert gl['meshes'][node['mesh']]['primitives']
            files[uri]=b64(gzip.compress(raw,compresslevel=7,mtime=0))
        else:
            assert raw[8:12]==b'WEBP'
            files[uri]='data:image/webp;base64,'+b64(raw)
# Small alpha renders of the original 980 assembly, bundled with the other offline assets.
for part in next(d for d in devices if d['id']=='nautilus-980')['parts']:
    path='assets/nautilus-980/parts/'+part['id']+'.webp'
    raw=(D/path).read_bytes()
    assert raw[8:12]==b'WEBP'
    files[path]='data:image/webp;base64,'+b64(raw)
# The five mouse views share these local layers with the full-screen gallery.
gallery=D/'assets/basilisk-x/gallery'
media={**{k+'.webp':'webp' for k in ('launch','back','optics','grip','parts','usb')},
       'hyper-speed.png':'png','bluetooth.png':'png',
       'razer-basilisk-x-hyperspeed-logo.svg':'svg+xml','razer-ths-logo.svg':'svg+xml'}
for name,mime in media.items():
    f=gallery/name
    files[f.relative_to(D).as_posix()]='data:image/'+mime+';base64,'+b64(f.read_bytes())
# M800 variants share the same local node hierarchy and seat coordinates.
m800=next(d for d in devices if d['id']=='m800-pro')
assert len(m800['lights'])==4 and len(m800['parts'])==18
assert set(m800['transports'])=={'usb','radio','bluetooth'}
for name in ['poster.png','side.webp']+[k+'-dark.webp' for k in ('front','hero','side','thumb','card','atlas','portrait','desk','detail','exploded')]:
    f=D/'assets/m800-pro'/name
    raw=f.read_bytes()
    assert (raw.startswith(b'\x89PNG') if f.suffix=='.png' else raw[8:12]==b'WEBP')
    files[f.relative_to(D).as_posix()]='data:image/'+f.suffix[1:]+';base64,'+b64(raw)
interior=load('sets/layout.json')
scenes=interior['views']
assert set(scenes)=={'wide','portrait'}
for scene in scenes.values():
    boxes=scene['bounds']
    assert set(boxes)=={d['id'] for d in devices}
    assert all(0<x0<x1<1 and 0<y0<y1<1 for x0,y0,x1,y1 in boxes.values())
    assert boxes['a3-rosy'][2]<boxes['basilisk-x'][0]
def layers(spec):
    assert set(spec)==set(scenes)
    for view,meta in spec.items():
        uri=meta['uri']
        assert re.fullmatch(r'sets/'+view+r'/[a-z0-9-]+\.webp',uri)
        x,y,w,h=meta['box']
        assert 0<=x<x+w<=scenes[view]['width'] and 0<=y<y+h<=scenes[view]['height']
        raw=(D/uri).read_bytes()
        assert raw[8:12]==b'WEBP'
        files[uri]='data:image/webp;base64,'+b64(raw)
assert {i['id'] for i in interior['slots']} >= {'room','tower','speakers','monitor','keyboard','mouse','pad'}
assert len({i['id'] for i in interior['slots']})==len(interior['slots'])
for slot in interior['slots']:
    if slot.get('device'):assert any(d['id']==slot['device'] and d['template']==slot['id'] for d in devices)
    ids=[variant['id'] for variant in slot['choices']]
    assert slot['initial'] in ids and len(ids)==len(set(ids))
    for variant in slot['choices']:
        if variant['layers']:layers(variant['layers'])
        else:assert slot['id'] not in {'room','keyboard','mouse'}
layers(interior['backlight']['layers'])
sides=load('sets/sides.json')
for side in ['left','right']:
    for kind in ['mouse','keyboard']:
        extra={view:sides[view][side][kind] for view in scenes}
        layers(extra)
        for item in extra.values():
            x0,y0,x1,y1=item['bounds']
            assert 0<x0<x1<1 and 0<y0<y1<1
plates=load('sets/products.json')
assert all('lead' not in plates[v] for v in scenes)
for name in ('nautilus-980-main','nautilus-980-left','aj159-apex-main','aj159-apex-right','pad-right','dock','dock-right','m800-pro-main','m800-pro-middle','m800-pro-right','basilisk-x-middle'):
    layers({v:plates[v][name] for v in scenes})
    for v in scenes:
        x0,y0,x1,y1=plates[v][name]['bounds']
        assert 0<x0<x1<1 and 0<y0<y1<1
        if name.endswith('-main'):assert scenes[v]['bounds'][name[:-5]]==plates[v][name]['bounds']
for name in ('m800-pro-main','m800-pro-middle','m800-pro-right'):
    layers({v:dict(plates[v][name],uri=plates[v][name]['uri'].replace('.webp','-dark.webp')) for v in scenes})
docking=load('sets/docking.json')
for seat in ['main','right']:
    for prefix in ['parked-','motion-']:
        layers({v:docking[v][prefix+seat] for v in scenes})
    for v,items in docking.items():
        pose=items['parked-'+seat];track=items['motion-'+seat]
        assert pose['clearance']>0 and len(pose['lcd'])==4
        assert all(0<x<1 and 0<y<1 for x,y in pose['lcd'])
        x0,y0,x1,y1=pose['mouse']
        assert 0<x0<x1<1 and 0<y0<y1<1
        assert track['count']==24 and track['columns']==6
nk=dict(layout=load('src/nautilus-layout.json'),css=code('src/nautilus-panel.css')+code('src/nautilus-fit.css'),html=code('src/nautilus-panel.html'))
assert len({k['id'] for k in nk['layout']['keys']})==len(nk['layout']['keys'])==98
assert '<script' not in nk['html'] and 'id="board"' in nk['html']
# Fixed, reviewed destinations. Imported profiles never supply code or URLs.
web_drivers=load('webdrivers/drivers.json')
assert {key:spec['url'] for key,spec in web_drivers.items()}=={
    'a7':'https://control.openmouse.app/', 'k99':'https://letmedrive.cn/'}
for key in web_drivers:
    path='webdrivers/'+key+'.webp'
    raw=(D/path).read_bytes()
    assert raw[8:12]==b'WEBP'
    files[path]='data:image/webp;base64,'+b64(raw)
studio=render_showroom(files=files)
data=json.dumps(dict(studio=studio,cardExample=load('../examples/headset.nova.json'),deviceSchema=load('../docs/device.schema.json'),wallExample=load('../examples/desk.wall.json'),wallSchema=load('../docs/wall.schema.json'),webDrivers=web_drivers,nautilus=nk,devices=devices,showcases=showcases,templates=templates,config=config,scenes=scenes,interior=interior,sides=sides,plates=plates,docking=docking,files=files),separators=(',',':'),ensure_ascii=False).replace('<','\\u003c')
lib=code('lib/three.min.js')
if lib.startswith('console.warn('):lib='!'+lib.split('\n',1)[1]
modules=['basilisk-art','basilisk-front','basilisk-lab','aj159-plus','aj159-lab','rosy-driver','nautilus','m800','mchose']
css='\n'.join(code('src/'+name+'.css') for name in ['styles','charging']+modules+['a3r-panel','a3r-lighting','keyboards','atelier','linked-gear','webdrivers','showroom-link'])
html=code('src/index.html').replace('/*CSS*/',css).replace('/*DATA*/','window.NOVA='+data+';').replace('/*THREE*/','/*\n'+code('lib/three-LICENSE.txt')+'*/\n'+lib)
html=html.replace('/*APP*/','/*\n'+code('lib/AJ159-NOTICE.txt')+'*/\n'+'\n'.join(code('src/'+name+'.js') for name in ['lights','viewer','charging','station','connections','manager','gallery','linked-gear','wall','basilisk-spec','basilisk-protocol','basilisk-link','aj159-protocol','aj159-link','aj159-tools','a3r-panel','nautilus-panel','keyboards',*modules,'packs','pack-model','folders','pack-input','card-art','adapter-link','atelier','webdrivers','showroom-link','app']))
# Keep the project's notice in the standalone HTML and the Windows embedded page.
notice=(D.parent/'LICENSE').read_text(encoding='utf8')
if '*/' in notice or '</script' in notice.lower() or 'LicenseRef-MITNC-1.0' not in notice:
    raise ValueError('Check the project license before bundling the page')
html=html.replace('<script>', '<script>/*\n'+notice+'*/\n', 1)
assert notice in html
assert html.count('</script>')==3
target=D/'index.html'
target.write_text(html,encoding='utf8')
print('Built',target.name,target.stat().st_size,'bytes',len(devices),'devices +',len(showcases),'showcases')
