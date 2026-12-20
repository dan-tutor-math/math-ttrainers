// Показываем локальную версию только этому браузеру на Mac.
// Сервер моста и журнал Git не входят в раздачу файлов сайта.
import {createServer} from 'node:http';
import {realpath,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {extname,resolve} from 'node:path';

const types=new Map(Object.entries({
  '.html':'text/html', '.js':'application/javascript', '.css':'text/css', '.json':'application/json',
  '.woff2':'font/woff2', '.woff':'font/woff', '.ttf':'font/ttf', '.svg':'image/svg+xml',
  '.webp':'image/webp', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg',
  '.gif':'image/gif', '.avif':'image/avif', '.ico':'image/x-icon', '.pdf':'application/pdf',
  '.webmanifest':'application/manifest+json', '.wasm':'application/wasm', '.mp3':'audio/mpeg'
}));
export function preview(){
  const root=fileURLToPath(new URL('../',import.meta.url));
  return createServer(async(req,res)=>{
    const reject=()=>{res.writeHead(404);res.end();};
    try{
      if(req.headers.host!=='127.0.0.1:19875' || !['GET','HEAD'].includes(req.method))return reject();
      const path=decodeURIComponent(new URL(req.url,'http://127.0.0.1:19875').pathname).slice(1)||'index.html';
      const type=path==='downloads/Mathh-Side-mac.zip'?'application/zip':types.get(extname(path));
      if(!type || path.split('/').some(s=>s.startsWith('.')) || /^(mathh-bridge|astra-gateway)\//.test(path))return reject();
      const file=resolve(root,path);
      if(!file.startsWith(root) || file!==await realpath(file) || !(await stat(file)).isFile())return reject();
      res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',
        'Content-Security-Policy':"frame-ancestors 'self'",'Cross-Origin-Resource-Policy':'same-origin'});
      if(req.method==='HEAD')return res.end();
      createReadStream(file).on('error',()=>res.destroy()).pipe(res);
    }catch{reject();}
  });
}
