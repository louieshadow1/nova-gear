"""Python 3.10+. One-shot NOVA folder adapter. Validates one new request,
writes a local JSON profile + receipt, then exits. No access to any hardware."""
from pathlib import Path
import json,time,re,uuid
here=Path(__file__).resolve().parent
manifest=json.loads((here/'nova-adapter.json').read_bytes())
def check(ok):
    if not ok:raise ValueError('Invalid request')
def apply(values):
    check(set(values)=={'volume','mute'})
    check(type(values['volume']) is int and 0<=values['volume']<=100)
    check(type(values['mute']) is bool)
    # Replace with a model-specific implementation in your independent driver.
    # This example writes only a simulated profile in this folder.
    save(here/'simulated-profile.json',values)
def save(file,data):
    tmp=here/(uuid.uuid4().hex+'.tmp')
    tmp.write_text(json.dumps(data,ensure_ascii=False),encoding='utf-8')
    tmp.replace(file)
def serve():
    started=time.time()
    print('Waiting up to 90 seconds for one new local request...',flush=True)
    while time.time()-started<90:
        for f in here.glob('nova-request-*.json'):
            m=re.fullmatch(r'nova-request-([a-f0-9-]{36})\.json',f.name)
            if not m or f.is_symlink():continue
            stat=f.stat()
            if stat.st_mtime<started or not 0<stat.st_size<131072:continue
            req=m[1];reply=here/('nova-reply-'+req+'.json')
            if reply.exists():continue
            success=False
            try:
                data=json.loads(f.read_bytes())
                check(data['requestId']==req)
                check(all(data[k]==manifest[k] for k in ['schemaVersion','deviceId','driver','version']))
                apply(data['values'])
                success=True
            except (ValueError,KeyError,TypeError):pass
            save(reply,dict(schemaVersion=1,deviceId=manifest['deviceId'],ok=success,requestId=req))
            print('Saved simulated profile' if success else 'Request rejected')
            return
    print('No new request')
if __name__=='__main__':serve()
