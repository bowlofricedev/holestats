const http=require('http'),fs=require('fs'),path=require('path')
const server=http.createServer((req,res)=>{
 const name=req.url.split('?')[0].slice(1)||'index.html'
 if(!/^[\w.-]+$/.test(name)||name.startsWith('.'))return res.writeHead(404).end()
 fs.readFile(path.join(__dirname,'public',name),(err,b)=>{
 if(err)return res.writeHead(404).end()
 res.setHeader('Content-Type',({json:'application/json',js:'text/javascript',html:'text/html',css:'text/css',svg:'image/svg+xml',webmanifest:'application/manifest+json',png:'image/png',woff2:'font/woff2'})[name.split('.').pop()]||'text/plain')
 res.end(b)
 })
})
module.exports=server
if(require.main===module)server.listen(4173,'127.0.0.1',()=>console.log('http://127.0.0.1:4173'))
