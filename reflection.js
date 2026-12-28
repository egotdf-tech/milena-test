s.reviews??={}
let reviewMode=0,statsMode=1,statsDay=today()
const periodNames=['День','Неделя','Месяц','Год']
const prompts=[
 ['What surprised you about yourself today?','What made you smile today?','What are you grateful for today?','What would you do again?','What gave you energy today?','What felt easier than expected?','What would you like to remember?'],
 ['Что удалось сделать?','Чем я довольна?','Что не получилось и почему?','Что хочу перенести на следующую неделю?','Что было приятным и запоминающимся?'],
 ['Главные события месяца','Каких результатов я достигла?','Какие желания исполнились?','Что нового я узнала?','Что хочу изменить в следующем месяце?'],
 ['Мои главные достижения','Какие цели реализованы?','Какие желания исполнились?','Новые впечатления','Что изменилось в колесе баланса?','Выводы и планы на следующий год']
]
const dayPrompt=d=>prompts[0][dt(d).getDay()]
function periodRange(d,m){
 let start=[d,offset(d,-((dt(d).getDay()+6)%7)),d.slice(0,7)+'-01',d.slice(0,4)+'-01-01'][m],next=dt(start)
 if(m<2)next.setDate(next.getDate()+(m?7:1))
 else next.setMonth(next.getMonth()+(m===2?1:12))
 let end=offset(date(next),-1)
 const short=x=>x.split('-').reverse().join('.')
 return {start,end,label:[short(d),short(start)+' – '+short(end),fmt(start,{month:'long',year:'numeric'}),start.slice(0,4)][m],has:x=>!!x&&x>=start&&x<=end}
}
function switchTime(j,m,d){
 if(j){reviewMode=m;day=d}else{statsMode=m;statsDay=d}
 render()
}
function periodNav(j,m,d){
 const r=periodRange(d,m),change=(k,x)=>'switchTime('+j+','+k+',&quot;'+x+'&quot;)'
 return '<div class="modes periods">'+periodNames.map((x,k)=>k||j?btn(x,change(k,d),k===m?'active':''):'').join('')+'</div><div class=row>'+btn('❮',change(m,offset(r.start,-1)))+btn('<b>'+r.label+'</b>',change(m,today()))+btn('❯',change(m,offset(r.end,1)))+'</div>'
}
function saveAnswer(m,start,i,v){
 const k=m+':'+start
 if(!m)s.notes[start]=v
 else{const arr=s.reviews[k]??=[];arr[i]=v;if(!arr.some(x=>x?.trim()))delete s.reviews[k]}
 persistWheel()
 $('#saveState').textContent=local?'Сохранено в этом браузере':'Не удалось сохранить'
 $('#past').innerHTML=historyRows(m,start)
}
function historyRows(m,start){
 const all=Object.entries(s.notes).filter(([,v])=>v.trim()).map(([d,v])=>[0,d,v])
 for(const [k,a] of Object.entries(s.reviews)){const [n,d]=k.split(':');all.push([+n,d,a.find(x=>x?.trim())||''])}
 return all.filter(([n,d])=>n!==m||d!==start).sort((a,b)=>b[1].localeCompare(a[1])).map(([n,d,v])=>btn('<small>'+periodNames[n]+' · '+periodRange(d,n).label+'</small><br>'+esc(v.slice(0,65)),'switchTime(1,'+n+',&quot;'+d+'&quot;);scrollTo(0,0)','planRow')).join('')||'<small>Здесь появятся записи за другие периоды</small>'
}
function recap(r){
 let tasks=s.tasks.filter(t=>r.has(t.day)),wishes=s.wish.filter(w=>w.done&&r.has(w.finished)),books=s.library.filter(x=>x.done&&r.has(x.finished)),wheels=H.filter(w=>r.has(w.day))
 let changes=''
 if(wheels.length>1){
 const first=wheels[0],last=wheels.at(-1)
 changes=last.axes.map(a=>{let b=first.axes.find(x=>x.id===a.id);return b?'<br>'+esc(a.name)+' · '+b.value+' → '+a.value:''}).join('')
 }
 const block=(label,items)=>items.length?'<p><b>'+label+'</b><br>'+items.map(x=>esc(x.name)).join(' · ')+'</p>':''
 return '<details class=brief><summary>Вспомнить период · '+tasks.filter(x=>x.done).length+' из '+tasks.length+' задач</summary>'+block('Выполнено',tasks.filter(x=>x.done))+block('Осталось',tasks.filter(x=>!x.done))+block('Исполненные желания',wishes)+block('Библиотека',books)+(wheels.length?'<p>Колесо баланса · '+wheels.length+changes+'</p>':'')+'</details>'
}
function journal(){
 const m=reviewMode,r=periodRange(day,m),values=m?s.reviews[m+':'+r.start]||[]:[s.notes[day]],qs=m?prompts[m]:[dayPrompt(day)]
 return title('Дневник','Journal')+periodNav(1,m,day)+'<input type=date aria-label="Выбрать дату" value="'+day+'" onchange="if(this.value)switchTime(1,reviewMode,this.value)">'+(m?recap(r):'')+
 '<div class=answers>'+qs.map((q,i)=>'<label>'+q+'<textarea placeholder="'+(m?'По желанию':'Мои мысли')+'" oninput="saveAnswer('+m+',&quot;'+r.start+'&quot;,'+i+',this.value)">'+esc(values[i]||'')+'</textarea></label>').join('')+'</div><small id=saveState>Автосохранение в этом браузере</small>'+btn('Перенести запись','moveNote()')+title('История','Reflections')+'<div id=past>'+historyRows(m,r.start)+'</div>'
}
function questionLink(){return btn('<small>Вопрос дня | Daily reflection</small><br>'+dayPrompt(today()),'reviewMode=0;go(3)','newPlan questionLink')}
const hit=(h,d)=>+h.log[d]>=(h.targets?.[d]||h.max)
function streak(h,until){
 let d=until,count=0
 if(d===today()&&!hit(h,d))d=offset(d,-1)
 while(hit(h,d)){count++;d=offset(d,-1)}
 return count
}
function seriesLabel(h){
 if(!h.week)return 'Серия · '+streak(h,today())+' дн.'
 let r=periodRange(today(),1),count=0
 if(habitCount(h,r)<h.week)r=periodRange(offset(r.start,-1),1)
 while(habitCount(h,r)>=h.week){count++;r=periodRange(offset(r.start,-1),1)}
 return 'Серия · '+count+' нед.'
}
function habitCount(h,r){return Object.keys(h.log).filter(d=>r.has(d)&&hit(h,d)).length}
function habits(){
 return '<div class=row>'+title('Привычки','Rituals')+plus('habit()')+'</div><div class=tiles>'+s.hab.map((h,i)=>{
 const v=h.log[day]||0,max=h.targets?.[day]||h.max
 return btn('<span class=ring style="--p:'+Math.min(100,100*v/max)+'%">'+icon(i<3?i+5:2)+'</span>'+esc(h.name)+'<br><small>'+v+' / '+max+' '+esc(h.unit)+'</small>'+(h.week?'<br><small>Неделя · '+habitCount(h,periodRange(day,1))+' / '+h.week+'</small>':''),'habit('+i+')')
 }).join('')+'</div>'
}
function logHabit(h,d,v){
 h.targets??={}
 if(v>0){h.targets[d]??=h.max;h.log[d]=v}else{delete h.log[d];delete h.targets[d]}
}
function habit(i=-1,d=today()){
 const h=s.hab[i]||{name:'',max:1,unit:'раз',log:{}}
 const freq=[['0','Ежедневно'],['1','Раз в неделю'],...Array.from({length:5},(_,k)=>[String(k+2),(k+2)+' дн. в неделю'])]
 modal('Привычка | Ritual','<form class=planForm>'+input('Название','name',h.name,'text','required maxlength=40')+pick('Регулярность','week',freq,String(h.week||0))+'<div class=row>'+input('Цель за день','max',h.max,'number','min=1 required')+input('Единица','unit',h.unit,'text','maxlength=16')+'</div>'+input('Выполнено · '+periodRange(d,0).label,'value',h.log[d]||0,'number','min=0 required')+'<div class=row><button class=primary>Сохранить</button><button type=button id=markHabit>✓ Выполнено</button></div></form>'+(i<0?'':btn('Календарь отметок',"habitMonth("+i+",'"+d+"')",'newPlan')+btn('Удалить привычку','eraseHabit('+i+')')))
 const form=D.querySelector('form')
 form.querySelector('#markHabit').onclick=()=>{form.elements.value.value=form.elements.max.value;form.requestSubmit()}
 liveForm(form)
 form.onsubmit=e=>{
 e.preventDefault();const x=Object.fromEntries(new FormData(form));if(!x.name.trim())return
 if(+x.max!==h.max){h.targets??={};for(const k of Object.keys(h.log))h.targets[k]??=h.max;delete h.targets[d]}
 Object.assign(h,{name:x.name.trim(),unit:x.unit,max:+x.max,week:+x.week})
 logHabit(h,d,+x.value);if(i<0)i=s.hab.push(h)-1;if(e.auto)return keepCard();save()
 }
}
function eraseHabit(i){if(confirm('Удалить привычку вместе с историей?')){s.hab.splice(i,1);save()}}
function habitMonth(i,d){
 const h=s.hab[i],r=periodRange(d,2),start=dt(r.start)
 let grid=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map(x=>'<small>'+x+'</small>').join('')+'<span></span>'.repeat((start.getDay()+6)%7)
 for(let n=1;n<=+r.end.slice(-2);n++){
 const k=offset(r.start,n-1)
 grid+=k>today()?'<small>'+n+'</small>':btn(n+(hit(h,k)?'✓':h.log[k]?'·':''),"habit("+i+",'"+k+"')",hit(h,k)?'active':'')
 }
 modal(esc(h.name),'<div class=row>'+btn('❮',"habitMonth("+i+",'"+offset(r.start,-1)+"')")+'<b>'+r.label+'</b>'+btn('❯',"habitMonth("+i+",'"+offset(r.end,1)+"')")+'</div><div class="grid logGrid">'+grid+'</div><small>✓ Цель дня достигнута · Точка означает частичную отметку</small><p>Нажми на дату, чтобы изменить запись</p>')
}
function progressPage(){
 const r=periodRange(statsDay,statsMode),prev=periodRange(offset(r.start,-1),statsMode)
 const all=s.tasks.filter(t=>r.has(t.day)),done=all.filter(t=>t.done).length

 return title('Прогресс','Progress')+balanceButton()+title('Статистика','Insights')+periodNav(0,statsMode,statsDay)+
 '<div class=brief><div class=row><b>Задачи</b><strong>'+done+' / '+all.length+'</strong></div>'+(all.length?'<progress max="'+all.length+'" value="'+done+'"></progress>':'')+'</div>'+
 '<div class=row>'+title('Привычки','Rituals')+plus('habit()')+'</div><small>Дни выполнения · для сравнения указан прошлый период</small>'+
 s.hab.map((h,i)=>{
 const n=habitCount(h,r),old=habitCount(h,prev),goal=statsMode===1?(h.week||7):0
 return btn('<span class=row><b>'+esc(h.name)+'</b><strong>'+n+(goal?' / '+goal:'')+' дн.</strong></span><small>Ранее · '+old+' дн. '+(r.has(today())?' · '+seriesLabel(h):'')+'</small><br><small>Календарь отметок ›</small>',"habitMonth("+i+",'"+(r.has(today())?today():statsDay)+"')",'planRow')
 }).join('')+goalList()
}

function moveNote(){
 const m=reviewMode,src=periodRange(day,m).start,book=m?s.reviews:s.notes,key=d=>m?m+':'+d:d
 if(!book[key(src)]?.toString().trim())return alert('Сначала добавь запись')
 modal('Перенести запись','<form class=planForm>'+input('Новая дата или дата внутри нужного периода','target',src,'date','required')+'<p class=warning></p><button class=primary>Перенести</button></form>')
 D.querySelector('form').onsubmit=e=>{
  e.preventDefault()
  const date=e.target.elements.target.value,to=periodRange(date,m).start
  if(to===src)return D.close()
  if(book[key(to)]?.toString().trim()){D.querySelector('.warning').textContent='Здесь уже есть запись. Выбери другую дату';return}
  book[key(to)]=book[key(src)];delete book[key(src)];day=date;save()
 }
}
