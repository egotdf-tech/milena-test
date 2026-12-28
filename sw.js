const prefix='milena-shell-'+self.registration.scope+'@'
const version='0.15.2'
const cacheName=prefix+version
const root=self.registration.scope
const paths=['./','wheel.css','themes.png','wheel.js','planner.js','collection.js','reflection.js','personal.js','device.js','sync.js','manifest.webmanifest','m180.png','m192.png','m512.png']
const urls=paths.map(path=>new URL(path,root).href)
async function complete(){
 const cache=await caches.open(cacheName)
 return (await Promise.all(urls.map(url=>cache.match(url)))).every(Boolean)
}
async function installShell(){
 const files=await Promise.all(urls.map(async url=>{
  const response=await fetch(url,{cache:'reload',redirect:'error',credentials:'same-origin'})
  const type=response.headers.get('content-type')||''
  if(!response.ok||response.redirected)throw Error('Missing asset')
  if(url===root){
   if(!type.includes('text/html')||!(await response.clone().text()).includes('name="milena-release" content="'+version+'"'))throw Error('Wrong page')
  }else if(type.includes('text/html')||(url.endsWith('.js')&&!type.includes('javascript'))||(url.endsWith('.png')&&!type.includes('image/png')))throw Error('Wrong asset')
  return response
 }))
 const cache=await caches.open(cacheName)
 await Promise.all(files.map((file,i)=>cache.put(urls[i],file)))
 if(!await complete())throw Error('Offline copy incomplete')
}
self.addEventListener('install',event=>event.waitUntil(installShell()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('message',event=>{
 if(event.data==='check')event.waitUntil(complete().then(ok=>event.ports[0].postMessage({ok,version})))
})
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET')return
 const url=req.url===root+'index.html'?root:req.url
 if(!urls.includes(url))return
 event.respondWith((async()=>{
  try{return await fetch(req)}
  catch(e){
   const cached=await (await caches.open(cacheName)).match(url)
   if(!cached)throw e
   return cached
  }
 })())
})
