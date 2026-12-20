from playwright.sync_api import sync_playwright
import json,os,shutil
from pathlib import Path
out=Path(os.environ.get('CLETRAN_EVIDENCE_DIR','/tmp/cletran-preview-evidence'));out.mkdir(parents=True,exist_ok=True)
res={'viewports':[],'journeys':[],'errors':[],'accessibility':[]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CLETRAN_CHROME') or shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox'])
 page=b.new_page(viewport={'width':1440,'height':1000})
 page.on('pageerror',lambda e:res['errors'].append(str(e)))
 page.on('response',lambda r:res['errors'].append(f'{r.status} {r.url}') if r.status>=400 else None)
 url='http://127.0.0.1:8765/design-preview/'
 page.goto(url);page.locator('h1').wait_for()
 def nav(h):page.evaluate('(h)=>location.hash=h',h);page.wait_for_timeout(80)
 def test(name,fn):
  try:fn();res['journeys'].append([name,'PASS'])
  except Exception as e:res['journeys'].append([name,'FAIL',str(e)]);page.screenshot(path=str(out/('failure-'+name.split(',')[0].replace(' ','-')+'.png')))
  finally:
   page.evaluate("()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close())")
   print('Journey',res['journeys'][-1],flush=True)
 def discovery():
  page.set_default_timeout(5000);page.locator('#global-search').fill('cable');page.locator('#search-form button').click();page.wait_for_timeout(100)
  assert page.locator('#result-count').inner_text().startswith('1')
  nav('shop?dept=Power');page.select_option('#sort','price-high')
  assert page.locator('.product-card h3').first.inner_text()=='Pocket power bank'
  page.locator('#compare-p-cable').check();page.locator('#compare-p-charger').check();nav('compare');assert page.locator('.comparison th').count()>2
 def device():
  nav('device');page.select_option('#dev-maker','Aster (fictional)');page.select_option('#dev-family','A Series');page.select_option('#dev-model','aster-a2');nav('product/p-charger');assert page.locator('#add-p-charger').is_disabled()
  nav('device');page.select_option('#dev-model','aster-a1');page.get_by_role('button',name='Save demo device').click();nav('product/p-charger');assert page.locator('#add-p-charger').is_enabled()
 def checkout():
  page.locator('#inc-detail').click();page.locator('#add-p-charger').click();nav('cart');assert '₦37,000' in page.locator('.summary').inner_text()
  nav('checkout');page.get_by_text('Sample pickup · ₦0').click();page.select_option('#sim-outcome','failure');page.get_by_role('button',name='Run simulation',exact=False).click();page.wait_for_timeout(120);assert page.locator('h1').inner_text()=='Simulated payment failure'
  nav('checkout');page.select_option('#sim-outcome','pending');page.get_by_role('button',name='Run simulation',exact=False).click();page.wait_for_timeout(120);assert page.locator('h1').inner_text()=='Simulated payment pending'
  nav('checkout');page.select_option('#sim-outcome','success');page.get_by_role('button',name='Run simulation',exact=False).click();page.wait_for_timeout(120);assert page.locator('h1').inner_text()=='Simulated confirmation'
  nav('account');page.get_by_role('button',name='Orders',exact=True).click();assert 'DEMO-ORDER-001' in page.locator('main').inner_text()
 def keyboard():
  nav('components');page.get_by_role('button',name='Open dialog').focus();page.keyboard.press('Enter');assert page.locator('#detail-dialog').evaluate('(e)=>e.open');page.keyboard.press('Tab');assert page.evaluate('document.activeElement.closest("dialog")?.id')=='detail-dialog';page.keyboard.press('Escape');page.wait_for_function('!document.getElementById("detail-dialog").open');page.wait_for_function('document.activeElement.textContent.trim()==="Open dialog"')
  page.locator('.skip').first.focus();page.keyboard.press('Enter');assert page.evaluate('document.activeElement.id')=='main-content'
 test('search, filter, compare',discovery);test('deterministic fit, incompatibility block, saved device',device);test('quantity, pickup, failure, pending, success, local records',checkout);test('keyboard dialog, escape, skip',keyboard)
 routes=['home','shop','product/p-charger','device','compare','cart','checkout','order','account','business','admin','brand','components','trust']
 for w in (320,360,390,430,768,1024,1440):
  page.set_viewport_size({'width':w,'height':900})
  for route in routes:
   nav(route)
   a=page.evaluate('''()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,h1:document.querySelectorAll('main h1').length,missing:[...document.querySelectorAll('img:not([alt])')].length,invalid:[...document.querySelectorAll('main input,main select,main button')].filter(e=>!e.disabled&&!e.labels?.length&&!e.getAttribute('aria-label')&&!e.textContent.trim()&&!e.getAttribute('aria-labelledby')).length,duplicates:[...document.querySelectorAll('[id]')].map(e=>e.id).filter((x,i,a)=>a.indexOf(x)!==i)})''')
   res['viewports'].append({'width':w,'route':route,**a,'pass':a['scroll']<=w+1 and a['h1']==1 and not a['missing'] and not a['invalid'] and not a['duplicates']})
   if w in (390,1440) and route in ('home','product/p-charger','brand','admin','device','checkout'):
    page.screenshot(path=str(out/f'{w}-{route.replace("/","-")}.png'),full_page=True)
  if w==320:nav('home');page.screenshot(path=str(out/'320-home.png'),full_page=True)
  if w<768:
   nav('home')
   def mobile_menu():
    page.locator('#open-menu').click(timeout=3000);assert page.locator('#menu-dialog').evaluate('(e)=>e.open');page.keyboard.press('Escape');page.wait_for_function('!document.getElementById("menu-dialog").open')
   test('mobile navigation '+str(w),mobile_menu)
 page.close()
 page=b.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
 page.add_init_script('''window.metrics={lcp:0,cls:0};new PerformanceObserver(l=>{for(const e of l.getEntries())window.metrics.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.metrics.cls+=e.value}).observe({type:'layout-shift',buffered:true});''')
 cdp=page.context.new_cdp_session(page);cdp.send('Network.enable');cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':150,'downloadThroughput':400000,'uploadThroughput':160000});cdp.send('Emulation.setCPUThrottlingRate',{'rate':4})
 page.goto(url,wait_until='networkidle');page.wait_for_timeout(1000)
 res['lab']=page.evaluate('''()=>({lcpMs:Math.round(metrics.lcp),cls:metrics.cls,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,resources:performance.getEntriesByType('resource').map(x=>({url:x.name.split('/').pop(),bytes:x.transferSize})),inp:'Not measured; requires representative interactions/field evidence'})''')
 b.close()
(out/'validation.json').write_text(json.dumps(res,indent=2))
print('Viewport cases',len(res['viewports']),'failed',[(x['width'],x['route'],x['scroll'],x['h1'],x['invalid'],x['duplicates']) for x in res['viewports'] if not x['pass']])
print('Journeys',res['journeys']);print('Errors',res['errors']);print('Lab',res['lab'])
assert all(x['pass'] for x in res['viewports']) and all(x[1]=='PASS' for x in res['journeys']) and not res['errors'], 'Review validation.json'
