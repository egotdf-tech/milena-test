function deviceMenu(){
 modal('На устройстве','<p id=offlineState role=status>Проверяю файлы…</p>'+btn('Проверить ещё раз','prepareDevice(true)','newPlan')+
 '<h3>iPhone</h3><p>В Safari открой меню «Поделиться» → «На экран Домой». Выбери открытие как веб-приложения, если такой пункт есть</p>'+
 '<h3>Mac</h3><p>В Safari выбери «Файл» → «Добавить в Dock», если пункт доступен</p>'+
 '<p>Открой приложение с иконки при подключении к сети и проверь готовность здесь</p>'+
 '<small>Установленное приложение может иметь отдельное хранилище. Для обмена записями открой «Синхронизация» на обоих устройствах. Перед переходом сохрани копию записей и фотографий</small>'+btn('Резервная копия','backupMenu()','newPlan'))
 prepareDevice()
}
async function prepareDevice(retry=false){
 const el=document.querySelector('#offlineState')
 function report(t){if(el)el.textContent=t}
 if(!navigator.serviceWorker)return report('Офлайн-режим недоступен в этом браузере')
 try{
  report('Проверяю файлы…')
  const previous=await navigator.serviceWorker.getRegistration('./')
  const reg=previous?.active?.scriptURL===new URL('./sw.js',location.href).href?previous:await navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'})
  if(navigator.onLine&&(retry||!el))await reg.update().catch(()=>{})
  if(reg.waiting)return report('Обновление готово. Закрой все окна планера и открой его снова')
  const worker=reg.installing
  if(worker)await new Promise((resolve,reject)=>{
   worker.addEventListener('statechange',()=>{
    if(worker.state==='activated'||worker.state==='installed')resolve()
    if(worker.state==='redundant')reject()
   })
  })
  if(!el)return
  if(reg.waiting)return report('Для обновления закрой все окна планера и открой его снова')
  const channel=new MessageChannel()
  const result=await new Promise((resolve,reject)=>{
   const timer=setTimeout(reject,5000)
   channel.port1.onmessage=e=>{clearTimeout(timer);resolve(e.data)}
   reg.active.postMessage('check',[channel.port2])
  })
  if(!result.ok){
   if(retry&&navigator.onLine){await reg.unregister();return prepareDevice()}
   return report('Копия неполная. Подключись к сети и повтори проверку')
  }
  report(!local?'Записи не сохраняются в этом браузере':result.version==='0.16'?'✓ Файлы для работы без сети сохранены':'Открой планер заново при подключении к сети для обновления')
 }catch{report('Не удалось подтвердить готовность. Проверь подключение и повтори попытку')}
}
if(typeof navigator!=='undefined'&&typeof window!=='undefined')window.addEventListener('load',()=>prepareDevice())

async function checkHost(button){
 button.disabled=true
 button.textContent='Проверяю связь…'
 const control=new AbortController()
 const timer=setTimeout(()=>control.abort(),12000)
 try{
  const response=await fetch('./connection.txt?check='+Date.now(),{cache:'no-store',redirect:'error',signal:control.signal})
  if(!response.ok||await response.text()!=='milena-test-014')throw Error()
  button.textContent='✓ GitHub ответил · '+new Date().toLocaleTimeString('ru-RU')
 }catch{
  button.textContent='Ответа нет · Проверить снова'
 }finally{clearTimeout(timer);button.disabled=false}
}

async function probeCloud(){
 modal('Проверка Dropbox','<p>Проверяю доступ к двум сервисам без входа и передачи записей</p><p id=probeResult role=status></p>')
 const out=$('#probeResult')
 const states=await Promise.all(['api','content'].map(async host=>{
  const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),12000)
  try{
   const url=host==='api'?'https://api.dropboxapi.com/2/files/get_metadata':'https://content.dropboxapi.com/2/files/download'
   const r=await fetch(url,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:ctrl.signal})
   const body=await r.text()
   return [400,401].includes(r.status)&&/authorization|access.token|oauth|authentication/i.test(body)
  }catch{return false}finally{clearTimeout(timer)}
 }))
 out.textContent=states.every(Boolean)?'✓ Оба сервиса ответили. Обмен файлами ещё не проверен':'Доступ не подтверждён · Ответили '+states.filter(Boolean).length+' из 2. Причиной может быть ограничение браузера'
}
