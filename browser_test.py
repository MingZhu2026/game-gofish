import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    for n,width in [(4,390),(2,1440),(3,320)]:
        page=b.new_page(viewport={'width':width,'height':844})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(Path('web/index.html').resolve().as_uri() if '--offline' in sys.argv else 'http://localhost:3000')
        page.set_default_timeout(8000)
        page.select_option('#number',str(n-1))
        page.evaluate("document.querySelector('#seed').value=17;document.querySelector('#speed').value='0'")
        page.evaluate("""()=>{
          window.botAsks=0
          window.conflicts=0
          new MutationObserver(()=>{
            if(document.querySelector('.seat.active')){
              window.botAsks++
              if(document.querySelector('.seat[aria-pressed=true]')||document.querySelectorAll('.seat.active').length!==1)window.conflicts++
            }
          }).observe(document.querySelector('#seats'),{childList:true})
        }""")
        if n==3:page.emulate_media(reduced_motion='reduce')
        page.click('#start')
        for j in range(200):
            try:page.wait_for_selector('#ask:enabled,.seat:enabled')
            except:
                print(errors,page.inner_text('#message'));raise
            if page.is_visible('#review'):break
            if j==1:page.screenshot(path='/tmp/play'+str(n)+'.jpg',full_page=True)
            page.evaluate("""()=>{
              const pick=selector=>{const els=document.querySelectorAll(selector); els[Math.floor(((window.step=(window.step||0)+0.61803398875)%1)*els.length)]?.click()}
              pick('.seat:enabled')
              pick('.face:enabled')
              document.querySelector('#ask').click()
            }""")
        assert page.is_visible('#review'),errors
        result=page.inner_text('#message')
        print(n,j,result,errors)
        assert page.is_visible('#victory')
        assert page.locator('.champion').count()==(2 if n==4 else 1)
        assert page.inner_text('#champions')=={2:'You win!',3:'Alice wins!',4:'Alice & Charlie'}[n]
        if n==3:assert not page.locator('#blossoms i').count()
        page.wait_for_timeout(1500)
        page.screenshot(path='/tmp/finish'+str(n)+'.jpg',full_page=True)
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
        page.click('#historyBtn')
        assert page.evaluate('window.botAsks>0 && window.conflicts===0')
        assert 'asked' in page.inner_text('#events')
        assert not page.locator('#events :is(select,button,input,a)').count()
        page.keyboard.press('Escape')
        with page.expect_download() as download:
            page.click('#save')
        assert download.value.suggested_filename.endswith('.json')
        page.click('#review')
        page.wait_for_selector('#review',timeout=20000)
        assert page.inner_text('#message')==result
        assert not errors
        page.close()
    page=b.new_page(viewport={'width':390,'height':844})
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(Path('web/index.html').resolve().as_uri() if '--offline' in sys.argv else 'http://localhost:3000')
    page.locator('summary').click()
    page.fill('#seed','222')
    page.click('#start')
    page.click('[data-seat="1"]')
    assert page.locator('.seat[aria-pressed=true]').count()==1
    page.click('[data-card="C10"]')
    assert page.locator('.face[aria-pressed=true]').count()==2
    page.click('#ask')
    page.wait_for_selector('body > img')
    page.wait_for_function("document.querySelector('#message').textContent.includes('collected')")
    assert page.locator('.face[aria-pressed=true]').count()==4
    page.wait_for_selector('#book .stack')
    page.wait_for_selector('.seat:enabled')
    assert page.locator('.face').count()==3
    assert not errors
    print('Animated transfer and book passed')

    # Lucky catch from Bob must leave the human able to act after collecting.
    page.close()
    for width in (390, 1440):
        page=b.new_page(viewport={'width':width,'height':844})
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(Path('web/index.html').resolve().as_uri() if '--offline' in sys.argv else 'http://localhost:3000')
        page.locator('summary').click()
        page.fill('#seed','44417')
        page.click('#start')
        page.select_option('#speed','0' if width==1440 else '.42')
        page.click('[data-seat="2"]')
        page.click('[data-card="H5"]')
        assert page.inner_text('#ask')=='Ask Bob for 5s'
        assert page.locator('.face[aria-pressed=true]').count()==3
        page.click('#ask')
        if width==390:
            page.wait_for_function("document.querySelector('#message').textContent.includes('Lucky catch')")
            assert page.locator('[data-card="D5"]').count()==1
        page.wait_for_selector('#book .stack')
        page.wait_for_selector('.seat:enabled',timeout=5000)
        assert 'Your turn' in page.inner_text('#tally')
        assert page.locator('.seat.active').count()==0
        assert page.locator('.face:enabled').count()==2
        assert page.inner_text('#book')=='5'
        assert page.inner_text('#count')=='Pond · 31'
        page.click('[data-seat="1"]')
        page.click('[data-card="H2"]')
        page.click('#ask')
        page.wait_for_selector('[data-card="C2"]')
        page.wait_for_selector('.seat:enabled')
        page.click('#historyBtn')
        moves=page.locator('#events p').all_inner_texts()
        assert moves[1:]==['1. You asked Bob for 5s. Lucky catch!',
                           '2. You collected 5s.',
                           '3. You asked Alice for 2s. Received 1.'],moves
        assert not errors
        page.close()
    print('Lucky catch, book of 5s and consecutive human requests passed')
