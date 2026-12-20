"""Н-05, Н-07. Локальные Apple Vision и Whisper, синтез речи без микрофона."""
from pathlib import Path
import subprocess,tempfile,base64
from test_prompt_ai_harness import URL,connect,run,create,expect,wait

def check(browser,cloud,endpoint,provider):
    if cloud:return
    script="""import {recognition} from './mathh-bridge/recognize.mjs';
      recognition('%s').listen(19898,'127.0.0.1',()=>console.log('ready'));"""%URL.rstrip('/')
    helper=subprocess.Popen(['node','--input-type=module','-e',script],cwd=Path(__file__).parent,stdout=subprocess.PIPE,text=True)
    try:
        assert helper.stdout.readline().strip()=='ready'
        def config(ctx):
            ctx.route('http://127.0.0.1:19898/*',lambda r:r.continue_())
            ctx.on('response',lambda r:print('Ошибка распознавания',r.url,r.status)
                   if r.url.startswith('http://127.0.0.1:19898/') and not r.ok else None)
        p,errors=connect(browser,endpoint,cloud,config)
        try:
            f=create(p)
            photo=browser.new_page(viewport=dict(width=950,height=620))
            images=[]
            for first in (0,3):
                photo.set_content('<body style="font:44px/1.9 Arial;padding:25px 60px;background:#fffef8">'+
                                  '<br>'.join(f'{345+i}.   2x + {i+1} = {i+7}' for i in range(first,first+3)))
                images.append(dict(name=f'example{first}.jpg',mimeType='image/jpeg',buffer=photo.screenshot(type='jpeg',quality=95)))
            # Неровные штрихи нарисованы для проверки. Первая страница
            # без текста должна остаться в наборе перед второй и третьей.
            photo.set_content('<body style="margin:0;background:#fff"><canvas width="950" height="620"></canvas>')
            blank=dict(name='blank.jpg',mimeType='image/jpeg',buffer=photo.screenshot(type='jpeg'))
            photo.evaluate("""()=>{
              const c=document.querySelector('canvas').getContext('2d');
              c.lineCap=c.lineJoin='round';c.lineWidth=7;c.strokeStyle='#29407a';
              c.translate(88,80);c.rotate(-.05);
              c.stroke(new Path2D('M0 22 Q28 -19 44 14 Q54 28 3 73 L49 70 M67 21 L101 72 M108 20 Q86 42 65 74 '+
                'M153 43 L199 42 M178 19 L176 65 M239 25 L265 2 L262 72 M320 31 L370 32 M318 49 L370 50 '+
                'M422 4 L474 1 L438 71 M428 40 L464 39 M73 160 L109 204 M112 156 L72 204 '+
                'M161 170 L211 169 M160 190 L209 189 M253 149 Q290 117 296 151 Q295 162 271 170 Q304 165 296 191 Q288 218 250 198'));
            }""")
            ink=dict(name='steps.jpg',mimeType='image/jpeg',buffer=photo.screenshot(type='jpeg',quality=90))
            photo.close()
            p.bring_to_front()
            p.wait_for_function('document.visibilityState==="visible"')
            with tempfile.TemporaryDirectory() as output:
                sound=Path(output)/'test.aiff'
                wave=Path(output)/'test.wav'
                subprocess.run(['say','-v','Milena','-o',sound,'Возьми задания с номера триста сорок пять по номер триста пятьдесят. Сделай карточки на доске.'],check=True)
                subprocess.run(['ffmpeg','-loglevel','error','-i',sound,'-ar','16000','-ac','1','-c:a','pcm_s16le',wave],check=True)
                data=wave.read_bytes()
                second=Path(output)/'review.aiff'
                sample=Path(output)/'review.wav'
                subprocess.run(['say','-v','Milena','-o',second,'Проверь решение уравнения на втором снимке.'],check=True)
                subprocess.run(['ffmpeg','-loglevel','error','-i',second,'-ar','16000','-ac','1','-c:a','pcm_s16le',sample],check=True)
                review=sample.read_bytes()
            before=len(provider.requests)
            if not p.locator('#openDesk').is_visible():p.click('#showHistory')
            p.click('#openDesk')
            box=p.locator('dialog.ai-desk')
            box.get_by_text('Фото и голос на Mac',exact=True).click()
            box.get_by_label('Фото задания').set_input_files([blank,ink,images[0]])
            box.get_by_label('Запись поручения').set_input_files(dict(name='review.wav',mimeType='audio/wav',buffer=review))
            box.get_by_text('Распознать на Mac',exact=True).click()
            expect(box.get_by_text('Распознать на Mac',exact=True)).to_be_enabled(timeout=195000)
            expect(box.locator('[role=status]')).to_contain_text('Текст не найден на снимках № 1')
            expect(box.get_by_label('Текст со снимка 1')).to_have_value('□')
            manual=box.get_by_label('Текст со снимка 2')
            print('Штрихи на второй странице. Vision вернул',repr(manual.input_value()))
            assert '345' in box.get_by_label('Текст со снимка 3').input_value()
            box.get_by_text('Вставить после сверки',exact=True).click()
            expect(box.locator('[role=status]')).to_contain_text('Сверьте снимок 1')
            expect(box.get_by_role('img',name='Оригинал снимка 1')).to_be_visible()
            assert not p.locator('#question').input_value() and len(provider.requests)==before
            manual.fill('2x + 1 = 7\nx = 3')
            task=box.get_by_label('Голосовое поручение').input_value()
            assert 'решен' in task.lower() and 'сним' in task.lower(),task
            box.get_by_label('Текст со снимка 1').fill('Без текста')
            box.get_by_text('Вставить после сверки',exact=True).click()
            expect(p.locator('#question')).to_have_value(task)
            expect(p.locator('#attachment')).to_contain_text('Вложений · 3')
            attached=p.locator('#chatFile').evaluate('e=>Promise.all(Array.from(e.files,f=>f.text()))')
            assert attached[:2]==['Без текста','2x + 1 = 7\nx = 3'] and '345' in attached[2]
            assert len(provider.requests)==before and not f.evaluate('getCurrentBoard().objects.length')
            print('Диктовка и три сверенные страницы в одном запросе без отправки',task)
            p.locator('#attachment').click()
            p.locator('#question').fill('')
            p.click('#openDesk')
            box.get_by_text('Фото и голос на Mac',exact=True).click()
            expect(box.get_by_label('Текст со снимка 2')).to_be_hidden()
            print('Пустой снимок остановил вставку. Штрихи можно исправить вручную, третья страница сохранена.')
            box.get_by_label('Фото задания').set_input_files(images)
            # Подменяем только источник. Браузер кодирует поток штатным MediaRecorder.
            p.evaluate("""async wav=>{
              const ctx=window.voiceCtx=new AudioContext();
              const audio=await ctx.decodeAudioData(Uint8Array.from(atob(wav),c=>c.charCodeAt(0)).buffer);
              // WebKit может освободить обёртку mediaDevices. Фиксируем весь объект на тестовом navigator.
              Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async opts=>{
                window.mockPhase='called';
                if(!opts.audio||opts.video||window.micReject)throw Error('Отказ');
                window.mockPhase='resume';await ctx.resume();
                window.mockPhase='destination';
                const sink=ctx.createMediaStreamDestination();
                window.micAudio=sink.stream;
                const src=ctx.createBufferSource();src.buffer=audio;src.connect(sink);
                src.onended=()=>{window.ended=true;};
                if(window.runSpeech)src.start(ctx.currentTime+.35);
                return sink.stream;
              }}});
              window.micReject=true;
            }""",base64.b64encode(data).decode())
            record=box.get_by_role('button',name='Записать поручение',exact=True)
            stop=box.get_by_role('button',name='Завершить запись',exact=True)
            status=box.locator('[role=status]')
            expect(stop).to_be_hidden()
            expect(box.get_by_label('Текст со снимка 1')).to_be_hidden()
            record.click()
            expect(status).to_contain_text('Проверьте микрофон')
            p.evaluate('window.micReject=false')
            record.click()
            try:
                expect(stop).to_be_enabled(timeout=11000)
            except AssertionError:
                print('Поток не запустился',status.inner_text(),p.evaluate('[document.visibilityState,voiceCtx.state,window.micAudio?.active,window.mockPhase,window.micReject]'))
                raise
            box.get_by_role('button',name='Отменить запись').click()
            expect(status).to_contain_text('Запись отменена')
            assert p.evaluate("micAudio.getTracks().every(t=>t.readyState==='ended')")
            assert box.get_by_label('Запись поручения').evaluate('input=>input.files.length===0')
            record.click()
            try:
                expect(stop).to_be_enabled(timeout=11000)
            except AssertionError:
                print('Поток не запустился',status.inner_text(),p.evaluate('[document.visibilityState,voiceCtx.state,window.micAudio?.active,window.mockPhase,window.micReject]'))
                raise
            box.get_by_text('Фото и голос на Mac',exact=True).click()
            p.wait_for_function("micAudio.getTracks().every(t=>t.readyState==='ended')")
            box.get_by_text('Фото и голос на Mac',exact=True).click()
            p.evaluate('window.runSpeech=true')
            record.click()
            try:
                expect(stop).to_be_enabled(timeout=11000)
            except AssertionError:
                print('Поток не запустился',status.inner_text(),p.evaluate('[document.visibilityState,voiceCtx.state,window.micAudio?.active,window.mockPhase,window.micReject]'))
                raise
            p.wait_for_function('window.ended===true',timeout=20000)
            stop.click()
            expect(status).to_contain_text('Запись готова')
            expect(stop).to_be_hidden()
            assert p.evaluate("micAudio.getTracks().every(t=>t.readyState==='ended')")
            assert box.get_by_label('Запись поручения').evaluate('input=>input.files.length===1&&input.files[0].size>1000')
            p.evaluate('voiceCtx.close()')
            print(browser.browser_type.name,'Отказ в микрофоне, отмена, закрытие секции, поток остановлен. Запись',box.get_by_label('Запись поручения').evaluate('i=>i.files[0].type'))
            assert len(provider.requests)==before
            box.get_by_text('Распознать на Mac',exact=True).click()
            expect(box.get_by_text('Распознать на Mac',exact=True)).to_be_enabled(timeout=195000)
            expect(box.locator('[role=status]')).to_contain_text('Сверьте расшифровку')
            text='\n'.join(box.get_by_label('Текст со снимка '+str(i)).input_value() for i in (1,2))
            prompt=box.get_by_label('Голосовое поручение').input_value()
            print(browser.browser_type.name,repr(text),prompt)
            assert all(f'{345+i}.2x+{i+1}={i+7}' in text.replace(' ','').replace('х','x') for i in range(6)),text
            assert '345' in prompt and '350' in prompt and 'карточ' in prompt.lower()
            assert not p.locator('#question').input_value()
            first=box.get_by_label('Текст со снимка 1')
            correct=first.input_value()
            first.fill(correct.replace('7','□',1))
            box.get_by_text('Вставить после сверки',exact=True).click()
            expect(status).to_contain_text('Сверьте снимок 1')
            source=box.get_by_role('img',name='Оригинал снимка 1')
            expect(source).to_be_visible()
            assert source.evaluate('c=>c.width===950&&c.height===620&&c.getContext("2d").getImageData(0,0,950,620).data.some(x=>x<80)')
            assert not p.locator('#question').input_value()
            p.set_viewport_size(dict(width=320,height=700))
            assert box.evaluate('d=>d.scrollWidth<=d.clientWidth+1&&d.querySelector(".ai-desk-body").scrollWidth<=d.querySelector(".ai-desk-body").clientWidth+1')
            first.fill(correct)
            print('Два оригинала доступны для сверки. Ошибочный символ остановил вставку до исправления.')
            box.get_by_text('Вставить после сверки',exact=True).click()
            expect(p.locator('#question')).to_have_value(prompt)
            expect(p.locator('#attachment')).to_contain_text('Вложений · 2')
            assert len(provider.requests)==before
            p.locator('#question').press('Enter')
            out=p.locator('.home-agent-result').last
            wait(out,'Проверить карточки')
            assert out.locator('fieldset').count()==6
            assert 'Файл 1' in out.locator('textarea').first.input_value()
            assert 'Файл 2' in out.locator('fieldset').last.locator('textarea').first.input_value()
            assert len(provider.requests)==before and not f.evaluate('getCurrentBoard().objects.length')
            assert not errors,errors
            print('Шесть карточек из снимка по голосу. Ноль запросов к модели чата, до подтверждения доска без изменений.')
        finally:p.context.close()
    finally:
        helper.terminate()
        helper.wait(timeout=6)

if __name__=='__main__':run(check)
