// Public app identifier only. Enable only for an App Folder registration on its own origin.
const dropboxApp='u6jhand3n1rsliz'
const cloudPath='/milena-test-v1.bin'
const cloudBase=key+'-cloud-base'
let cloudSession=null
function syncDecision(base,here,there){
 if(!there)return base?'missing':'create'
 if(here===there)return 'same'
 if(here===base)return 'pull'
 if(there===base)return 'push'
 return 'conflict'
}
function url64(bytes){
 return btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
}
function randomCode(){return url64(crypto.getRandomValues(new Uint8Array(32)))}
async function cloudHash(text){
 return url64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))
}
async function packId(pack){
 const data=structuredClone(pack.data)
 for(const obj of photosIn(data))obj.photo=await cloudHash(pack.pictures[obj.photo])
 delete data.pin
 return cloudHash(JSON.stringify(data))
}
async function cryptoKey(code){
 if(!/^[A-Za-z0-9_-]{43}$/.test(code))throw Error('key')
 const raw=Uint8Array.from(atob(code.replaceAll('-','+').replaceAll('_','/')+'='),c=>c.charCodeAt(0))
 if(url64(raw)!==code)throw Error('key')
 return crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
}
async function sealPack(pack,code){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv},await cryptoKey(code),new TextEncoder().encode(JSON.stringify(pack)))
 return new Blob([iv,sealed],{type:'application/octet-stream'})
}
async function openPack(buffer,code){
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:buffer.slice(0,12)},await cryptoKey(code),buffer.slice(12))
 const pack=JSON.parse(new TextDecoder().decode(plain))
 checkBackup(pack)
 return pack
}
function downloadCloud(file){
 const a=document.createElement('a');a.href=URL.createObjectURL(file)
 a.download='Milena-'+today()+'-'+Date.now()+'.bin';a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function cloudMenu(){
 if(cloudSession&&Date.now()>=cloudSession.until)cloudSession=null
 modal('Синхронизация',(cloudSession?'<p>✓ Dropbox подключён на этот сеанс</p>':'<p>Для теста сначала подключи Dropbox, затем создай ключ копии</p>')+'<small>Защищённая копия включает записи и фото. PIN остаётся на устройстве. Сохрани ключ отдельно от файла — без него копию нельзя открыть</small>'+
 '<label>Ключ копии<input id=cloudKey type=password autocomplete=off autocapitalize=none spellcheck=false></label>'+
 '<button type=button id=copyKey class=newPlan>Скопировать ключ</button><small id=copyStatus role=status></small>'+
 btn('Создать новый ключ','showKey()','newPlan')+
 '<button id=sealFile class=newPlan>Скачать защищённую копию</button><label>Открыть копию на этом устройстве<input type=file id=openFile accept=".bin"></label>'+
 (dropboxApp?(cloudSession?'<button id=exchange class=primary>Сверить с Dropbox</button>'+btn('Отключить сеанс','cloudSession=null;cloudMenu()') :btn('Подключить папку Dropbox','cloudLogin()','newPlan')):'<p>Облачная синхронизация пока не подключена</p>')+
 '<p id=cloudResult role=status></p><div id=cloudChoice></div>')
 const msg=$('#cloudResult'),choices=$('#cloudChoice'),input=$('#cloudKey')
 const status=$('#copyStatus')
 $('#copyKey').onclick=()=>copyCloudKey(input,status)
 let busy=false
 async function run(action){
  if(busy)return
  busy=true;msg.textContent='Проверяю…';choices.replaceChildren()
  const cancel=D.oncancel;D.oncancel=e=>e.preventDefault()
  const buttons=D.querySelectorAll('button,input');buttons.forEach(b=>b.disabled=true)
  try{const code=input.value.trim();await cryptoKey(code);await action(code)}
  catch(e){
   const errors={key:'Вставь ключ копии целиком — 43 символа',race:'Записи изменились. Повтори сверку с тем же ключом',expired:'Сеанс истёк. Сохрани ключ, затем заново открой синхронизацию и подключи Dropbox',denied:'Dropbox не дал доступ. Проверь разрешения на чтение и запись',revision:'Dropbox не вернул версию файла. Запись остановлена',decrypt:'Копия не открылась. Проверь исходный ключ. Облачный файл не изменён',read:'Не удалось прочитать копию из Dropbox',write:'Dropbox не подтвердил запись. Повтори сверку с тем же ключом',network:'Нет ответа от Dropbox. Проверь сеть и повтори с тем же ключом'}
   msg.textContent=errors[e.message]||'Проверка не завершена. Сохрани ключ и проверь резервную копию'
  }
  finally{busy=false;D.oncancel=cancel;buttons.forEach(b=>b.disabled=false);msg.scrollIntoView({block:"nearest"})}
 }
 function offer(pack,remote,original){
  msg.textContent='Копия от '+new Date(pack.created).toLocaleString('ru')+' · '+backupSummary(pack.data)
  const apply=document.createElement('button');apply.className='newPlan';apply.textContent='Заменить записи на устройстве'
  apply.onclick=()=>{if(confirm('Заменить записи? Предыдущую версию можно вернуть в разделе «Резервная копия»'))run(async()=>{
   if(localStorage.getItem(key)!==original)throw Error('race')
   await unpackBackup(pack,original)
   if(remote)localStorage.setItem(cloudBase,remote)
   location.reload()
  })}
  choices.append(apply)
 }
 input.oninput=()=>{status.textContent='';choices.replaceChildren();msg.textContent=''}
 $('#sealFile').onclick=()=>run(async code=>{
  const pack=await packBackup();checkBackup(pack);downloadCloud(await sealPack(pack,code))
  msg.textContent='Проверь загрузки и сохрани ключ отдельно'
 })
 const file=$('#openFile')
 file.onchange=()=>{const f=file.files[0];file.value='';if(f)run(async code=>{
  const original=localStorage.getItem(key)
  offer(await openPack(await f.arrayBuffer(),code),null,original)
 })}
 if($('#exchange'))$('#exchange').onclick=()=>run(async code=>{
  const original=localStorage.getItem(key),pack=await packBackup();checkBackup(pack)
  msg.textContent='Проверяю папку Dropbox…'
  const here=await packId(pack),cloud=await cloudRead()
  const other=cloud&&await openPack(cloud.bytes,code).catch(()=>{throw Error("decrypt")}),there=other&&await packId(other)
  if(localStorage.getItem(key)!==original)throw Error('race')
  const decision=syncDecision(localStorage.getItem(cloudBase),here,there)
  if(decision==='missing'){msg.textContent='Прежняя копия не найдена. Проверь аккаунт Dropbox';return}
  if(decision==='conflict'||decision==='pull'){
   offer(other,there,original)
   if(decision==='conflict'){
    msg.textContent='Версии различаются. Сначала сохрани местную копию. Данные не перезаписаны. '+msg.textContent
    const apply=choices.firstChild;apply.disabled=true
    const keep=document.createElement('button');keep.className='newPlan';keep.textContent='Скачать местную версию'
    keep.onclick=async()=>{downloadCloud(await sealPack(pack,code));apply.disabled=false}
    choices.prepend(keep)
   }
   return
  }
  if(decision!=='same'){
   if(!confirm('Передать зашифрованную копию записей и фото в папку приложения Dropbox?')){msg.textContent='Отменено';return}
   msg.textContent="Отправляю защищённую копию…"
   await cloudWrite(await sealPack(pack,code),cloud?.rev)
  }
  localStorage.setItem(cloudBase,here);msg.textContent=decision==='same'?'✓ Копия уже есть в Dropbox. Версии совпадают':'✓ Dropbox подтвердил сохранение копии · '+new Date().toLocaleTimeString('ru-RU')
 })
}
async function copyCloudKey(input,status){
 const value=input.value.trim()
 if(!value){status.textContent='Сначала вставь или создай ключ';return}
 if(!/^[A-Za-z0-9_-]{43}$/.test(value)){status.textContent='Проверь длину ключа — нужно 43 символа';return}
 try{
  await navigator.clipboard.writeText(value)
  status.textContent='✓ Ключ скопирован. Сохрани его в менеджере паролей'
 }catch{
  input.focus();input.select();input.setSelectionRange(0,input.value.length)
  status.textContent='Ключ выделен. Нажми Ctrl+C или ⌘C, на телефоне выбери «Копировать»'
 }
}
function showKey(){
 const input=$('#cloudKey')
 if(input.value&&!confirm('Создать другой ключ? Старые копии требуют прежний ключ'))return
 input.type='text';input.value=randomCode();input.oninput();input.focus();input.select()
 $('#copyStatus').textContent='Скопируй ключ до закрытия окна. Для второго устройства нужен этот же ключ'
}
async function cloudRequest(method,arg,body){
 if(!cloudSession||Date.now()>=cloudSession.until){cloudSession=null;throw Error('expired')}
 const response=await fetch('https://content.dropboxapi.com/2/files/'+method,{
  method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
  headers:{Authorization:'Bearer '+cloudSession.token,'Dropbox-API-Arg':JSON.stringify(arg),...(body?{'Content-Type':'application/octet-stream'}:{})},
  body,signal:AbortSignal.timeout(60000)
 }).catch(()=>{throw Error('network')})
 if(response.status===401){cloudSession=null;throw Error('expired')}
 if(response.status===403)throw Error('denied')
 return response
}
async function cloudRead(){
 const r=await cloudRequest('download',{path:cloudPath})
 if(r.status===409){
  const err=await r.json()
  if(err.error?.path?.['.tag']==='not_found'||err.error_summary?.startsWith('path/not_found/'))return null
 }
 if(!r.ok)throw Error('read')
 const rev=JSON.parse(r.headers.get('Dropbox-API-Result'))?.rev
 if(!rev)throw Error('revision')
 return {rev,bytes:await r.arrayBuffer()}
}
async function cloudWrite(body,rev){
 const r=await cloudRequest('upload',{path:cloudPath,mode:rev?{'.tag':'update',update:rev}:'add',autorename:false,strict_conflict:true},body)
 if(r.status===409)throw Error('race')
 if(!r.ok||!(await r.json()).rev)throw Error('write')
}
async function cloudLogin(){
 if(!dropboxApp)return
 const verifier=randomCode(),state=randomCode(),redirect=new URL('./',location.href).href
 const query=new URLSearchParams({client_id:dropboxApp,response_type:'code',redirect_uri:redirect,state,
 code_challenge_method:'S256',code_challenge:await cloudHash(verifier),scope:'files.content.read files.content.write'})
 sessionStorage.setItem(key+'-oauth',JSON.stringify({state,verifier,redirect,at:Date.now()}))
 location.assign('https://www.dropbox.com/oauth2/authorize?'+query)
}
async function cloudReturn(){
 const query=new URLSearchParams(location.search)
 if(!query.has('state'))return
 history.replaceState(null,'',location.pathname)
 const login=JSON.parse(sessionStorage.getItem(key+'-oauth')||'null')
 if(!login||login.state!==query.get('state')||Date.now()-login.at>600000)return
 sessionStorage.removeItem(key+'-oauth')
 if(!query.has('code')){toast('Вход в Dropbox отменён');return}
 const r=await fetch('https://api.dropboxapi.com/oauth2/token',{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
 body:new URLSearchParams({client_id:dropboxApp,grant_type:'authorization_code',code:query.get('code'),redirect_uri:login.redirect,code_verifier:login.verifier})})
 if(!r.ok)throw Error('oauth')
 const data=await r.json()
 if(!data.access_token||!data.expires_in)throw Error('oauth')
 cloudSession={token:data.access_token,until:Date.now()+1000*data.expires_in}
 if(!D.open)cloudMenu();else toast('Dropbox подключён на этот сеанс')
}
if(dropboxApp&&typeof location!=='undefined')cloudReturn().catch(()=>toast('Не удалось подключить Dropbox'))
