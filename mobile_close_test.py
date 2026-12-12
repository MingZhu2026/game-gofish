"""Run against the local web server or a supplied playtest URL."""
import sys
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3000'
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    for width,height in [(320,568),(390,844),(844,390)]:
        page = browser.new_page(viewport=dict(width=width,height=height),has_touch=True,is_mobile=True)
        page.set_default_timeout(8000)
        page.goto(url)
        assert page.is_hidden('#cancel')
        page.locator('#setup summary').tap()
        page.fill('#seed','44417')
        page.tap('#start')
        page.tap('[data-seat="2"]')
        page.tap('[data-card="H5"]')
        assert page.inner_text('#ask')=='Ask Bob for 5s'
        table=page.inner_html('main')
        for action in ['tap','escape']:
            page.tap('#newGame')
            page.select_option('#number','1')
            page.eval_on_selector('#setup','d=>d.scrollTop=d.scrollHeight')
            close=page.locator('#cancel')
            box=close.bounding_box()
            assert box['width']>=44 and box['height']>=44
            assert box['y']>=0 and box['y']+box['height']<=height
            assert box['x']+box['width']<=width
            if action=='tap':
                close.tap()
            else:
                page.keyboard.press('Escape')
            assert page.is_hidden('#setup')
            assert page.inner_html('main')==table
            assert page.is_enabled('#ask')
        print(width,height,'touch close and Escape preserved game')
        page.close()
