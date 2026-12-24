"""Rebuild the desktop folder using a verified, unmodified Electron runtime."""
from pathlib import Path
import hashlib,sys,shutil,zipfile,json
here=Path(__file__).resolve().parent
root=here.parents[1]
version='45.8.1'
name=f'electron-v{version}-win32-x64.zip'
expected='79952d052efe63056a11e868b1261585222a2bad42591d92ee90e7c0e10d1178'
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def build(runtime,out):
    if sha(runtime)!=expected:raise ValueError('Invalid Electron runtime checksum')
    out.mkdir(parents=True,exist_ok=False)
    with zipfile.ZipFile(runtime) as z:
        for item in z.infolist():
            n=item.filename
            if n=='resources/default_app.asar' or item.is_dir():continue
            target=out/('NOVA GEAR.exe' if n=='electron.exe' else n)
            assert target.resolve().is_relative_to(out.resolve())
            target.parent.mkdir(exist_ok=True,parents=True)
            with z.open(item) as src,target.open('xb') as dst:shutil.copyfileobj(src,dst)
    app=out/'resources/app'
    app.mkdir(parents=True)
    for f in ['main.js','tabs.js','tabs.css','tabs.html','preload.js','policy.js','package.json','nova.png']:
        if f=='nova.png' and not (here/f).exists():continue
        shutil.copyfile(here/f,app/f)
    shutil.copyfile(here.parent/'webdrivers/drivers.json',app/'drivers.json')
    shutil.copyfile(root/'NOVA-设备联动.exe',app/'NOVA-设备联动.exe')
    for f in ('AJ159-NOTICE.txt','Basilisk-NOTICE.txt','three-LICENSE.txt'):
        shutil.copyfile(here.parent/'lib'/f,app/f)
    shutil.copyfile(root/'LICENSE',app/'LICENSE')
    shutil.copyfile(here/'README.md',out/'说明.md')
    assert sha(app/'NOVA-设备联动.exe')==sha(root/'NOVA-设备联动.exe')
    print('Packaged Electron',version,'and NOVA for Windows x64')
if __name__=='__main__':build(Path(sys.argv[1]),Path(sys.argv[2]))
