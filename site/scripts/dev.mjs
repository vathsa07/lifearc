import {createServer} from 'node:http';
import worker from '../dist/server/index.js';
// Managed preview serves anonymous UI only; platform identity and D1 are hosted.
const flag=(name,fallback)=>{const i=process.argv.indexOf(name);return i>=0?process.argv[i+1]:fallback};const port=Number(flag('--port',process.env.PORT||4173));const host=flag('--host','127.0.0.1');
createServer(async(req,res)=>{
 try{
 const url='http://'+req.headers.host+req.url;
 const h=new Headers(req.headers);
 h.delete('oai-authenticated-user-id');h.delete('oai-authenticated-user-email');
 const input=new Request(url,{method:req.method,headers:h,...(['GET','HEAD'].includes(req.method)?{}:{body:req,duplex:'half'})});
 const response=await worker.fetch(input,{});
 res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.writeHead(500);res.end('Preview error')}
}).listen(port,host,()=>console.log('LifeArc preview port '+port));
