// Stable links independent of list order, including goals saved in the balance wheel.
const goals=B.goals,projects=s.projects??=[],months=s.months??={}
const uid=()=>String(s.seq=(s.seq||0)+1)
for(const g of [...goals,...projects]){
 g.uid??=uid();g.state??=g.done?'Выполнена':'Не начата'
 if(g.wheel)g.cat??=record(g.wheel)?.axes.find(a=>a.id===g.axis)?.name
}
const levels=['3–5 лет','Год','Полугодие','Квартал','Месяц'],states=['Не начата','В процессе','Выполнена','Отложена','Отменена'],steps=['Запланировано','В работе','Выполнено']
let mode=2,filterCat=''
const input=(label,k,v='',type='text',extra='')=>'<label>'+label+'<input name="'+k+'" type="'+type+'" value="'+esc(v??'')+'" '+extra+'></label>'
const area=(label,k,v='')=>'<label>'+label+'<textarea name="'+k+'">'+esc(v)+'</textarea></label>'
const options=(items,v)=>items.map(x=>{let [id,name]=Array.isArray(x)?x:[x,x];return '<option value="'+esc(id)+'" '+(id===v?'selected':'')+'>'+esc(name)+'</option>'}).join('')
const pick=(label,k,items,v)=>'<label>'+label+'<select name="'+k+'">'+options(items,v)+'</select></label>'
const refs=list=>[['','Без привязки'],...list.map(g=>[g.uid,g.name])]
const catInput=t=>input('Сфера · можно вписать свою','cat',t.cat,'text','list=cats maxlength=60')+'<datalist id=cats>'+options(planCats())+'</datalist>'
function formCard(label,body,after,submit){
 modal(label,'<form class=planForm>'+body+'<p class=warning></p><button class=primary>Сохранить</button></form>'+after)
 D.scrollTop=0
 D.querySelector('form').onsubmit=e=>{
  e.preventDefault()
  const data=Object.fromEntries(new FormData(e.target))
  data.name=data.name.trim()
  const error=!data.name?'Введи название':data.start&&data.due&&data.due<data.start?'Дата завершения раньше начала':submit(data,e.auto)
  if(typeof error==='string')D.querySelector('.warning').textContent=error
 }
 liveForm(D.querySelector('form'))
}
function allowedParent(t,p){
 const seen=new Set()
 while(p){if(t.uid===p.uid||seen.has(p.uid))return false;seen.add(p.uid);p=goals.find(x=>x.uid===p.parent)}
 return true
}
function linked(t,project){return s.tasks.filter(x=>x[project?'project':'goal']===t.uid)}
function percent(t,project=false){
 const list=linked(t,project)
 return list.length?Math.round(list.filter(x=>x.done).length*100/list.length):t.done?100:Number(t.percent||0)
}
function planRow(t,project=false){
 let list=project?projects:goals,p=percent(t,project)
 return btn('<span class=row><b>'+esc(t.name)+'</b><strong>'+p+'%</strong></span><progress max=100 value="'+p+'"></progress><small>'+[t.level,t.state,t.due].filter(Boolean).map(esc).join(' · ')+'</small>',(project?'projectCard':'goal')+'('+list.indexOf(t)+')','planRow')
}
function goalList(){
 return [[goals,'Цели','Goals','goal()'],[projects,'Проекты','Projects','projectCard()']].map(([list,a,b,fn],i)=>'<div class=row>'+title(a,b)+plus(fn)+'</div>'+(list.map(t=>planRow(t,!!i)).join('')||btn(i?'＋ Создать проект':'＋ Поставить цель',fn,'newPlan'))).join('')
}
function goal(i=-1,seed){planCard(false,i,seed)}
function projectCard(i=-1){planCard(true,i)}
function planCard(pr,i,seed){
 const list=pr?projects:goals,t=list[i]||seed||{},w=t.wheel&&record(t.wheel),a=w&&w.axes.find(x=>x.id===t.axis)
 const c=checklist(t,pr,i<0)
 let links=''
 if(!pr&&i>=0)links=goals.filter(x=>x.parent===t.uid).map(x=>planRow(x)).join('')+'<div class=tools>'+btn('＋ Подцель','goal(-1,{parent:goals['+i+'].uid})')+'</div>'
 const statusList=pr?['Запланирован','В процессе','Выполнен','Отложен','Отменён']:states
 let body=input('Название','name',t.name,'text','required maxlength=120')+
 '<section class=stepList><div class=row><b>'+(pr?'Этапы':'Шаги')+'</b><output></output></div><div class=stepRows></div><div class=row><input class=quickStep name=draftStep value="'+esc(t.draftStep||'')+'" enterkeyhint=next placeholder="Добавить '+(pr?'этап':'шаг')+'"><button type=button class="round addStep" aria-label="Добавить">＋</button></div></section>'+
 (pr?'':pick('Горизонт','level',levels,t.level||'Год')+pick('Родительская цель','parent',refs(goals.filter(x=>allowedParent(t,x))),t.parent))+
 catInput(t)+pick('Статус','state',statusList,t.state)+input('Начало','start',t.start,'date')+input('Завершение','due',t.due,'date')+
 '<div class=manual>'+input('Прогресс, %','percent',t.percent||0,'number','min=0 max=100')+'</div>'+
 (pr?'':area('Зачем мне эта цель','why',t.why)+(a?.notes[0]?'<button type=button onclick="copyWhy('+w.id+','+a.id+')">Вставить первый комментарий</button>':''))+
 area('Описание','description',t.description)+area('Ожидаемый результат','result',t.result)+area('Заметки','notes',t.notes)
 formCard(pr?'Проект | Project':'Цель | Goal',body,sourceLink(t)+(i>=0?btn('Удалить','dropPlan('+pr+','+i+')'):''),
 (data,auto)=>{
  if(data.parent&&!allowedParent(t,goals.find(g=>g.uid===data.parent)))return 'Нельзя связать цель с самой собой'
  let item={...t,...data,uid:t.uid||uid(),done:data.state===statusList[2]}
  if(!auto){c.add(data.draftStep||'');item.draftStep=''}
  item.cat=item.cat.trim()
  c.commit(item)
  const fresh=i<0
  if(fresh)i=list.length
  Object.assign(t,item);list[i]=t
  if(auto)return keepCard()
  save()
  if(fresh){toast(phrases[s.theme][3]);if(!w)planCard(pr,list.length-1)}
 })
 c.mount(D.querySelector('form'))
 if(links)D.querySelector('form').insertAdjacentHTML('beforebegin','<section class=related>'+links+'<small>Изменения сохраняются автоматически</small></section>')
}
function dropPlan(pr,i){
 const id=(pr?projects:goals)[i].uid
 const orphan=x=>x[pr?'project':'goal']===id&&!x.day&&!x[pr?'goal':'project']&&!x.wheel
 if(!confirm('Удалить карточку? Шаги без даты и других связей ('+s.tasks.filter(orphan).length+') удалятся. Остальные задачи и подцели сохранятся.'))return
 s.tasks=s.tasks.filter(x=>!orphan(x))
 let [item]=(pr?projects:goals).splice(i,1)
 for(let t of s.tasks)if(t[pr?'project':'goal']===item.uid)delete t[pr?'project':'goal']
 for(let g of goals)if(g.parent===item.uid)delete g.parent
 for(let m of Object.values(months))m.ids=m.ids.filter(x=>x!==item.uid)
 save()
}
function taskState(t){return t.done?steps[2]:t.state===steps[1]?steps[1]:steps[0]}
function edit(i=-1,seed){
 let t=s.tasks[i]||seed||{day}
 const jump=[goals,projects].map((list,k)=>{
  let idx=list.findIndex(g=>g.uid===t[k?'project':'goal'])
  return idx<0?'':btn(k?'К проекту':'К цели',(k?'projectCard':'goal')+'('+idx+')')
 }).join('')
 formCard('Планы | Agenda',input('Название','name',t.name,'text','required maxlength=200')+
 '<div class=row>'+input('Дата','day',t.day,'date',t.goal||t.project?'':'required')+input('Время','time',t.time,'time')+'</div>'+
 pick('Тип','kind',['Задача','Событие'],t.kind)+pick('Приоритет','priority',['Обычный','Главный','Низкий'],t.priority)+
 pick('Статус','state',steps,taskState(t))+catInput(t)+pick('Цель','goal',refs(goals),t.goal)+pick('Проект','project',refs(projects),t.project),
 '<div class=tools>'+sourceLink(t)+jump+(i<0?'':btn('Удалить','removeItem('+i+')'))+'</div>',(data,auto)=>{
 if(!data.day&&!data.goal&&!data.project)return 'Укажи дату или выбери цель или проект'
 if(!data.day)data.time=''
 data.cat=data.cat.trim()
 if(!auto&&data.cat&&!s.cats.includes(data.cat))s.cats.push(data.cat)
 if(i<0)i=s.tasks.length
 s.tasks[i]={...t,...data,done:data.state===steps[2]}
 if(auto)return keepCard()
 if(!data.day){day=today();page=2;save();return}
 day=data.day;filterCat=''
 if(day!==today()||page===5||page===2){page=1;mode=0}
 save();if(t.day!==day)toast(phrases[s.theme][2])
 })
}
function taskRow(t){
 const i=s.tasks.indexOf(t)
 let tags=[t.kind==='Событие'?'Событие':'',t.cat,t.state===steps[1]&&!t.done?t.state:'',goals.find(g=>g.uid===t.goal)?.name,projects.find(g=>g.uid===t.project)?.name].filter(Boolean)
 return '<div class=line>'+btn(t.done?'✓':'','check('+i+')','check '+(t.done?'done':''))+btn('<b>'+(t.priority==='Главный'?'★ ':'')+esc(t.name)+'</b>'+(tags.length?'<br><small>'+tags.map(esc).join(' · ')+'</small>':''),'edit('+i+')','grow')+(t.time?'<time>'+t.time+'</time>':'')+'</div>'
}
function onDate(d){return s.tasks.filter(t=>t.day===d&&(!page||!filterCat||t.cat===filterCat)).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'))}
function tasks(){
 return '<div class=row>'+title(page?'Планы':'Сегодня',page?'Agenda':'Today')+plus('edit()')+'</div>'+(!page?'<div class=tools>'+btn('☆ Главное','chooseTop()')+btn('＋ Идея / желание','shelf=1;entry()')+'</div>':'')+(onDate(day).map(taskRow).join('')||btn('Добавить задачу','edit()'))+deadlines(day)
}
function deadlines(d){return [goals,projects].map((list,i)=>list.filter(t=>t.due===d&&(!filterCat||!page||t.cat===filterCat)).map(t=>planRow(t,!!i)).join('')).join('')}
const dt=d=>new Date(d+'T12:00')
function offset(d,n){let x=dt(d);x.setDate(x.getDate()+n);return date(x)}
function setPeriod(m,d=day){mode=m;day=d;render()}
function advance(n){
 if(mode<2)return setPeriod(mode,offset(day,n*(mode?7:1)))
 const x=dt(day);x.setDate(1);x.setMonth(x.getMonth()+(mode===2?1:12)*n);setPeriod(mode,date(x))
}
function monthSetup(){
 const k=day.slice(0,7),m=months[k]||{ids:[]}
 modal('Фокус месяца | Focus','<form>'+input('Что главное в этом месяце?','focus',m.focus,'text','maxlength=120')+'<p>Приоритетные цели · до четырёх</p>'+(goals.map(g=>'<label class=choice><input type=checkbox name=ids value="'+g.uid+'" '+(m.ids.includes(g.uid)?'checked':'')+'>'+esc(g.name)+'</label>').join('')||'Сначала создай цель в «Прогрессе»')+'<p class=warning></p><button class=primary>Сохранить</button></form>')
 D.querySelector('form').onsubmit=e=>{e.preventDefault();let fd=new FormData(e.target),ids=fd.getAll('ids');if(ids.length>4){D.querySelector('.warning').textContent='Выбери до четырёх целей';return}months[k]={focus:fd.get('focus'),ids};if(e.auto)return keepCard();save()}
 liveForm(D.querySelector('form'))
}
function overview(){
 let k=today().slice(0,7),m=months[k],top=onDate(today()).filter(t=>t.priority==='Главный'&&!t.done).slice(0,3)
 let annual=goals.filter(g=>g.level==='Год'&&(!g.due||g.due.startsWith(k.slice(0,4))))
 let soon=[...s.tasks.filter(t=>t.day).map(t=>({...t,due:t.day})),...goals,...projects].filter(t=>!t.done&&t.due>today()).sort((a,b)=>a.due.localeCompare(b.due)).slice(0,3)
 let parts=(m?.focus?'<p>Фокус · '+esc(m.focus)+'</p>':'')+top.map(t=>'<p>★ '+esc(t.name)+'</p>').join('')+soon.map(t=>'<p>'+fmt(t.due,{day:'numeric',month:'short'})+' · '+esc(t.name)+'</p>').join('')+annual.map(g=>planRow(g)).join('')
 return parts?'<section class=brief><b>Главное и ближайшие планы</b>'+parts+'</section>':''
}
function cal(){
 const k=day.slice(0,7),m=months[k]||{ids:[]},first=offset(day,-((dt(day).getDay()+6)%7)),year=day.slice(0,4)
 let cap=[long(day),fmt(first,{day:'numeric',month:'short'})+' — '+fmt(offset(first,6),{day:'numeric',month:'short'}),fmt(day,{month:'long',year:'numeric'}),year][mode]
 let html='<div class=tools>'+btn('＋ Цель','goal()')+btn('＋ Проект','projectCard()')+'</div><div class=modes>'+['День','Неделя','Месяц','Год'].map((l,i)=>btn(l,'setPeriod('+i+')',mode===i?'active':'')).join('')+'</div><div class=row>'+btn('❮','advance(-1)')+'<b>'+cap+'</b>'+btn('❯','advance(1)')+'</div><div class=row>'+btn('Сегодня','setPeriod(0,today())')+'<select aria-label="Сфера" onchange="filterCat=this.value;render()">'+options([['','Все сферы'],...planCats()],filterCat)+'</select></div>'
 if(mode===0)return html+tasks()
 if(mode===1)return html+Array.from({length:7},(_,i)=>{
 const d=offset(first,i)
 return '<div class=row>'+btn('<b>'+long(d)+'</b>',"setPeriod(0,'"+d+"')",'grow')+plus("edit(-1,{day:'"+d+"'})")+'</div>'+onDate(d).map(taskRow).join('')+deadlines(d)
 }).join('')
 if(mode===3){
 const fits=t=>!filterCat||t.cat===filterCat
 return html+goals.filter(g=>fits(g)&&(g.due?.startsWith(year)||g.level==='Год'&&!g.due)).map(g=>planRow(g)).join('')+Array.from({length:12},(_,i)=>{
 const d=year+'-'+String(i+1).padStart(2,'0'),arr=s.tasks.filter(t=>fits(t)&&t.day.startsWith(d)&&(t.kind==='Событие'||t.priority==='Главный'))
 return '<div class=line>'+btn('<b>'+fmt(d+'-01',{month:'long'})+'</b><br><small>'+[months[d]?.focus,...arr.map(t=>t.day.slice(-2)+' · '+t.name),...projects.filter(t=>fits(t)&&t.due?.startsWith(d)).map(t=>t.name)].filter(Boolean).map(esc).join('<br>')+'</small>',"setPeriod(2,'"+d+"-01')",'grow')+'›</div>'
 }).join('')
 }
 let start=k+'-01',count=new Date(dt(day).getFullYear(),dt(day).getMonth()+1,0).getDate()
 return html+btn('Фокус месяца · '+esc(m.focus||'Выбрать')+' ›','monthSetup()','newPlan')+goals.filter(t=>m.ids.includes(t.uid)).map(t=>planRow(t)).join('')+'<div class=grid>'+['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(x=>'<small>'+x+'</small>').join('')+'<span></span>'.repeat((dt(start).getDay()+6)%7)+Array.from({length:count},(_,i)=>{let x=offset(start,i);return btn(i+1,"setPeriod(2,'"+x+"')",(day===x?'active ':'')+(onDate(x).length||deadlines(x)?'dot':''))}).join('')+'</div>'+tasks()
}

// A checklist row is the task itself. Only a new, unsaved card needs a draft.
function checklist(item,pr,isNew){
 const field=pr?'project':'goal',rows=isNew?[]:linked(item,pr)
 function add(name){
  name=name.trim()
  if(!name)return
  let row={name,day:'',time:'',done:false,state:steps[0],cat:item.cat||''}
  rows.push(row)
  if(!isNew){row[field]=item.uid;s.tasks.push(row)}
 }
 function commit(target){
  if(isNew){for(const row of rows){Object.assign(row,{[field]:target.uid,cat:target.cat||''});s.tasks.push(row)}isNew=false}
 }
 function remove(row){
  rows.splice(rows.indexOf(row),1)
  if(!isNew)s.tasks.splice(s.tasks.indexOf(row),1)
 }
 function mount(form){
  const box=form.querySelector?.('.stepList')
  if(!box)return
  const line=box.querySelector('.quickStep'),list=box.querySelector('.stepRows')
  function paint(){
   const n=rows.length,count=rows.filter(t=>t.done).length
   box.querySelector('output').textContent=n?count+' / '+n+' · '+Math.round(100*count/n)+'%':''
   form.querySelector('.manual').hidden=!!n
   list.innerHTML=rows.map((r,j)=>'<div class="stepLine" data-index="'+j+'"><button type=button aria-label="Выполнение" aria-pressed="'+!!r.done+'" class="check '+(r.done?'done':'')+'" data-op="toggle">'+(r.done?'✓':'')+'</button><button type=button class="grow" data-op="name">'+esc(r.name)+'</button><select class=stepState aria-label="Статус шага">'+options(steps,taskState(r))+'</select><button type=button data-op="date" aria-label="Назначить или изменить дату">'+(r.day?esc(r.day.split('-').reverse().join('.')):icon(1))+'</button><button type=button data-op="remove" aria-label="Удалить шаг">×</button></div>').join('')
  }
  function sync(){
   if(!isNew){persistWheel();render()}
   paint()
  }
  function submitStep(){
   if(!line.value.trim())return
   add(line.value);line.value='';item.draftStep='';sync();line.focus()
  }
  line.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();submitStep()}}
  box.querySelector('.addStep').onclick=submitStep
  list.onchange=e=>{
   if(!e.target.matches('.stepState'))return
   const row=rows[e.target.closest('.stepLine').dataset.index]
   row.state=e.target.value;row.done=row.state===steps[2];sync()
  }
  list.onclick=e=>{
   const b=e.target.closest('button');if(!b)return
   const el=b.closest('.stepLine'),row=rows[Number(el.dataset.index)]
   if(b.dataset.op==='toggle'){row.done=!row.done;row.state=row.done?steps[2]:steps[0];sync()}
   if(b.dataset.op==='remove'&&confirm('Удалить шаг и связанную с ним задачу из всех разделов?')){remove(row);sync()}
   if(b.dataset.op==='date'){
    const field=document.createElement('input')
    field.type='date';field.value=row.day;field.setAttribute('aria-label','Дата шага')
    const clear=document.createElement('button');clear.type='button';clear.textContent='Без даты'
    const panel=document.createElement('div');panel.className='row datePanel'
    box.querySelector('.datePanel')?.remove()
    panel.append(field,clear);el.after(panel)
    clear.onclick=()=>{row.day='';row.time='';sync()}
    field.onchange=()=>{row.day=field.value;if(!row.day)row.time='';sync()}
    field.focus();try{field.showPicker()}catch{}
   }
   if(b.dataset.op==='name'){
    const field=document.createElement('input');field.value=row.name;field.className='grow'
    field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();field.blur()}if(e.key==='Escape'){e.preventDefault();field.value=row.name;field.blur()}}
    field.onblur=()=>{row.name=field.value.trim()||row.name;b.textContent=row.name;field.replaceWith(b);if(!isNew){persistWheel();render()}}
    b.replaceWith(field);field.focus();field.select()
   }
  }
  paint()
 }
 return {rows,add,remove,commit,mount}
}
function importSteps(){
 for(const [field,list] of [['goal',goals],['project',projects]])for(const item of list){
  if(!item.stages)continue
  let c=checklist(item,field==='project',false)
  for(const raw of item.stages.split(/\r?\n/)){
   let name=raw.trim().replace(/^(?:[-•*]|\d+[.)])\s+/,'')
   if(name&&!c.rows.some(t=>t.name.trim()===name))c.add(name)
  }
  item.originalStages=item.stages;delete item.stages
 }
}
importSteps()

const baseCats=['Работа','Личное','Развитие']
const planItems=()=>[...s.tasks,...goals,...projects]
const planCats=()=>[...new Set([...baseCats,...s.cats,...planItems().map(t=>t.cat).filter(Boolean)])]
function manageCats(){
 const custom=planCats().slice(3)
 modal('Мои категории','<p>Работа · Личное · Развитие</p>'+custom.map((c,i)=>'<div class=line><b class=grow>'+esc(c)+'</b>'+btn('Изменить','changeCat('+i+')')+btn('Удалить','changeCat('+i+',true)')+'</div>').join('')+btn('＋ Категория','changeCat(-1)','newPlan'))
}
function changeCat(i,remove=false){
 const all=planCats(),old=i<0?'':all[i+3]
 if(remove&&!confirm('Убрать «'+old+'» из планера? Задачи, цели и проекты сохранятся без этой категории'))return
 const name=remove?'':prompt('Название категории',old)?.trim()
 if(!remove&&!name)return
 if(name.length>60||all.some(c=>c!==old&&norm(c)===norm(name)))return alert('Выбери уникальное название до 60 символов')
 if(old)for(const item of planItems())if(item.cat===old)item.cat=name
 s.cats=all.filter(c=>c!==old)
 if(name)s.cats.push(name)
 filterCat='';keepCard();manageCats()
}
function chooseTop(){
 const list=onDate(today()).filter(t=>!t.done)
 modal('Главное на сегодня','<p>Выбери до трёх дел</p>'+list.map(t=>'<div class=line>'+btn((t.priority==='Главный'?'★ ':'☆ ')+esc(t.name),'starToday('+s.tasks.indexOf(t)+')','grow')+'</div>').join('')+btn('＋ Задача','edit()','newPlan'))
}
function starToday(i){
 const t=s.tasks[i]
 if(t.priority==='Главный')t.priority=t.beforeStar||'Обычный'
 else{
  if(onDate(today()).filter(x=>!x.done&&x.priority==='Главный').length>=3)return alert('Сначала сними одну звезду')
  t.beforeStar=t.priority;t.priority='Главный'
 }
 keepCard();chooseTop()
}
