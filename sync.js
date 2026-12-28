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
 if(code?.type==='secret'&&code.algorithm?.name==='AES-GCM')return code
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
 if(autoBusy)return toast('Идёт сверка, попробуй через несколько секунд')
 if(pair){
  modal('Синхронизация',autoControls()+'<small>Сверка при открытии и после правок. При отсутствии сети записи остаются здесь. Для переноса файла отключи автосинхронизацию</small>');return
 }
 if(cloudSession&&Date.now()>=cloudSession.until)cloudSession=null
 modal('Синхронизация',autoControls()+(cloudSession?'<p>✓ Dropbox подключён на этот сеанс</p>':'<p>Для второго устройства используй уже сохранённый ключ</p>')+'<small>Защищённая копия включает записи и фото. PIN остаётся на устройстве. Сохрани ключ отдельно от файла — без него копию нельзя открыть</small>'+
 '<label>Ключ копии<input id=cloudKey type=password autocomplete=off autocapitalize=none spellcheck=false></label>'+
 '<button type=button id=copyKey class=newPlan>Скопировать ключ</button><small id=copyStatus role=status></small>'+
 btn('Создать новый ключ','showKey()','newPlan')+
 '<button id=sealFile class=newPlan>Скачать защищённую копию</button><label>Открыть копию на этом устройстве<input type=file id=openFile accept=".bin"></label>'+
 (dropboxApp?(cloudSession?'<button id=exchange class=primary>Сверить с Dropbox</button>'+btn('Отключить сеанс','cloudSession=null;cloudMenu()') :''):'<p>Облачная синхронизация пока не подключена</p>')+
 '<p id=cloudResult role=status></p><div id=cloudChoice></div>')
 const msg=$('#cloudResult'),choices=$('#cloudChoice'),input=$('#cloudKey')
 const status=$('#copyStatus')
 $('#copyKey').onclick=()=>copyCloudKey(input,status)
 if($('#enableAuto'))$('#enableAuto').onclick=()=>run(enablePair)
 let busy=false
 async function run(action){
  if(busy)return
  busy=true;msg.textContent='Проверяю…';choices.replaceChildren()
  const cancel=D.oncancel;D.oncancel=e=>e.preventDefault()
  const buttons=D.querySelectorAll('button,input');buttons.forEach(b=>b.disabled=true)
  try{const code=input.value.trim();await cryptoKey(code);await action(code)}
  catch(e){
   const errors={missing:'Предыдущая копия не найдена. Проверь аккаунт',conflict:'Записи различаются. Сначала нажми «Сверить с Dropbox» и сохрани местную версию',key:'Вставь ключ копии целиком — 43 символа',race:'Записи изменились. Повтори сверку с тем же ключом',expired:'Сеанс истёк. Сохрани ключ, затем заново открой синхронизацию и подключи Dropbox',denied:'Dropbox не дал доступ. Проверь разрешения на чтение и запись',revision:'Dropbox не вернул версию файла. Запись остановлена',decrypt:'Копия не открылась. Проверь исходный ключ. Облачный файл не изменён',read:'Не удалось прочитать копию из Dropbox',write:'Dropbox не подтвердил запись. Повтори сверку с тем же ключом',network:'Нет ответа от Dropbox. Проверь сеть и повтори с тем же ключом'}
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
 rememberSession();if(pair)return; if(!D.open)cloudMenu();else toast('Dropbox подключён на этот сеанс')
}

const syncSlot=key+'-auto-v1'
let pair=null,autoBusy=false,autoTimer,autoAgain=false,autoState='',staleTab=false
function stateLabel(text){
 autoState=text
 for(const id of ['#syncBadge','#syncStatus']){
  const node=$(id)
  if(node)node.textContent=text
 }
}
function badge(){
 return dropboxApp&&autoState?'<button id=syncBadge style="display:block;font-size:13px;color:var(--a);padding:10px 0" onclick="cloudMenu()">'+esc(autoState)+'</button>':''
}
function sessionReady(){return cloudSession&&cloudSession.until>Date.now()+5000}
function autoControls(){
 if(!dropboxApp)return ''
 const connect=btn('Подключить Dropbox','cloudLogin()','newPlan')
 if(!pair)return (sessionReady()?'<button id=enableAuto class=primary>Включить автосинхронизацию</button><p>Вставь прежний ключ на каждом устройстве один раз. Сохрани его отдельно на случай смены устройства</p>':connect)
 return '<p id=syncStatus role=status>'+esc(autoState)+'</p>'+
 (autoState.includes('Две версии')&&sessionReady()?btn('Сравнить версии','resolveAuto()','newPlan'):'')+
 (sessionReady()?btn('Проверить сейчас','D.close();queueAuto(0)','newPlan'):connect)+
 btn('Отключить и забыть ключ','forgetPair()','newPlan')
}
async function forgetPair(){
 if(!confirm('Отключить обмен на этом устройстве? Для повтора понадобится ключ копии. Записи останутся на месте'))return
 await photoOp('delete',syncSlot)
 clearTimeout(autoTimer);pair=null;cloudSession=null;autoState=''
 sessionStorage.removeItem(syncSlot);localStorage.removeItem(syncSlot)
 D.close();render()
}
async function enablePair(code){
 if(!sessionReady())throw Error('expired')
 if(!confirm('Доверяешь этому устройству? Браузер запомнит ключ для автоматической передачи зашифрованных записей и фото в Dropbox. Сохрани исходный ключ отдельно'))return
 const before=localStorage.getItem(key),pack=await packBackup()
 checkBackup(pack)
 const secret=await cryptoKey(code),here=await packId(pack),remote=await cloudRead()
 let there=null
 if(remote){
  const decoded=await openPack(remote.bytes,secret).catch(()=>{throw Error('decrypt')})
  there=await packId(decoded)
 }
 let decision=syncDecision(localStorage.getItem(cloudBase),here,there)
 if(decision==='conflict'&&!localStorage.getItem(cloudBase)&&confirm('На этом устройстве другая версия. Сохранить местные записи для отката и принять копию из Dropbox?'))decision='firstPull'
 if(decision==='conflict'||decision==='missing')throw Error(decision)
 if(before!==localStorage.getItem(key)||staleTab||!local)throw Error('race')
 if(decision==='create'){
  if(!confirm('Создать первую защищённую копию в Dropbox с этого устройства?'))return
  await cloudWrite(await sealPack(pack,secret))
 }
 if(decision==='same'||decision==='create')localStorage.setItem(cloudBase,here)
 const record={secret,id:randomCode(),app:dropboxApp,path:cloudPath}
 await photoOp('put',syncSlot,record)
 localStorage.setItem(syncSlot,record.id)
 pair=record
 rememberSession()
 if(decision==='firstPull'){
  try{
   await unpackBackup(await openPack(remote.bytes,secret),before)
   localStorage.setItem(cloudBase,there)
   location.reload();return
  }catch(e){stateLabel('Две версии · выбери вручную');throw e}
 }
 stateLabel('↻ Проверяю Dropbox')
 D.close();render();queueAuto(0)
}
async function resolveAuto(){
 const record=pair,original=localStorage.getItem(key)
 modal('Две версии','<p id=resolveStatus>Сравниваю записи…</p><div id=resolveOptions></div>')
 const info=$('#resolveStatus'),box=$('#resolveOptions')
 try{
  const pack=await packBackup(),remote=await cloudRead()
  const other=await openPack(remote.bytes,record.secret)
  const there=await packId(other),here=await packId(pack)
  if(!info.isConnected||record!==pair)return
  info.style.whiteSpace='pre-line'
  info.textContent='На устройстве\n'+backupSummary(pack.data)+'\n\nDropbox · '+new Date(other.created).toLocaleString('ru')+'\n'+backupSummary(other.data)
  box.innerHTML='<p>Сохрани обе зашифрованные версии по очереди. Для открытия нужен исходный ключ</p><button class=newPlan>Скачать местную</button><button class=newPlan>Скачать из Dropbox</button><button disabled class=newPlan>Принять версию Dropbox</button><button disabled class=newPlan>Передать местную версию</button>'
  const [a,b,c,d]=box.querySelectorAll('button')
  const localFile=await sealPack(pack,record.secret)
  let first=false,second=false
  a.onclick=()=>{downloadCloud(localFile);first=true;if(second)c.disabled=d.disabled=false}
  b.onclick=()=>{downloadCloud(new Blob([remote.bytes]));second=true;if(first)c.disabled=d.disabled=false}
  async function choose(pull){
   if(!first||!second||!confirm('Обе копии скачаны? Заменить '+(pull?'записи устройства версией Dropbox?':'копию Dropbox записями устройства?')))return
   c.disabled=d.disabled=true
   try{
    if(record!==pair||staleTab||localStorage.getItem(key)!==original||(await cloudRead())?.rev!==remote.rev||!info.isConnected)throw Error()
    if(pull)await unpackBackup(other,original,()=>info.isConnected&&pair===record)
    else await cloudWrite(localFile,remote.rev)
    localStorage.setItem(cloudBase,pull?there:here)
    if(pull)location.reload()
    else{D.close();queueAuto(0)}
   }catch{info.textContent='Не удалось подтвердить замену. Повтори сверку'}
  }
  c.onclick=()=>choose(true);d.onclick=()=>choose(false)
 }catch{info.textContent='Не удалось сравнить. Проверь подключение'}
}
function rememberSession(){
 if(pair&&sessionReady())try{sessionStorage.setItem(syncSlot,JSON.stringify({...cloudSession,id:pair.id}))}catch{}
}
function queueAuto(delay=1800){
 if(!pair)return
 clearTimeout(autoTimer)
 if(staleTab)return stateLabel('Открой планер заново · другая вкладка изменила записи')
 if(!local)return stateLabel('Не удалось сохранить на устройстве')
 if(!navigator.onLine)return stateLabel('Без сети · записи на устройстве')
 if(!sessionReady())return stateLabel('Подключи Dropbox · ключ сохранён')
 if(autoBusy){autoAgain=true;return}
 if(delay)stateLabel('Ожидает сверки')
 autoTimer=setTimeout(autoCycle,delay)
}
function canApply(record,original){
 return record===pair&&!staleTab&&local&&!D.open&&!document.hidden&&
 !document.activeElement?.matches('input,textarea,select,[contenteditable]')&&
 localStorage.getItem(syncSlot)===record.id&&localStorage.getItem(key)===original
}
async function autoCycle(){
 if(autoBusy||!pair||staleTab||!local)return
 if(!sessionReady()||!navigator.onLine)return queueAuto()
 const record=pair,original=localStorage.getItem(key)
 if(!canApply(record,original)){stateLabel('Сверка после закрытия формы');return}
 autoBusy=true;autoAgain=false
 try{
  stateLabel('↻ Проверяю Dropbox')
  const base=localStorage.getItem(cloudBase)
  const remote=await cloudRead()
  if(!remote){stateLabel('Копия не найдена · проверь Dropbox');return}
  const other=await openPack(remote.bytes,record.secret).catch(()=>{throw Error('decrypt')})
  const there=await packId(other)
  const pack=await packBackup();checkBackup(pack)
  const here=await packId(pack)
  if(!canApply(record,original)||base!==localStorage.getItem(cloudBase))throw Error('race')
  const decision=syncDecision(base,here,there)
  if(decision==='conflict'){
   stateLabel('Две версии · выбери вручную')
   return
  }
  if(decision==='pull'){
   await unpackBackup(other,original,()=>canApply(record,original)&&base===localStorage.getItem(cloudBase))
   localStorage.setItem(cloudBase,there)
   rememberSession()
   location.reload();return
  }
  if(decision==='push'){
   const body=await sealPack(pack,record.secret)
   if(!canApply(record,original))throw Error('race')
   await cloudWrite(body,remote.rev)
  }
  if(record!==pair||localStorage.getItem(cloudBase)!==base||localStorage.getItem(syncSlot)!==record.id)return
  localStorage.setItem(cloudBase,here)
  stateLabel('✓ Сверено · '+new Date().toLocaleTimeString('ru-RU'))
 }catch(e){
  if(record!==pair)return
  const messages={expired:'Подключи Dropbox · ключ сохранён',decrypt:'Ключ не подходит · сверка остановлена',denied:'Проверь разрешения Dropbox',race:'Записи изменились · повторю сверку'}
  stateLabel(messages[e.message]||'Нет ответа · записи на устройстве')
  if(['network','race','read','write'].includes(e.message)&&!D.open&&!document.hidden)autoTimer=setTimeout(autoCycle,30000)
 }finally{
  autoBusy=false
  if(autoAgain)queueAuto()
 }
}
async function startAuto(){
 const record=await photoOp('get',syncSlot)
 if(record&&record.id===localStorage.getItem(syncSlot)&&record.app===dropboxApp&&record.path===cloudPath){
  pair=record
  const cached=JSON.parse(sessionStorage.getItem(syncSlot)||'null')
  if(cached?.id===pair.id)cloudSession=cached
 }
 const callback=new URLSearchParams(location.search).has('state')
 if(callback)await cloudReturn()
 if(pair){
  if(!D.open){stateLabel('↻ Проверяю Dropbox');render()}
  queueAuto(0)
 }
}
if(dropboxApp&&typeof window!=='undefined'){
 window.addEventListener('focus',()=>queueAuto(500))
 window.addEventListener('online',()=>queueAuto(0))
 window.addEventListener('offline',()=>queueAuto(0))
 window.addEventListener('pageshow',()=>queueAuto(0))
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)queueAuto(0)})
 document.addEventListener('focusout',e=>{if(e.target.matches('textarea,input,select'))queueAuto()})
 D.addEventListener('close',()=>queueAuto(300))
 window.addEventListener('storage',e=>{
  if(e.key===key||e.key===syncSlot||e.key===null){
   staleTab=true;clearTimeout(autoTimer)
   if(!D.open)location.reload()
   else stateLabel('Другая вкладка изменила записи · открой планер заново')
  }
 })
 window.addEventListener('load',()=>startAuto().catch(()=>toast('Проверь подключение Dropbox и хранилище браузера')))
}
