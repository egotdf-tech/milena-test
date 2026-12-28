// Inputs in the active card share validation and persistence with explicit submit.
function liveForm(f){
 if(!f?.addEventListener)return
 const note=document.createElement('small')
 note.className='saveNote';note.textContent='Автосохранение в этом браузере'
 f.prepend(note)
 const update=()=>{
  if(!f.isConnected||!D.open)return
  if(!f.checkValidity()||f.elements.namedItem('name')&&!f.elements.namedItem('name').value.trim()){
   note.textContent='Заполни обязательные поля для сохранения';return
  }
  if(f.dataset.loading||f.dataset.busy){f.dataset.queued='1';note.textContent='Сохранение…';return}
  note.textContent='Сохранение…'
  const warning=f.querySelector('.warning');if(warning)warning.textContent=''
  Promise.resolve(f.onsubmit({target:f,auto:true,preventDefault(){}})).then(()=>{
   note.textContent=warning?.textContent||!local?'Не сохранено':'✓ Сохранено в этом браузере'
  }).catch(()=>note.textContent='Не удалось сохранить')
 }
 f.autoSave=update
 f.addEventListener('input',e=>{if(e.target.name&&!e.isComposing)update()})
 f.addEventListener('compositionend',update)
}
function keepCard(){persistWheel();render()}
const norm=v=>String(v||'').toLowerCase().replaceAll('ё','е')
let matches=[]
function searchIndex(){
 const out=[],add=(kind,name,fields,open)=>out.push({kind,name,open,body:[kind,name,...fields.flat(Infinity)].filter(Boolean).join(' · ')})
 s.tasks.forEach((v,i)=>add(v.day?v.kind||'Задача':'Шаг',v.name,[v.cat,v.day,v.time,v.priority,v.state],()=>edit(i)))
 ;[goals,projects].forEach((list,k)=>list.forEach((v,i)=>add(k?'Проект':'Цель',v.name,[v.description,v.why,v.result,v.notes,v.cat,v.level,v.due,v.state],()=>planCard(!!k,i))))
 s.hab.forEach((v,i)=>add('Привычка',v.name,[v.unit],()=>habit(i)))
 shelfTypes.forEach((t,n)=>t.items.forEach((v,i)=>add(t.title,v.name,[v.cat,v.groups,v.notes,v.description,v.url,v.status,v.priority,n?'':statusLabels(v.cat).find(a=>a[0]===v.status)?.[1]],()=>{openShelf(n);entry(i)})))
 for(const [k,v] of Object.entries(months))if(v.focus)add('Фокус месяца',v.focus,[k],()=>{go(1);setPeriod(2,k+'-01')})
 const note=(m,d,lines)=>{if(lines.some(v=>v?.trim()))add('Дневник · '+periodNames[m],periodRange(d,m).label,[lines,d],()=>{go(3);switchTime(1,m,d)})}
 for(const [d,v] of Object.entries(s.notes))note(0,d,[v])
 for(const [k,v] of Object.entries(s.reviews))note(+k[0],k.slice(2),v)
 // Never disclose earlier assessments while a new one is in progress.
 for(const w of B.draft?[B.draft]:H){
 const open=()=>B.draft?startWheel():openWheel(w.id)
 add('Колесо баланса',w.name||w.day,[w.day,w.plan],open)
 w.axes.forEach((a,i)=>add('Колесо · '+w.day,a.name,[a.notes],()=>{if(B.draft)wheelStep(i);else{open();sector(w.id,i)}}))
 }
 return out
}
function searchAll(){
 modal('Поиск | Search','<input id=globalQ type=search placeholder="Что найти?" oninput="findAll(this.value)"><section id=found></section>')
 D.scrollTop=0;findAll('');$('#globalQ').focus()
}
function findAll(value){
 const q=norm(value.trim()),root=$('#found')
 matches=q?searchIndex().filter(r=>norm(r.body).includes(q)):[]
 root.innerHTML=!q?'<small>Планы, привычки, дневник, колесо баланса, библиотека и желания</small>':'<small>Найдено · '+matches.length+'</small>'+matches.map((r,i)=>{
 const start=Math.max(0,norm(r.body).indexOf(q)-26)
 return btn('<small>'+esc(r.kind)+'</small><br><b>'+esc(r.name)+'</b><br><small>'+esc(r.body.slice(start,start+90))+'</small>','openFound('+i+')','planRow')
 }).join('')
}
function openFound(i){const r=matches[i];matches=[];D.close();r.open()}
const backupTag='THE MILENA EDIT / 1'
const photosIn=data=>[...data.library,...data.wish].filter(x=>x.photo)
function readPhoto(blob){return new Promise((ok,fail)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=fail;reader.readAsDataURL(blob)})}
async function packBackup(){
 const data=JSON.parse(JSON.stringify(s));delete data.pin
 const pictures={}
 for(const x of photosIn(data)){
  const b=await photoOp('get',x.photo)
  if(!b)throw Error('Не найдена фотография. Копия не создана')
  pictures[x.photo]=await readPhoto(b)
 }
 return {format:backupTag,created:new Date().toISOString(),data,pictures}
}
function checkBackup(pack){
 const bad=()=>{throw Error('Файл повреждён или имеет другой формат')}
 const dict=v=>!!v&&typeof v==='object'&&!Array.isArray(v)
 const validDate=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&date(dt(d))===d
 if(!dict(pack)||pack.format!==backupTag||!dict(pack.data)||!dict(pack.pictures))bad()
 const x=pack.data,b=x.balance
 if(!dict(b)||!['signature','wildCard','dragon'].includes(x.theme)||!Number.isFinite(Date.parse(pack.created)))bad()
 for(const key of ['notes','months','reviews'])if(!dict(x[key]))bad()
 for(const list of [x.tasks,x.projects,x.hab,x.library,x.wish,b.goals,b.axes,b.history,x.cats])if(!Array.isArray(list))bad()
 if(!x.cats.every(v=>typeof v==='string'))bad()
 for(const t of [...x.tasks,...x.projects,...x.library,...x.wish,...b.goals,...b.axes,...x.hab]){
  if(!dict(t)||typeof t.name!=='string')bad()
  if(t.groups&&!Array.isArray(t.groups))bad()
 }
 for(const t of x.tasks)if(typeof t.day!=='string'||t.day&&!validDate(t.day)||t.time&&!/^\d\d:\d\d$/.test(t.time))bad()
 for(const g of [...b.goals,...x.projects])if(!/^\d+$/.test(g.uid)||g.due&&!validDate(g.due))bad()
 for(const item of [...x.library,...x.wish])if(!Array.isArray(item.groups))bad()
 for(const h of x.hab){
  if(!dict(h.log)||!Number.isFinite(h.max)||h.max<1)bad()
  for(const log of [h.log,h.targets||{}])for(const [d,n] of Object.entries(log))if(!validDate(d)||!Number.isFinite(n))bad()
 }
 for(const [d,v] of Object.entries(x.notes))if(!validDate(d)||typeof v!=='string')bad()
 for(const [d,a] of Object.entries(x.reviews))if(!/^[123]:/.test(d)||!validDate(d.slice(2))||!Array.isArray(a)||a.some(v=>v!=null&&typeof v!=='string'))bad()
 for(const [m,v] of Object.entries(x.months))if(!validDate(m+'-01')||!Array.isArray(v.ids)||!v.ids.every(id=>/^\d+$/.test(id)))bad()
 for(const w of [...b.history,...(b.draft?[b.draft]:[])]){
  if(!validDate(w.day)||!Array.isArray(w.axes)||!Number.isSafeInteger(w.id))bad()
  for(const a of w.axes)if(!Number.isSafeInteger(a.id)||!Array.isArray(a.notes)||a.value!=null&&(!Number.isInteger(a.value)||a.value<1||a.value>10))bad()
 }
 for(const k of ['seq'])if(x[k]!=null&&!Number.isSafeInteger(x[k]))bad()
 if(!Number.isSafeInteger(b.next)||b.axes.length<3||!b.axes.every(a=>Number.isSafeInteger(a.id)))bad()
 for(const h of x.hab)if(h.week!=null&&(!Number.isInteger(h.week)||h.week<0||h.week>6))bad()
 for(const w of [...b.history,...(b.draft?[b.draft]:[])]){
  if(w.axes.length<3||!Number.isInteger(w.step)||w.step<0||w.step>w.axes.length)bad()
  if(w.axes.some(a=>typeof a.name!=='string'||a.notes.some(n=>n!=null&&typeof n!=='string')))bad()
 }
 for(const v of [...x.library,...x.wish])if(v.url&&typeof v.url!=='string'||v.rating&&!/^[1-5]$/.test(v.rating))bad()
 for(const v of [...b.goals,...x.projects,...x.tasks,...x.wish,...x.library]){
  for(const k of ['name','description','notes','url','why','due','day','time','state','cat','level','priority','status','added','finished'])if(v[k]!=null&&typeof v[k]!=='string')bad()
 }
 for(const t of [...x.tasks,...b.goals])if(t.wheel&&(!Number.isInteger(t.wheel)||!Number.isInteger(t.axis)))bad()
 for(const item of photosIn(x))if(!/^[a-f0-9-]{36}$/i.test(item.photo)||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(pack.pictures[item.photo]))bad()
 delete x.pin
 return x
}
function backupSummary(x){return 'Задачи и шаги · '+x.tasks.length+'\nЦели · '+x.balance.goals.length+'   /   Проекты · '+x.projects.length+'\nПривычки · '+x.hab.length+'   /   Колёса · '+x.balance.history.length+'\nДневник · '+(Object.keys(x.notes).filter(k=>x.notes[k].trim()).length+Object.keys(x.reviews).length)+'\nБиблиотека и желания · '+(x.library.length+x.wish.length)+'   /   Фото · '+photosIn(x).length}
async function unpackBackup(pack,expected,guard){
 const data=checkBackup(pack),fresh=[]
 if(s.pin)data.pin=s.pin
 try{
  for(const obj of photosIn(data)){
   const str=atob(pack.pictures[obj.photo].split(',')[1])
   if(!str.startsWith('\xff\xd8'))throw Error('Повреждённое фото')
   const id=crypto.randomUUID(),blob=new Blob([Uint8Array.from(str,c=>c.charCodeAt(0))],{type:'image/jpeg'})
   const decoded=await createImageBitmap(blob);decoded.close()
   await photoOp('put',id,blob);fresh.push(id);obj.photo=id
  }
  const old=JSON.parse(JSON.stringify(s));delete old.pin
  await photoOp('put','previous-import',old)
  if((guard&&!guard())||(expected!==undefined&&localStorage.getItem(key)!==expected))throw Error('race')
  localStorage.setItem(key,JSON.stringify(data))
 }catch(err){await Promise.allSettled(fresh.map(id=>photoOp('delete',id)));throw err}
}
function backupMenu(){
 modal('Резервная копия | Backup','<p>'+backupSummary(s)+'</p><small>Файл содержит личные записи и фото без шифрования. Храни его в закрытом месте. PIN остаётся на устройстве.</small><p><button class=primary id=downloadCopy>Скачать копию</button></p><label>Восстановить из файла<input id=uploadCopy type=file accept=".json,application/json"></label><p id=backupMsg role=status></p><div id=restorePanel></div><div id=undoPanel></div>')
 const msg=$('#backupMsg'),down=$('#downloadCopy'),file=$('#uploadCopy'),panel=$('#restorePanel'),undo=$('#undoPanel')
 let busy=false
 function lockIO(v){busy=v;down.disabled=file.disabled=v;for(const b of D.querySelectorAll('button'))b.disabled=v}
 const fail=()=>{lockIO(false);msg.textContent='Операция не завершена. Проверь файл и свободное место. Текущие записи сохранены'}
 down.onclick=async()=>{
  lockIO(true);msg.textContent='Подготовка файла…'
  try{
   const pack=await packBackup();checkBackup(pack)
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(pack)],{type:'application/json'}));a.download='Milena-'+today()+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
   msg.textContent='Файл подготовлен. Проверь загрузки';lockIO(false)
  }catch{fail()}
 }
 file.onchange=async()=>{
  panel.replaceChildren();if(!file.files[0])return
  lockIO(true);msg.textContent='Проверка…'
  try{
   const pack=JSON.parse(await file.files[0].text()),data=checkBackup(pack)
   msg.textContent='Копия от '+new Date(pack.created).toLocaleString('ru')+' · '+backupSummary(data)
   panel.innerHTML='<p>Текущие данные будут заменены. Вернуться к предыдущей версии можно здесь же.</p><button class=primary>Заменить данные</button>'
   panel.querySelector('button').onclick=async()=>{
    if(!confirm('Заменить данные в этом браузере выбранной копией?'))return
    lockIO(true);msg.textContent='Восстановление…'
    try{await unpackBackup(pack);location.reload()}catch{fail()}
   };lockIO(false)
  }catch{fail()}
 }
 photoOp('get','previous-import').then(old=>{
  if(!old||!undo.isConnected)return
  undo.innerHTML='<button class=newPlan>Вернуть данные до восстановления</button>'
  undo.querySelector('button').onclick=async()=>{
   if(busy||!confirm('Вернуть предыдущие данные? Изменения после восстановления заменятся.'))return
   lockIO(true)
   try{if(s.pin)old.pin=s.pin;localStorage.setItem(key,JSON.stringify(old));await photoOp('delete','previous-import');location.reload()}catch{fail()}
  }
 }).catch(()=>{})
}
