s.library??=[]
const shelfTypes=[
 {title:'Библиотека',en:'My Collection',items:s.library,categories:['Книги','Фильмы','Сериалы','Места и заведения','Мероприятия','Курсы и обучение'],statuses:['Хочу','В процессе','Завершено','Не актуально']},
 {title:'Желания',en:'Wishlist',items:s.wish,categories:['Путешествия','Покупки','Впечатления','Обучение','Карьера','Здоровье и спорт','Отношения','Дом','Маленькие радости'],statuses:['Идея','В планах','Реализуется','Исполнено','Не актуально']}
]
for(const w of s.wish){w.status??=w.done?'Исполнено':'Идея';w.groups??=[]}
let shelf=0,filters={},returnPage=0
const wishlist=()=>openShelf(1)
function openShelf(n){
 if(page!==6)returnPage=page
 shelf=n;filters={};page=6;day=today();D.close();render();scrollTo(0,0)
}
// Photos live separately from planner text to avoid filling the localStorage quota.
let photosDB
function photos(){
 if(!photosDB)photosDB=new Promise((ok,fail)=>{
 const req=indexedDB.open('milena-test-014-covers',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('covers')
 req.onsuccess=()=>ok(req.result)
 req.onerror=()=>fail(req.error)
 })
 return photosDB
}
async function photoOp(op,k,v){
 const db=await photos()
 return new Promise((ok,fail)=>{
 const tx=db.transaction('covers',op==='get'?'readonly':'readwrite'),store=tx.objectStore('covers')
 const req=op==='put'?store.put(v,k):store[op](k)
 tx.oncomplete=()=>ok(req.result)
 tx.onabort=()=>fail(tx.error)
 })
}
function showPhoto(el,blob){
 if(!blob||!el.isConnected)return
 const img=new Image(),url=URL.createObjectURL(blob)
 img.alt='';img.onload=img.onerror=()=>URL.revokeObjectURL(url)
 img.src=url;el.replaceChildren(img)
}
async function resizeCover(file){
 let img=new Image(),url=URL.createObjectURL(file)
 try{
 img.src=url;await img.decode()
 let canvas=document.createElement('canvas'),scale=Math.min(1,1200/Math.max(img.naturalWidth,img.naturalHeight))
 canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale))
 let ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height)
 return await new Promise((ok,fail)=>canvas.toBlob(b=>b?ok(b):fail(),'image/jpeg',.84))
 }finally{URL.revokeObjectURL(url)}
}
const allCats=t=>[...new Set([...t.categories,...t.items.map(x=>x.cat).filter(Boolean)])]
const allGroups=t=>[...new Set(t.items.flatMap(x=>x.groups||[]))]
function fitsShelf(x,f){
 return (!f.q||x.name.toLowerCase().includes(f.q.trim().toLowerCase()))&&(!f.group||x.groups.includes(f.group))&&(!f.cat||x.cat===f.cat)&&(!f.status||x.status===f.status)
}
function shelfPage(){
 if(!shelf)return libraryPage()
 const t=shelfTypes[shelf]
 const filter=(label,k,list)=>'<select aria-label="'+label+'" onchange="filters.'+k+'=this.value;drawShelf()">'+options([['',label],...list],filters[k])+'</select>'
 return btn('‹ Назад','go('+returnPage+')')+'<div class=modes>'+shelfTypes.map((v,i)=>btn(v.title,'openShelf('+i+')',i===shelf?'active':'')).join('')+'</div><div class=row>'+title(t.title,t.en)+plus('entry()')+'</div><button class=newPlan onclick="entry()">＋ '+(shelf?'Добавить желание':'Добавить в библиотеку')+'</button>'+
 (t.items.length?'<input type=search aria-label="Поиск по названию" placeholder="Поиск по названию" value="'+esc(filters.q||'')+'" oninput="filters.q=this.value;drawShelf()"><div class=sieve>'+filter('Категории','cat',allCats(t))+filter('Статусы','status',t.statuses)+'</div>'+(allGroups(t).length?filter('Подборки','group',allGroups(t)):'')+'<div id=gallery></div>':'<div class=firstCover><small>THE MILENA EDIT</small><p>'+(shelf?'What would you love<br>to make room for?':'Books to read<br>Places to go<br>Stories to remember')+'</p><small>'+ (shelf?'Начни с названия желания':'Книги, фильмы, места, курсы и события')+'</small></div>')
}
function drawShelf(){
 if(!shelf)return drawLibrary()
 const root=$('#gallery');if(!root)return
 const t=shelfTypes[shelf]
 root.innerHTML=t.items.map((x,i)=>({x,i})).reverse().filter(({x})=>fitsShelf(x,filters)).map(({x,i})=>{
 let cover='<span class=paper data-slot="'+i+'"><small>№ '+String(i+1).padStart(2,'0')+'</small><b>'+esc(x.name)+'</b><small>'+esc(x.cat||t.en)+'</small></span>'
 return btn(cover+'<b>'+esc(x.name)+'</b><small>'+esc([x.status,x.rating?'★ '+x.rating+'/5':'',shelf?x.priority:''].filter(Boolean).join(' · '))+'</small>'+(shelf&&+x.cost?'<progress max="'+Number(x.cost)+'" value="'+Number(x.saved||0)+'"></progress><small>'+Number(x.saved||0).toLocaleString('ru')+' из '+Number(x.cost).toLocaleString('ru')+' ₽</small>':''),'entry('+i+')','shelfCard')
 }).join('')||'<p>Ничего не найдено</p>'
 for(const el of root.querySelectorAll('[data-slot]')){
 const k=t.items[el.dataset.slot].photo
 if(k)photoOp('get',k).then(b=>showPhoto(el,b)).catch(()=>toast('Не удалось открыть фото'))
 }
}
function entry(i=-1,review=false){
 const n=shelf,t=shelfTypes[n],initial=t.items[i]||(n?{}:{cat:filters.cat||''}),end=n?'Исполнено':'Завершено'
 let old=initial,photo,revision=0
 const photoTools='<div class=row><div class=thumb>✧</div><div><label class=fileBtn>＋ '+(n?'Фотография':'Обложка')+'<input type=file accept="image/*"></label><button type=button class=removePhoto>Убрать фото</button></div></div>'
 modal(i<0?t.title:esc(old.name),'<form class="planForm entryForm">'+input('Название','name',old.name,'text','required maxlength=160')+photoTools+
 input('Категория','cat',old.cat,'text','list=categoryList maxlength=80 placeholder="Выбери или впиши свою"')+'<datalist id=categoryList>'+options(allCats(t))+'</datalist>'+pick('Статус','status',n?t.statuses:statusLabels(old.cat),old.status)+
 (n?pick('Приоритет','priority',['Хочу','Очень хочу','Мечта'],old.priority):'<div>Моя оценка<input type=hidden name=rating value="'+esc(old.rating||'')+'">'+starBar(-1,old.rating)+'</div>'+area('Мои впечатления','notes',old.notes))+
 '<details '+(i>=0?'open':'')+'><summary>Подборки, '+(n?'бюджет, ':'')+'ссылка и заметки</summary>'+
 input('Подборки через запятую','groups',(old.groups||[]).join(', '),'text','list=groupList')+'<datalist id=groupList>'+options(allGroups(t))+'</datalist>'+
 (n?input('Стоимость, ₽','cost',old.cost,'number','min=0 step=0.01')+input('Накоплено, ₽','saved',old.saved,'number','min=0 step=0.01'):'')+
 input('Ссылка','url',old.url,'url','placeholder="https://"')+(/^https?:\/\//i.test(old.url)?'<a target=_blank rel="noopener noreferrer" href="'+esc(old.url)+'">Открыть ссылку ↗</a>':'')+area('Описание','description',old.description)+(n?area('Заметки','notes',old.notes):'')+input('Добавлено','added',old.added||today(),'date')+input(n?'Исполнено':'Завершено','finished',old.finished,'date')+'</details><p class=warning></p><button class=primary>Сохранить</button><div class=tools><button value=task>＋ Задача</button><button value=event>＋ Событие</button>'+(n?'<button value=goal>＋ Цель</button>':'')+'</div></form>'+(i>=0?btn('Удалить запись','deleteEntry('+i+')'):''))
 D.scrollTop=0
 const f=D.querySelector('form'),file=f.querySelector('[type=file]'),thumb=f.querySelector('.thumb'),remove=f.querySelector('.removePhoto'),warn=f.querySelector('.warning')
 if(!n){
  if(review)f.querySelector('[name=notes]').focus()
  f.querySelector('[name=cat]').oninput=e=>{
   const field=f.querySelector('[name=status]')
   field.innerHTML=options(statusLabels(e.target.value),field.value)
  }
 }
 remove.hidden=!old.photo
 if(old.photo)photoOp('get',old.photo).then(b=>{if(!revision)showPhoto(thumb,b)}).catch(()=>warn.textContent='Не удалось открыть фото')
 remove.onclick=()=>{revision++;delete f.dataset.loading;photo=null;file.value='';thumb.textContent='✧';remove.hidden=true;warn.textContent='';f.autoSave()}
 file.onchange=async()=>{
 if(!file.files[0])return
 const rev=++revision;warn.textContent='Подготовка фото…';f.dataset.loading='1'
 try{const b=await resizeCover(file.files[0]);if(rev===revision){photo=b;showPhoto(thumb,b);remove.hidden=false;warn.textContent=''}}
 catch{warn.textContent='Не удалось прочитать фото. Попробуй JPEG или PNG'}
 finally{if(rev===revision){delete f.dataset.loading;if(photo)f.autoSave()}}
 }
 liveForm(f)
 f.onsubmit=async e=>{
 e.preventDefault();if(f.dataset.loading||f.dataset.busy)return
 const action=e.submitter?.value,x={...old,...Object.fromEntries(new FormData(f))}
 x.name=x.name.trim();x.cat=x.cat.trim()
 if(!x.name||x.url&&!/^https?:\/\//i.test(x.url)){warn.textContent='Проверь название и ссылку HTTP или HTTPS';return}
 x.groups=[...new Set(x.groups.split(',').map(v=>v.trim()).filter(Boolean))]
 x.done=x.status===end;x.finished=x.done?(x.finished||today()):''
 if(x.finished&&x.added&&x.finished<x.added){warn.textContent='Дата завершения раньше добавления';return}
 f.dataset.busy='1'
 try{
 if(photo){x.photo=crypto.randomUUID();await photoOp('put',x.photo,photo)}
 if(photo===null)delete x.photo
 const items=t.items.slice();items[i<0?items.length:i]=x
 localStorage.setItem(key,JSON.stringify({...s,[n?'wish':'library']:items}))
 t.items[i<0?t.items.length:i]=x;queueAuto()
 }catch{delete f.dataset.busy;warn.textContent='Не удалось сохранить. Проверь свободное место в браузере';return}
 if(old.photo&&old.photo!==x.photo)photoOp('delete',old.photo).catch(()=>{})
 if(i<0)i=t.items.length-1
 old=x;photo=undefined;delete f.dataset.busy
 if(!f.isConnected)return
 if(e.auto){render();if(f.dataset.queued){delete f.dataset.queued;f.autoSave()}return}
 filters={};D.close();render()
 if(action==='goal')goal(-1,{name:x.name,description:x.description,why:x.notes})
 else if(action)edit(-1,{name:x.name,kind:action==='event'?'Событие':'Задача',day:today()})
 else if(n&&x.done&&!old.done)toast(phrases[s.theme][4])
 }
}
function deleteEntry(i){
 if(!confirm('Удалить запись и её фото? Созданные планы сохранятся.'))return
 let [x]=shelfTypes[shelf].items.splice(i,1);filters={};save()
 if(x.photo&&local)photoOp('delete',x.photo).catch(()=>{})
}

// Library uses its own list and editorial controls. Stored status values stay compatible.
const libTypes=()=>['',...allCats(shelfTypes[0])]
function statusLabels(cat){
 const verbs={'Книги':['Хочу прочитать','Читаю','Прочитано'],'Фильмы':['Хочу посмотреть','Смотрю','Просмотрено'],'Сериалы':['Хочу посмотреть','Смотрю','Просмотрено'],'Места и заведения':['Хочу посетить','В планах','Посетила'],'Мероприятия':['Хочу пойти','В планах','Посетила'],'Курсы и обучение':['Хочу пройти','Прохожу','Пройдено']}
 return shelfTypes[0].statuses.map((status,j)=>[status,verbs[cat]?.[j]||status])
}
function libraryPage(){
 const groups=allGroups(shelfTypes[0])
 return '<section class=lib>'+btn('‹ Назад','go('+returnPage+')')+'<div class=row>'+title('Библиотека','My Collection')+btn('＋ Добавить','entry()','primary')+'</div>'+
 '<div class=libCats>'+libTypes().map((c,j)=>btn(esc(c||'Все')+' <small>'+s.library.filter(x=>!c||x.cat===c).length+'</small>','libCategory('+j+')',(filters.cat||'')===c?'active':'')).join('')+'</div>'+
 '<input type=search aria-label="Поиск по названию" placeholder="Поиск по названию" value="'+esc(filters.q||'')+'" oninput="filters.q=this.value;drawShelf()">'+
 '<div class=sieve><select aria-label="Статус" onchange="filters.status=this.value;drawShelf()">'+options([['','Все статусы'],...statusLabels(filters.cat)],filters.status)+'</select><select aria-label="Оценка" onchange="filters.stars=this.value;drawShelf()">'+options([['','Все оценки'],['0','Без оценки'],...[5,4,3,2,1].map(n=>[String(n),'★'.repeat(n)])],filters.stars)+'</select></div>'+
 (groups.length?'<select aria-label="Подборки" onchange="filters.group=this.value;drawShelf()">'+options([['','Все подборки'],...groups],filters.group)+'</select>':'')+'<div id=libList></div></section>'
}
function libCategory(j){filters={cat:libTypes()[j]};render()}
function starBar(i,value){
 return '<div class=stars role=group aria-label="Моя оценка">'+[1,2,3,4,5].map(n=>'<button type=button aria-label="Оценка '+n+' из 5" aria-pressed="'+(+value===n)+'" onclick="rateEntry('+i+','+n+')">'+(n<=+value?'★':'☆')+'</button>').join('')+'</div>'
}
function rateEntry(i,n){
 if(i<0){
  const field=D.querySelector('[name=rating]')
  field.value=+field.value===n?'':String(n)
  D.querySelector('.stars').outerHTML=starBar(-1,field.value)
 }else{
  const x=s.library[i];x.rating=+x.rating===n?'':String(n)
  persistWheel();drawLibrary()
 }
}
function libStatus(i,v){
 const x=s.library[i]
 x.status=v;x.done=v==='Завершено';x.finished=x.done?(x.finished||today()):''
 persistWheel();drawLibrary()
}
function libSchedule(i){
 const x=s.library[i]
 edit(-1,{name:x.name,day:today(),kind:['Мероприятия','Места и заведения'].includes(x.cat)?'Событие':'Задача'})
}
function drawLibrary(){
 const root=$('#libList');if(!root)return
 const rows=s.library.map((x,i)=>({x,i})).reverse().filter(({x})=>fitsShelf(x,filters)&&(!filters.stars||+filters.stars===Number(x.rating||0)))
 if(!rows.length){
 root.innerHTML=s.library.length?'<p>По этим условиям ничего нет</p>'+btn('Сбросить фильтры','libCategory(0)','newPlan'):
 '<div class=libIntro><div aria-hidden=true>☆ ☆ ☆ ☆ ☆</div><h2>Что добавить первым?</h2><p>Выбери категорию или просто введи название. Оценить запись и записать впечатления можно позже.</p>'+btn('＋ Добавить запись','entry()','primary')+'</div>'
 return
 }
 root.innerHTML=rows.map(({x,i})=>{
 let cover='<span class=libCover data-slot="'+i+'">'+esc(Array.from(x.name)[0]||'M')+'</span>'
 return '<article class=libItem>'+btn(cover,'entry('+i+')','coverButton')+'<div class=libText><small>'+esc(x.cat||'Моя коллекция')+'</small>'+btn(esc(x.name),'entry('+i+')','libTitle')+starBar(i,x.rating)+
 '<select aria-label="Статус записи" onchange="libStatus('+i+',this.value)">'+options(statusLabels(x.cat),x.status)+'</select></div>'+
 (x.groups?.length?'<small class=wide>'+esc(x.groups.join(' · '))+'</small>':'')+
 (x.notes?'<p class="wide excerpt">'+esc(x.notes)+'</p>':'')+
 '<div class="row wide">'+btn(x.notes?'Открыть отзыв':'＋ Впечатления','entry('+i+',true)')+btn(icon(1)+' В календарь','libSchedule('+i+')')+'</div></article>'
 }).join('')
 for(const el of root.querySelectorAll('[data-slot]')){
 const key=s.library[el.dataset.slot].photo
 if(key)photoOp('get',key).then(b=>showPhoto(el,b)).catch(()=>toast('Не удалось открыть фото'))
 }
}
