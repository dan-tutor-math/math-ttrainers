"""Настоящий локальный Worker. Страница закрыта до срабатывания будильника."""
import time,uuid
from test_prompt_ai_worker import worker,sync_playwright,site

def check(api,pw):
    def send(payload,user='owner',code=200):
        response=api.post('/v1/drafts',headers={'Origin':site,'Authorization':f'Bearer {user}-12345678901234567890'},data=payload)
        assert response.status==code,(response.status,response.text()[:190])
        return response.json().get('jobs')
    send({'action':'list'},'other',403)
    send({'action':'schedule','prompt':'do something'},code=400)
    assert send({'action':'list'})==[]
    browser=pw.chromium.launch()
    try:
        page=browser.new_page()
        now=int(time.time()*1000)+4000
        data=dict(action='schedule',id=str(uuid.uuid4()),number=9,count=2,codes=['4F57B2','1C4217','BEC321'],times=[now,now+86400000],zone='Europe/Moscow')
        send(dict(data,student='Алексей'),code=400)
        assert len(send(data))==1 and len(send(data))==1
        send(dict(data,count=3),code=409)
        other=dict(data,id=str(uuid.uuid4()))
        assert len(send(other))==2
        send(dict(action='cancel',id=other['id']))
        page.close()
        time.sleep(6)
        for _ in range(10):
            rows=send(dict(action='list'))
            if rows[0]['drafts']:break
            time.sleep(.5)
        assert rows[1]['cancelled'] and not rows[1]['drafts'],rows
        assert len(rows[0]['drafts'])==1 and rows[0]['drafts'][0]['codes']==data['codes'][:2],rows
        assert len(send(data)[0]['drafts'])==1
        assert send(dict(action='cancel',id=data['id']))[0]['cancelled']
        print('Фон после закрытия, два события, повтор, отмена, запрет чужого аккаунта и лишних полей')
    finally:
        browser.close()

if __name__=='__main__':
    with sync_playwright() as pw,worker(pw) as api:
        check(api,pw)
