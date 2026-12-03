"""Номера с доски и из тренажёра попадают в отчёт без ручного заполнения."""
from functools import partial
from http.server import ThreadingHTTPServer
import json
import os
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

import test_prompt_rus_board_check as board
from test_prompt_b1_student_memory import PETYA, VANYA, STATE, fresh_db, new_context
from test_prompt_lesson_reports import QuietHandler, end_button, report_panel, start


def check_next_lesson(browser, base):
    # Новый браузер сохраняет короткий урок с решённым и нерешённым номерами.
    ctx = new_context(browser, bind='browser')
    trainer = ctx.new_page()
    trainer.goto(base + '/oge15_18.html')
    start(trainer)
    trainer.evaluate("__trainerCatalog.openAt('t_hyp', 0)")
    answer = trainer.evaluate('String(tsGetState().curTask.correctValue)')
    trainer.locator('#answerInput').fill(answer)
    trainer.locator('#checkAnswerBtn').click()
    trainer.evaluate("""() => StudentMemory.record('gen:oge1_5:paperfipi_t3','board',
        {source:'board',recipe:{tid:'oge1_5',kind:'state',snap:{curMode:'paperfipi_t3'}}})""")
    # Форма не успела загрузиться до закрытия страницы урока.
    trainer.route('**/lesson-reports.js', lambda route: route.abort())
    end_button(trainer).click()
    trainer.close()
    cabinet = ctx.new_page()
    cabinet.goto(f'{base}/cabinet.html#/students/{VANYA}')
    history = cabinet.get_by_role('region', name='Отчёты об уроках')
    expect(history).to_contain_text('ОГЭ №15')
    expect(history.get_by_role('button', name='Открыть')).to_have_count(1)
    history.get_by_role('button', name='Открыть').click()
    panel = report_panel(cabinet)
    expect(panel.get_by_role('checkbox')).not_to_be_checked()
    expect(panel.locator('.lr-bank-numbers')).to_have_text('Решены · ОГЭ №15')
    # Подключение только к тренажёру в третьем браузере читает выбор с сервера.
    standalone = new_context(browser, bind='browser')
    other = standalone.new_page()
    other.goto(base + '/oge11.html')
    start(other)
    other.locator('#smBar [data-sm="report"]').click()
    expect(report_panel(other).get_by_role('checkbox')).not_to_be_checked()
    standalone.close()
    ctx.close()


def run(browser, base):
    STATE['db'] = json.dumps(fresh_db())
    ctx = new_context(browser, bind='browser')
    page, errors = board.open_board(ctx)
    page.unroute('https://**/*')
    start(page)
    # Русский на доске хранит только ключ ФИПИ. Проверяем настоящий снимок и поля ответа.
    task = next(t for t in board.load_rus() if t['n'] == 4 and t['a'] != t['a'][::-1])
    board.open_trainer(page, 'rus4', f"rus_oge.html?n=4&t={task['id']}", board.RUS_READY)
    card = board.add_to_board(page)
    board.focus_on(page, card['id'])
    assert board.fill_check(page, card['id'], [task['a'][::-1]])['res'] == 'bad'
    assert board.fill_check(page, card['id'], [task['a']])['res'] == 'ok'

    # Два разных примера одного номера и только неверная попытка у другого.
    page.evaluate("""() => {
      for (const [mode, id] of [['S1','first'], ['K1','second']]) {
        BoardMemory.taskAdded({id,gen:{kind:'state',tid:'oge13',snap:{curMode:mode,curTask:{genKind:mode}}}});
      }
      StudentMemory.recordAttempt({genKind:'p1'}, {page:'oge9',ok:false});
      StudentMemory.pause(true);
      StudentMemory.recordAttempt({genKind:'p1'}, {page:'oge12',ok:true});
      StudentMemory.pause(false);
    }""")
    # Учитель ни разу не открывал и не заполнял отчёт.
    end_button(page).click()
    expect(page.get_by_role('button', name='Открыть отчёт')).to_be_visible()
    page.get_by_role('button', name='Закрыть предложение').click()
    cabinet = ctx.new_page()
    cabinet.goto(f'{base}/cabinet.html#/students/{VANYA}')
    history = cabinet.get_by_role('region', name='Отчёты об уроках')
    expect(history).to_contain_text('ОГЭ · русский язык №4')
    expect(history).to_contain_text('ОГЭ №13')
    expect(history).to_contain_text('ОГЭ №9')
    assert history.inner_text().count('№13') == 1
    expect(history).not_to_contain_text('№12')
    history.get_by_role('button', name='Открыть').click()
    panel = report_panel(cabinet)
    toggle = panel.get_by_role('checkbox', name='Включать нерешённые задания в отчёты')
    expect(toggle).to_be_checked()
    expect(panel.locator('.lr-bank-numbers')).to_contain_text('Без верного ответа')
    if screenshot := os.environ.get('MATHH_BANK_REPORT_PREVIEW'):
        panel.screenshot(path=screenshot)

    # Изменение из отчёта, открытого на доске, обновляет и кабинет, и историю.
    start(page, PETYA)
    page.locator('#smBar [data-sm="report"]').click()
    editor = report_panel(page)
    page.evaluate("""() => StudentMemory.record('gen:oge15_18:q_rh_r_tg','board',
        {source:'board',recipe:{tid:'oge15_18',kind:'state',snap:{curMode:'q_rh_r_tg'}}})""")
    expect(editor.locator('.lr-bank-numbers')).to_contain_text('ОГЭ №16')
    page.get_by_role('checkbox', name='Включать нерешённые задания в отчёты').uncheck()
    expect(toggle).not_to_be_checked()
    expect(panel.locator('.lr-bank-numbers')).to_have_text('Решены · ОГЭ · русский язык №4')
    expect(history).not_to_contain_text('№13')
    expect(editor.locator('.lr-bank-numbers')).to_be_hidden()
    page.evaluate("""() => StudentMemory.record('gen:oge15_18:q_rh_r_tg','ok',
        {source:'board',recipe:{tid:'oge15_18',kind:'state',snap:{curMode:'q_rh_r_tg'}}})""")
    expect(editor.locator('.lr-bank-numbers')).to_contain_text('ОГЭ №16')
    editor.get_by_role('textbox', name='Комментарий').fill('Вернёмся к окружности')
    end_button(page).click()
    expect(editor.get_by_role('textbox', name='Комментарий')).to_have_value('Вернёмся к окружности')
    cabinet.wait_for_function("""async () => (await CabinetCloud.getSettings())?.reportIncludeUnsolved === false""")
    cabinet.goto(f'{base}/cabinet.html#/settings')
    setting = cabinet.locator('#setReportUnsolved')
    expect(setting).not_to_be_checked()
    cabinet.reload()
    expect(setting).not_to_be_checked()
    check_next_lesson(browser, base)
    setting.check()
    cabinet.wait_for_function("""async () => (await CabinetCloud.getSettings())?.reportIncludeUnsolved === true""")
    expect(editor.get_by_role('checkbox')).to_be_checked()
    cabinet.goto(f'{base}/cabinet.html#/students/{VANYA}')
    expect(history).to_contain_text('ОГЭ №13')
    expect(history).not_to_contain_text('№16')
    cabinet.goto(f'{base}/cabinet.html#/students/{PETYA}')
    expect(history).to_contain_text('ОГЭ №16')
    expect(history).not_to_contain_text('№13')
    assert not errors, errors
    ctx.close()


if __name__ == '__main__':
    handler = partial(QuietHandler, directory=Path(__file__).resolve().parent)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        base = board.BASE = f'http://127.0.0.1:{server.server_port}'
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            for engine in (pw.chromium, pw.webkit):
                browser = engine.launch()
                run(browser, base)
                browser.close()
                print(f'готово — {engine.name}, автоматический отчёт и общая настройка')
        finally:
            server.shutdown()
