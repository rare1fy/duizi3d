import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
const root=fileURLToPath(new URL('.',import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.json':'application/json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.mp3':'audio/mpeg','.woff2':'font/woff2'};
const server=http.createServer((request,response)=>{
  try{
    const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);
    if(pathname==='/favicon.ico'){response.writeHead(204).end();return;}
    const file=path.resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
    if(!file.startsWith(root)||!mime[path.extname(file)]||!fs.statSync(file).isFile())throw Error();
    response.writeHead(200,{'Content-Type':mime[path.extname(file)],'Cache-Control':'no-cache'});fs.createReadStream(file).pipe(response);
  }catch{response.writeHead(404).end();}
});
server.listen(Number(process.env.PORT ?? 4317),'127.0.0.1',()=>{
  const url='http://127.0.0.1:'+server.address().port;
  console.log('3D消麻将  '+url);
  if(process.argv.includes('--open')&&process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{stdio:'ignore'});
});
