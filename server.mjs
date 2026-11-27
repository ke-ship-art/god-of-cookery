import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const types={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',mjs:'text/javascript; charset=utf-8',webp:'image/webp'};
const port=Number(process.env.COOKERY_PORT??4173);
const server=createServer(async (request,response)=>{
  if (!['GET','HEAD'].includes(request.method)) {
    response.writeHead(405,{Allow:'GET, HEAD'}).end();
    return;
  }
  const resource=request.url?.split('?')[0];
  const pathname=resource==='/'?'/index.html':resource;
  const match=/^\/(?:index\.html|style\.css|src\/[a-z-]+\.mjs|assets\/[a-z-]+\.webp)$/.test(pathname);
  if (!match){
    response.writeHead(404).end('Not found');
    return;
  }
  try {
    const body=await readFile(new URL('.'+pathname,import.meta.url));
    response.writeHead(200,{
      'Content-Type':types[pathname.split('.').at(-1)],
      'Content-Length':body.length,
      'Cache-Control':'no-cache',
      'X-Content-Type-Options':'nosniff',
    }).end(request.method==='HEAD'?undefined:body);
  } catch (error) {
    response.writeHead(error.code==='ENOENT'?404:500).end();
  }
});
server.listen(port,'127.0.0.1',()=>{
  process.stdout.write('《中华食神》 http://127.0.0.1:'+server.address().port+'/\n');
});
