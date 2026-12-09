import sys,json,base64,time
from playwright.sync_api import sync_playwright
BASE='http://127.0.0.1:3001'
pages=sys.argv[1].split(',')
w,h=int(sys.argv[2]),int(sys.argv[3])
sess={'access_token':'fake.jwt.token','refresh_token':'r','expires_at':4102444800,'expires_in':3600,'token_type':'bearer','user':{'id':'00000000-0000-4000-8000-000000000001','aud':'authenticated','role':'authenticated','email':'juyel@example.com'}}
val='base64-'+base64.urlsafe_b64encode(json.dumps(sess).encode()).decode().rstrip('=')
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1)
    ctx.add_cookies([{'name':'sb-127-auth-token','value':val,'url':BASE}])
    pg=ctx.new_page(); logs=[]
    pg.on('console',lambda m: logs.append(m.type+': '+m.text[:160]) if m.type in('error','warning') else None)
    for path in pages:
        name=(path.strip('/') or 'home').replace('/','_')
        t=time.time()
        try:
            pg.goto(BASE+path,wait_until='networkidle',timeout=150000)
            pg.wait_for_timeout(600)
            pg.screenshot(path=f'/tmp/shots/{name}_{w}.png',full_page=False)
            print('ok',path,round(time.time()-t),'s',pg.url.replace(BASE,''))
        except Exception as e:
            print('FAIL',path,str(e)[:120])
    print('\n'.join(logs[:12]))
    b.close()
