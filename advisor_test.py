from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    outcomes=[]
    for width in (390,1440,320):
        page=b.new_page(viewport={'width':width,'height':844})
        page.set_default_timeout(6000)
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto('http://localhost:3000')
        assert page.locator('#assistance,#enableAdvice,#disableAdvice').count()==0
        page.evaluate("document.querySelector('#seed').value=4;document.querySelector('#speed').value='0'")
        page.click('#start')
        page.wait_for_selector('.seat:enabled')
        if width!=320:
            page.click('#advisorBtn')
            assert page.locator('.choice').count()==3
            assert page.inner_text('.choice:first-child b')=='Ask Charlie for 8s'
            assert 'Charlie asked for 8s' in page.inner_text('.choice:first-child small')
            page.screenshot(path='/tmp/adv'+str(width)+'.jpg')
            first=page.inner_text('#suggestions')
            page.keyboard.press('Escape')
            assert page.is_disabled('#ask')
            page.click('#advisorBtn')
            assert first==page.inner_text('#suggestions')
            page.locator('.choice').first.click()
            assert page.inner_text('#ask')=='Ask Charlie for 8s'
            page.click('#advisorBtn')
            page.click('#advisor .close')
            assert page.inner_text('#ask')=='Ask Charlie for 8s'
        else:
            page.click('[data-seat="3"]')
            page.locator('[data-card$="8"]').first.click()
        page.click('#ask')
        page.wait_for_selector('#ask:enabled,.seat:enabled')
        page.click('#historyBtn')
        outcomes.append(page.inner_text('#events'))
        assert not errors
        page.close()
    assert outcomes[0]==outcomes[1]==outcomes[2]
    print('Direct access, stable choices, confirmation and matching control history passed')
    for panel in ('advisor','log'):
        page=b.new_page(viewport={'width':390,'height':844})
        page.set_default_timeout(25000)
        page.goto('http://localhost:3000')
        page.evaluate("document.querySelector('#seed').value=4;document.querySelector('#speed').value='.42'")
        page.click('#start')
        page.click('#advisorBtn' if panel=='advisor' else '#historyBtn')
        if panel=='advisor':
            assert page.locator('.choice:enabled').count()==0
            page.wait_for_selector('.choice:enabled')
            assert 'Charlie asked for 8s' in page.inner_text('.choice:first-child small')
        else:
            assert 'Charlie asked' not in page.inner_text('#events')
            page.wait_for_function("document.querySelector('#events').textContent.includes('Charlie asked')")
            assert page.locator('#events button').count()==0
        page.keyboard.press('Escape')
        page.wait_for_selector('.seat:enabled')
        page.close()
    print('Live Advisor and History during computer turns passed')
