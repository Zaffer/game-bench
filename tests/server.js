export function serve(){
 const server=Bun.serve({hostname:'127.0.0.1',port:0,fetch(req){
 let f=new URL(req.url).pathname.slice(1)
 return f.includes('..')?new Response('',{status:400}):new Response(Bun.file('dist/'+(f||'index.html')))
 }})
 return {server,url:'http://127.0.0.1:'+server.port+'/'}
}
