"""№72: две траектории решения, ошибки, экзамен и отключение движения."""
from playwright.sync_api import expect, sync_playwright
from test_prompt_t54_task_nav import BASE, local_server


def solve(page, bracket):
    expect(page.locator('#linearStepPanel + .qa-panel')).to_be_visible()
    if bracket:
        page.locator('.lvl[data-id="2"]').click()
    page.click('#goBtn')
    if bracket:
        expect(page.locator('#brM.coach-target')).to_be_visible()
        expect(page.locator('#brP.target')).to_be_visible()
        expect(page.locator('#brAns')).to_have_css('opacity', '1')
        page.locator('#brAns').fill('999x')
        page.click('#goBtn')
        expect(page.locator('#hint')).not_to_be_empty()
        assert page.evaluate('S.br.step') == 'p'
        for phase, answer in [('p', 'String(P.A)+"x"'), ('q', 'String(P.B)')]:
            page.wait_for_function('phase => S.br.step === phase', arg=phase)
            page.locator('#brAns').fill(page.evaluate(answer))
            page.click('#goBtn')
    expect(page.locator('#goBtn')).to_have_text('Проверить перенос')
    before = page.evaluate('JSON.stringify([P,S.L,S.R])')
    page.locator('#liveEq .eq-sign').click()
    assert page.evaluate('JSON.stringify([P,S.L,S.R])') == before
    page.locator('#liveEq .term:not(.coach-target)').first.click()
    expect(page.locator('#hint')).to_contain_text('уже')
    assert page.evaluate('JSON.stringify([P,S.L,S.R])') == before
    page.click('#goBtn')
    expect(page.locator('#hint')).to_contain_text('Перенеси')
    while page.locator('#liveEq .coach-target').count():
        page.locator('#liveEq .coach-target').first.click()
        page.wait_for_function('!stepPending')
        expect(page.locator('#hint')).to_contain_text('Знак поменялся')
    page.click('#goBtn')
    expect(page.locator('#goBtn')).to_have_text('Проверить сумму')
    expect(page.locator('#frozen .coach-group').first).to_be_visible()
    page.locator('#inK').fill('999x')
    page.locator('#inM').fill(page.evaluate('String(S.M)'))
    page.click('#goBtn')
    expect(page.locator('#hint')).to_contain_text('считай коэффициенты')
    page.locator('#inK').fill(page.evaluate('String(S.K)+"x"'))
    page.click('#goBtn')
    expect(page.locator('#chipK.coach-target')).to_be_visible()
    page.locator('#inDiv').fill('999')
    page.click('#goBtn')
    expect(page.locator('#hint')).to_contain_text('стоит перед x')
    page.click('#chipK')
    expect(page.locator('#goBtn')).to_have_text('Проверить ответ')
    assert page.locator('#frozen .eqline-frac .den').count() == 2
    page.locator('#inX').fill('999')
    page.click('#goBtn')
    expect(page.locator('#inX')).to_be_visible()
    page.locator('#inX').fill(page.evaluate('String(P.x0)'))
    page.click('#goBtn')
    expect(page.locator('#nextBtn')).to_be_visible()
    expect(page.locator('#stSolved')).to_have_text('1')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')


def main():
    with local_server(), sync_playwright() as pw:
        browser = pw.chromium.launch()
        for options in [
            {'viewport': {'width': 1440, 'height': 950}},
            {'viewport': {'width': 390, 'height': 844}, 'is_mobile': True, 'has_touch': True},
            {'viewport': {'width': 390, 'height': 844}, 'reduced_motion': 'reduce'},
        ]:
            for bracket in [False, True]:
                context = browser.new_context(**options)
                page = context.new_page()
                errors = []
                page.on('pageerror', lambda error: errors.append(str(error)))
                page.goto(BASE + '/linear.html', wait_until='domcontentloaded')
                solve(page, bracket)
                assert not errors, errors
                context.close()
                print(f'OK: {options}, скобки={bracket}')
        page = browser.new_page(reduced_motion='reduce')
        page.goto(BASE + '/linear.html', wait_until='domcontentloaded')
        page.locator('.lvl[data-id="4"]').click()
        expect(page.locator('.sheet')).to_have_attribute('data-coach', 'false')
        expect(page.locator('.qa-panel + #linearStepPanel')).to_be_visible()
        page.click('#goBtn')
        expect(page.locator('.coach-target, .coach-group')).to_have_count(0)
        assert page.locator('#goBtn').inner_text() in ['Готово', 'ОК']
        print('OK: экзамен сохраняет действующий объём подсказок')


if __name__ == '__main__':
    main()
