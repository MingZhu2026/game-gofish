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
        assert page.input_value('#assistance')=='light'
        if width==1440:page.select_option('#assistance','intelligent')
        page.evaluate("document.querySelector('#seed').value=4;document.querySelector('#speed').value='0'")
        page.click('#start')
        page.wait_for_selector('#advisorBtn:enabled')
        if width!=320:
            page.click('#advisorBtn')
            if width==390:
                assert page.locator('.choice').count()==0
                page.click('#enableAdvice')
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
            page.click('#disableAdvice')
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
    print('Advisor modes, stable choices, confirmation and matching control history passed')
