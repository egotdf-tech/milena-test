// History keeps its own labels. IDs survive renames, never reuse a removed axis.
s.balance??={axes:['Работа и карьера','Финансы','Здоровье и физическое состояние','Личностный рост и обучение','Отношения и любовь','Семья и близкие','Друзья и социальная жизнь','Отдых и впечатления'].map((name,id)=>({id,name})),next:8,history:[],goals:[]}
const B=s.balance, H=B.history, questions=['Почему именно такая оценка?','Что сейчас происходит в этой сфере?','Что мне хотелось бы изменить?','Что могло бы повысить оценку на 1–2 балла?','Какой первый шаг я могу сделать?'],future='Что я хочу изменить в своей жизни в ближайшие три месяца?'
let view='home',current=0,chosen=[],justFinished=false
const caption=w=>esc(w.name||'Колесо № '+w.id)+' · '+w.day.split('-').reverse().join('.')
const colors=()=>s.theme==='dragon'?['#ffcf77','#83dbc2','#eaa487','#faf3dc']:s.theme==='wildCard'?['#df0067','#21151e','#9b52ab','#ae5613']:['#890020','#b97834','#69507d','#287570']
function persistWheel(){
 try{localStorage.setItem(key,JSON.stringify(s));local=true;queueAuto()}
 catch{local=false;toast('Не удалось сохранить данные')}
}
function wb(v='home',id=current){
 if(B.draft&&['detail','compare','history'].includes(v))v='home'
 view=v;current=id;page=5;D.close();render();scrollTo(0,0)
}
function startWheel(){
 B.draft??={id:H.length+1,day:today(),name:'',step:0,axes:B.axes.map(a=>({...a,notes:[]}))}
 persistWheel();wb('fill')
}
function wheelStep(i){
 B.draft.step=i;persistWheel();wb('fill')
}
function score(n){
 let w=B.draft;w.axes[w.step].value=n;persistWheel();render()
}
function finishWheel(){
 let w=B.draft,missing=w.axes.findIndex(a=>!a.value)
 if(missing>=0)return wheelStep(missing)
 w.name=w.name.trim();w.day=today()
 H.push(w);delete B.draft;persistWheel();justFinished=true;wb('detail',w.id)
}
function chart(rows,compact=false,axes=rows[0].axes){
 const n=axes.length,delta=2*Math.PI/n
 const point=(i,r)=>[180+Math.sin(i*delta)*r,180-Math.cos(i*delta)*r].map(x=>x.toFixed(2)).join(',')
 const arc=(i,r)=>'M180,180 L'+point(i-.5,r)+' A'+r+' '+r+' 0 0 1 '+point(i+.5,r)+' Z'
 let out='<svg class="wheel '+(compact?'compact':'')+'" viewBox="0 0 360 360" role="img" aria-label="Колесо баланса">'
 if(rows.length===1)axes.forEach((a,i)=>{
  if(a.value)out+='<path d="'+arc(i,14*a.value)+'" fill="currentColor" opacity="'+(.24+.055*a.value)+'"/>'
 })
 for(let j=1;j<=10;j++)out+='<circle cx="180" cy="180" r="'+14*j+'" fill="none" stroke="currentColor" opacity="'+(j%5?.21:.58)+'"/>'
 axes.forEach((a,i)=>{
  out+='<path d="M180,180 L'+point(i-.5,140)+'" stroke="currentColor" opacity=".48"/>'
  let [x,y]=point(i,158).split(',')
  out+='<text x="'+x+'" y="'+y+'" text-anchor="middle" dy="4">'+(i+1)+'</text>'
  if(rows.length===1&&a.value){
   let [u,v]=point(i,Math.max(28,a.value*14-13)).split(',')
   out+='<circle cx="'+u+'" cy="'+v+'" r="10" fill="var(--bg)"/><text x="'+u+'" y="'+v+'" text-anchor="middle" dy="4">'+a.value+'</text>'
  }
  let action=compact?'wheelStep('+i+')':rows.length>1?'showNotes('+i+')':rows[0].id?'sector('+rows[0].id+','+i+')':'startWheel()'
  out+='<path fill="transparent" d="'+arc(i,173)+'" onclick="'+action+'"><title>'+esc(a.name)+'</title></path>'
 })
 if(rows.length>1)rows.forEach((w,k)=>{
  const points=axes.map((a,i)=>{let b=w.axes.find(t=>t.id===a.id);return b?.value?point(i,14*b.value):null})
  points.forEach((p,i)=>{
   if(!p)return
   let q=points[(i+1)%n]
   out+='<path pointer-events="none" d="M'+p+(q?' L'+q:'')+'" stroke="'+colors()[k]+'" stroke-width="2.6"/><circle pointer-events="none" cx="'+p.split(',')[0]+'" cy="'+p.split(',')[1]+'" r="4" fill="'+colors()[k]+'"/>'
  })
 })
 return out+'</svg>'
}
function legend(w){return w.axes.map((a,i)=>'<div class=line><span class=num>'+ (i+1)+'</span>'+btn(esc(a.name),w.id?'sector('+w.id+','+i+')':'startWheel()','grow')+'<b>'+(a.value||'–')+'</b></div>').join('')}
function field(label,val,code){return '<label>'+label+'<textarea maxlength="4000" placeholder="По желанию" oninput="'+code+'=this.value;persistWheel()">'+esc(val||'')+'</textarea></label>'}
function fillWheel(){
 const w=B.draft,i=w.step,a=w.axes[i]
 let nav=btn('‹ Назад',i?'wheelStep('+(i-1)+')':'wb()')
 if(!a)return chart([w],true)+'<label>Название колеса<input maxlength="60" placeholder="По желанию" value="'+esc(w.name)+'" oninput="B.draft.name=this.value;persistWheel()"></label>'+field(future,w.plan,'B.draft.plan')+'<div class=row>'+nav+btn('Завершить','finishWheel()','primary')+'</div>'
 return '<div class=row><small>Сфера '+(i+1)+' из '+w.axes.length+'</small>'+btn('Продолжить позже','wb()')+'</div>'+chart([w],true)+'<h2>'+esc(a.name)+'</h2>Насколько я довольна этой сферой сейчас?<div class=rating>'+Array.from({length:10},(_,k)=>btn(k+1,'score('+(k+1)+')',a.value===k+1?'selected':'')).join('')+'</div><div class=row><small>1 · Совсем нет</small><small>10 · Полностью</small></div><p></p>'+questions.map((q,j)=>field(q,a.notes[j],'B.draft.axes['+i+'].notes['+j+']')).join('')+actions(w,a)+'<div class=row>'+nav+btn('Далее ›',a.value?'wheelStep('+(i+1)+')':"toast('Выбери оценку от 1 до 10')",'primary')+'</div>'
}
function axesEditor(){return '<p>Изменения попадут в следующие колёса. В истории сохранятся исходные названия.</p>'+B.axes.map((a,i)=>'<div class=line>'+btn(esc(a.name),'renameAxis('+i+')','grow')+btn('Изменить','renameAxis('+i+')')+'</div>').join('')+btn('＋ Добавить сферу','renameAxis(-1)','primary')}
function renameAxis(i){
 modal('Сфера жизни','<form><input required maxlength=60 value="'+esc(B.axes[i]?.name||'')+'"><button class=primary>Сохранить</button></form>'+(i>=0&&B.axes.length>3?btn('Удалить сферу','deleteAxis('+i+')'):''))
 D.querySelector('form').onsubmit=e=>{e.preventDefault();let name=D.querySelector('input').value.trim();if(!name||B.axes.some((a,k)=>i!==k&&a.name.toLowerCase()===name.toLowerCase()))return D.querySelector('input').select()
 if(i<0)B.axes.push({id:B.next++,name});else B.axes[i].name=name;save()}
}
function deleteAxis(i){if(confirm('Убрать сферу из будущих колёс?')){B.axes.splice(i,1);save()}}
function record(id){return H.find(w=>w.id===id)||B.draft}
function sourceLink(t){return t.wheel?btn('◉ К колесу','wheelOrigin('+t.wheel+','+t.axis+')'):''}
function wheelOrigin(id,axis){
 if(B.draft&&id!==B.draft.id){D.close();toast('Сравнение доступно после завершения черновика');return}
 if(B.draft)return wheelStep(B.draft.axes.findIndex(a=>a.id===axis))
 justFinished=false;wb('detail',id);sector(id,record(id).axes.findIndex(a=>a.id===axis))
}
function actions(w,a){
 let args=w.id+','+a.id
 return '<div class=tools>'+btn('＋ Цель','newAction('+args+',true)')+btn('＋ Задача','newAction('+args+',false)')+'</div>'+[B.goals,s.tasks].map((arr,k)=>arr.map((t,i)=>t.wheel===w.id&&t.axis===a.id?'<div class=line>'+btn((k?'Задача':'Цель')+' · '+esc(t.name)+(t.done?' ✓':''),(k?'edit(':'goal(')+i+')','grow')+'</div>':'').join('')).join('')
}
function newAction(id,axis,isGoal){
 let w=record(id),a=w.axes.find(a=>a.id===axis)
 if(!isGoal)return edit(-1,{day:today(),name:a.notes[4]||'',time:'',cat:a.name,wheel:id,axis})
 goal(-1,{wheel:id,axis,name:'',why:'',due:'',done:false})
}
function copyWhy(id,axis){D.querySelector('textarea').value=record(id).axes.find(a=>a.id===axis).notes[0]}
function comments(a){return a.notes.map((v,i)=>v?'<p><small>'+questions[i]+'</small><br>'+esc(v)+'</p>':'').join('')}
function sector(id,i){let w=record(id),a=w.axes[i];modal(esc(a.name)+' · '+a.value+'/10',comments(a)+actions(w,a))}
function openWheel(id){justFinished=false;wb('detail',id)}
function showNotes(i){let el=$('#note'+i);el.open=true;el.scrollIntoView({block:'center'})}
function compareStart(){chosen=H.slice(-2).map(w=>w.id);wb('compare')}
function selectWheel(id){
 if(chosen.includes(id))chosen=chosen.filter(x=>x!==id)
 else if(chosen.length<4)chosen.push(id)
 else return toast('Можно сравнить до четырёх колёс')
 chosen.sort((a,b)=>a-b);render()
}
function compareWheel(){
 let out='<small>Выбери от двух до четырёх записей</small><div class=tools>'+H.map(w=>btn(caption(w),'selectWheel('+w.id+')',chosen.includes(w.id)?'selected':'')).join('')+'</div>'
 if(chosen.length<2)return out
 let rows=chosen.map(record),axes=Array.from(new Map(rows.flatMap(w=>w.axes.map(a=>[a.id,a]))).values())
 let data=axes.map(a=>rows.map(w=>w.axes.find(x=>x.id===a.id)))
 out+=rows.map((w,i)=>'<p style="color:'+colors()[i]+'">● '+(i+1)+' · '+caption(w)+'</p>').join('')
 out+=chart(rows,false,axes)
 out+='<small>Δ от первой к последней записи · Прочерк означает отсутствие оценки</small><div class=scroll><table><tr><th>Сфера</th>'+rows.map((_,i)=>'<th>'+(i+1)+'</th>').join('')+'<th>Δ</th></tr>'
 let notes=''
 data.forEach((items,i)=>{
  let diff=items.at(-1)?.value-items[0]?.value
  let label=(i+1)+'. '+esc(axes[i].name)
  out+='<tr><th>'+btn(label,'showNotes('+i+')','grow')+'</th>'+items.map(x=>'<td>'+(x?.value||'—')+'</td>').join('')+'<td>'+(isNaN(diff)?'—':diff>0?'↑'+diff:diff<0?'↓'+(-diff):'=')+'</td></tr>'
  notes+='<details id=note'+i+'><summary>'+label+'</summary>'+items.map((a,j)=>'<div class=entry><b>'+caption(rows[j])+'</b>'+(a?'<p>'+esc(a.name)+' · '+a.value+'</p>'+(comments(a)||'Без комментария'):'<p>Нет оценки</p>')+'</div>').join('')+'</details>'
 })
 return out+'</table></div>'+title('Комментарии','Notes')+notes+btn('Печать / PDF','printWheel()')
}
function printWheel(){
 let closed=[...document.querySelectorAll('.wb details:not([open])')]
 closed.forEach(d=>d.open=true)
 window.addEventListener('afterprint',()=>closed.forEach(d=>d.open=false),{once:true});window.print()
}
function balancePage(){
 const w=H.at(-1)||{axes:B.axes},draft=B.draft
 let back=btn('‹ '+(view==='home'?'Прогресс':'Колесо баланса'),view==='home'?'go(2)':'wb()')
 let body=''
 if(view==='home'){
  if(draft)body='<p>Черновик · '+draft.axes.filter(a=>a.value).length+' из '+draft.axes.length+'</p>'+chart([draft],true)+btn('Продолжить заполнение','startWheel()','primary')
  else body=(w.id?'<p>'+caption(w)+'</p>':'<p class=quote>How does your life<br>feel right now?</p>')+chart([w])+btn('Заполнить новое','startWheel()','primary')+'<div class=tools>'+btn('Сферы','wb(\'axes\')')+(H.length?btn('История · '+H.length,'wb(\'history\')'):'')+(H.length>1?btn('Сравнить','compareStart()'):'')+'</div>'+legend(w)
 }else if(view==='fill')body=fillWheel()
 else if(view==='axes')body=axesEditor()
 else if(view==='history')body=H.slice().reverse().map(x=>'<div class=line>'+btn(caption(x),'openWheel('+x.id+')','grow')+'›</div>').join('')+(H.length>1?btn('Сравнить','compareStart()','primary'):'')
 else if(view==='compare')body=compareWheel()
 else{
  let x=record(current)
  body='<h3>'+caption(x)+'</h3>'+(justFinished?'<p class=quote>'+({signature:"You don't have to be<br>a ten at everything<br>to be extraordinary",wildCard:'A perfect circle?<br>How terribly predictable',dragon:'Even dragons<br>have seasons'}[s.theme])+'</p>':'')+chart([x])+legend(x)+(x.plan?'<p><b>'+future+'</b></p><p>'+esc(x.plan)+'</p>':'')+'<div class=tools>'+btn('Печать / PDF','printWheel()')+(H.length>1?btn('Сравнить','compareStart()'):'')+'</div>'+x.axes.map(a=>'<details><summary>'+esc(a.name)+' · '+a.value+'</summary>'+comments(a)+actions(x,a)+'</details>').join('')
 }
 return '<section class=wb>'+back+title('Колесо баланса','Life Balance')+body+'</section>'
}

function balanceButton(){
 const spokes=Array.from({length:8},(_,i)=>'<path transform="rotate('+45*i+')" d="M0 0 L0 -40 A40 40 0 0 1 28.284 -28.284 Z" fill="currentColor" opacity="'+[.8,.38,.64,.21,.76,.47,.9,.28][i]+'" stroke="var(--bg)" stroke-width="1.5"/>').join('')
 const emblem='<svg aria-hidden="true" viewBox="-46 -46 92 92">'+spokes+'<g stroke="currentColor" fill="none" opacity=".55"><circle r="44"/><circle r="28"/><circle r="15"/></g><circle r="5" fill="var(--bg)"/></svg>'
 return btn(emblem+'<span><b>Колесо баланса</b><small>Life Balance</small><strong>Открыть <span aria-hidden="true">→</span></strong></span>','wb()','balanceButton')
}
