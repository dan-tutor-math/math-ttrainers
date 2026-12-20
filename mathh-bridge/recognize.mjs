// Только локальный предпросмотр. Единственные входные данные — пиксели
// или звук. Распознавание не принимает пути, команды и сведения об учителе.
import {createServer} from 'node:http';
import {execFile} from 'node:child_process';
import {homedir} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
const port=19898;
export function recognition(origin='http://127.0.0.1:19875'){
  if(!/^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(origin))throw Error('Нужен локальный предпросмотр.');
  let busy=false;
  return createServer({requestTimeout:12000,headersTimeout:5000},async(req,res)=>{
    const send=(code,text='')=>{
      if(!res.destroyed){res.writeHead(code);res.end(text);}
    };
    const h=req.headers,photo=req.url==='/photo';
    if((!photo&&req.url!=='/voice')||h.host!=='127.0.0.1:'+port||h.origin!==origin||h.cookie||h.authorization)return send(403);
    res.setHeader('Access-Control-Allow-Origin',origin);
    res.setHeader('Access-Control-Allow-Headers','Content-Type');
    res.setHeader('Access-Control-Allow-Methods','POST,OPTIONS');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Type','text/plain; charset=utf-8');
    if(req.method==='OPTIONS')return send(204);
    if(req.method!=='POST')return send(405);
    if(h['content-type']!==(photo?'image/jpeg':'audio/wav')||!(Number(h['content-length'])>0&&Number(h['content-length'])<=(photo?5000000:1920044)))return send(400);
    if(busy)return send(429);
    busy=true;
    try{
      const data=[];
      for await(const part of req)data.push(part);
      const input=Buffer.concat(data);
      if(photo?input[0]!==255||input[1]!==216:
        input.length<=44||input.toString('ascii',0,4)!=='RIFF'||input.toString('ascii',8,16)!=='WAVEfmt '||
        input.readUInt16LE(20)!==1||input.readUInt16LE(22)!==1||input.readUInt32LE(24)!==16000||
        input.readUInt16LE(34)!==16||input.toString('ascii',36,40)!=='data'||input.readUInt32LE(40)!==input.length-44)return send(400);
      const args=photo?[fileURLToPath(new URL('./recognize.swift',import.meta.url))]:
        ['-m',process.env.MATHH_WHISPER_MODEL||homedir()+'/.cache/whisper/ggml-large-v3-turbo.bin','-l','ru','-f','-','-np','-nt','-otxt','-of','-'];
      await new Promise(done=>{
        const child=execFile(photo?'/usr/bin/swift':'whisper-cli',args,
          {timeout:90000,maxBuffer:64000,killSignal:'SIGKILL'},(err,text)=>{
            // Vision может открыть снимок и не найти ни одной строки.
            // Сохраняем место страницы и её оригинал для ручной сверки.
            if(err||(!photo&&!text.trim()))send(422);
            else send(200,text.trim()||'□');
            done();
          });
        child.stdin.on('error',()=>{});
        child.stdin.end(input);
        res.once('close',()=>{if(!res.writableEnded)child.kill('SIGKILL');});
      });
    }catch{send(400);}
    finally{busy=false;}
  });
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  recognition().listen(port,'127.0.0.1',()=>console.log('Локальное распознавание на Mac запущено. Для остановки нажмите Ctrl+C.'));
