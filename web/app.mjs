import {advise,explain} from './advisor.mjs'
import {Game,random,of,matching,rank,label} from './engine.mjs'
import {choose,revision} from './policy.mjs'
const $=id=>document.getElementById(id)
const names=['You','Alice','Bob','Charlie']
const plural=r=>({a:'Aces',k:'Kings',q:'Queens',j:'Jacks'}[r]||r+'s')
const speed=()=>Number($('speed').value)
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms*speed()))
const icon=(c)=>`<img src="cards/${c}.svg" alt="${label(c)}">`
const back='<i class="back"></i>'
const stack=r=>`<strong class="stack" aria-label="Book of ${plural(r)}">${icon('C'+r)}${r.toUpperCase()}</strong>`
let g,config,streams,actions,selected,target,pending,mode,run=0,replaying=false,position=0
const seat=i=>i?$('seats').children[i-1]:$('hand')
const shelf=i=>i?seat(i).querySelector('.shelf'):$('book')
const anchor=i=>i?seat(i).querySelector('.fan'):$('hand')
const status=line=>$('message').textContent=line
const scores=()=>g.scores.map((x,i)=>names[i]+' '+x).join(' · ')
function describe(e){
  const {type,i,r,to,count,lucky,drew}=e
  const who=names[i]
  if(type==='book')return who+' collected '+plural(r)+'.'
  if(type==='refill')return who+' drew one to refill.'
  if(type==='skip')return who+' skipped an empty hand.'
  if(type==='pass')return who+' passed. No available opponent.'
  return who+' asked '+(to?names[to]:'you')+' for '+plural(r)+'. '+
    (count?'Received '+count+'.':lucky?'Lucky catch!':drew?'Go Fish! Drew one.':'No match. Pond empty.')
}
function table(hands=g.hands,books=g.books,pond=g.pond.length,active=g.turn){
  $('tally').textContent=(replaying?'Replay · ':'')+books.flat().length+' of 13 books · '+(g.over&&mode==='end'?'Final scores':active?names[active]+'’s turn':'Your turn')
  $('seats').innerHTML=hands.map((h,i)=>{
    if(!i)return ''
    const size=Math.min(5,h.length)
    const fan=Array.from({length:size},(_,k)=>`<i class="back" style="--i:${k-(size-1)/2}"></i>`).join('')
    return `<button data-seat="${i}" class="seat ${active===i&&mode!=='end'?'active':''}" aria-pressed="${target===i}" ${mode==='choose'&&h.length?'':'disabled'}><div class="fan">${fan}</div><span>${names[i]}<small>${h.length} cards · ${books[i].length} books</small></span><div class="shelf">${books[i].map(stack).join('')}</div></button>`
  }).join('')
  $('mine').textContent='You · '+hands[0].length+' cards · '+books[0].length+' books'
  $('book').innerHTML=books[0].map(stack).join('')
  $('pool').className=pond?'':'empty'
  $('count').textContent='Pond · '+pond
  const hand=hands[0].slice().sort((a,b)=>rank(a)-rank(b))
  $('hand').className=hand.length>5?'long':''
  $('hand').innerHTML=hand.map((c,i)=>{
    const d=i-(hand.length-1)/2
    return `<button data-card="${c}" class="face" aria-pressed="${selected===of(c)}" style="--i:${d};--d:${Math.abs(d)}" ${mode==='choose'?'':'disabled'}>${icon(c)}</button>`
  }).join('')
}
function button(text,enabled=false){
  $('ask').textContent=text
  $('ask').disabled=!enabled
}
function prompt(){
  status(!target&&!selected?'Pick an opponent above and a card below.':!target?'Pick an opponent above.':!selected?'Pick a card from your hand.':'Change either choice or confirm below.')
  button(!target?'Choose an opponent':!selected?'Choose a card':'Ask '+names[target]+' for '+plural(selected),!!(target&&selected))
  table()
}
for(const id of ['seats','hand'])$(id).onclick=e=>{
  const btn=e.target.closest('button')
  if(!btn||mode!=='choose'||btn.disabled)return
  if(id==='seats')target=Number(btn.dataset.seat)
  else selected=of(btn.dataset.card)
  const index=[...$(id).children].indexOf(btn)
  prompt()
  $(id).children[index].focus()
}
async function fly(from,to,face,collect=false){
  if(!speed()||matchMedia('(prefers-reduced-motion: reduce)').matches)return
  const a=from.getBoundingClientRect(), b=to.getBoundingClientRect()
  const card=face.cloneNode(true)
  card.style.cssText=`position:fixed;left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px;pointer-events:none;z-index:5;border-radius:6px;box-shadow:0 0 14px #ffdc70`
  card.setAttribute('aria-hidden','true')
  document.body.append(card)
  if(collect)from.style.visibility='hidden'
  else to.style.visibility='hidden'
  await card.animate([
    {transform:'rotate(-6deg)'},
    {left:b.left+'px',top:b.top+'px',width:b.width+'px',height:b.height+'px',transform:'rotate(0deg)'}
  ],{duration:speed()*(collect?650:900),easing:'ease-in-out'}).finished
  to.style.visibility=''
  card.remove()
}
function badge(i,line){
  if(!i)return
  const b=document.createElement('b')
  b.textContent=line
  seat(i).querySelector('span').append(b)
}
function showCard(c){
  const el=document.querySelector('[data-card="'+c+'"]')
  el?.scrollIntoView({block:'nearest',inline:'nearest'})
  return el
}
async function resolve(a){
  const {to,r}=a,i=g.turn
  const hands=g.hands.map(h=>[...h]),books=g.books.map(b=>[...b])
  let pond=g.pond.length
  const paint=()=>table(hands,books,pond,i)
  const from=g.events.length
  const given=matching(hands[to],r)
  const drawn=g.pond[0]
  mode='busy'
  if($('advisor').open)renderAdvice()
  $('newGame').disabled=true
  button('Playing…')
  selected=to===0||i===0?r:null
  target=i===0?to:null
  paint()
  status((i?names[i]+' asks ':'You ask ')+(to?names[to]:'you')+' for '+plural(r)+'.')
  await wait(1150)
  g.ask(a)
  const checksum=g.checksum()
  if(replaying){
    if(actions[position++].checksum!==checksum)throw Error('Replay mismatch')
  }else actions.push({...a,i,checksum})
  const events=g.events.slice(from)
  const e=events[0]
  const answer=given.length?given.length+' × '+r.toUpperCase():'Go Fish!'
  if(i===0)badge(to,answer)
  const reply=names[to]+(to?' says':' say')+' “Go Fish!”'
  status(given.length?names[to]+(to?' gives ':' give ')+answer+' to '+(i?names[i]:'you')+'.':reply+(pond?'':' The pond is empty.'))
  await wait(900)
  async function transfer(c,receiver,source){
    const own=source===0
    const start=own?showCard(c):source===null?$('pool').querySelector('.back'):anchor(source).querySelector('.back')
    if(receiver===0){
      const rect=start.getBoundingClientRect()
      hands[0].push(c)
      paint()
      const end=showCard(c)
      await fly({getBoundingClientRect:()=>rect},end,end.firstElementChild)
    }else{
      await fly(start,anchor(receiver).querySelector('.back')||seat(receiver).querySelector('span'),own?start.firstElementChild:start,own)
      hands[receiver].push(c)
    }
    if(source===null)pond--
    else hands[source]=hands[source].filter(x=>x!==c)
    paint()
  }
  for(const c of given)await transfer(c,i,to)
  if(e.drew){
    await transfer(drawn,i,null)
    status(e.lucky?'Lucky catch! '+plural(r)+' · Ask again.':i?names[i]+' drew a card.':'You drew '+label(drawn)+'.')
    await wait(1450)
  }
  for(const event of events.slice(1)){
    const k=event.i
    if(event.type==='book'){
      const four=matching(hands[k],event.r)
      selected=k?null:event.r
      paint()
      if(k)anchor(k).innerHTML='<div class="kings">'+four.map(icon).join('')+'</div>'
      else showCard(four[1])
      status(describe(event)+' +1 point')
      await wait(2200)
      shelf(k).insertAdjacentHTML('beforeend',stack(event.r))
      const faces=k?[...anchor(k).querySelectorAll('img')]:four.map(c=>document.querySelector('[data-card="'+c+'"] img'))
      await Promise.all(faces.map(face=>fly(face,shelf(k).lastElementChild,face,true)))
      books[k].push(event.r)
      hands[k]=hands[k].filter(c=>of(c)!==event.r)
      paint()
    }else{
      status(describe(event))
      if(event.type==='refill')await transfer(g.hands[k][0],k,null)
      await wait(950)
    }
  }
  if(given.length&&!events.some(x=>x.type==='book'))await wait(900)
  selected=target=null
  updatePanels()
  $('newGame').disabled=false
}
function celebrate(){
  const winners=g.winners
  const shared=winners.length>1
  const title=shared?winners.map(i=>names[i]).join(' & '):winners[0]===0?'You win!':names[winners[0]]+' wins!'
  $('honor').textContent=shared?'Shared victory':'Winner'
  $('champions').textContent=title
  $('points').textContent=g.scores[winners[0]]+' books'+(shared?' each':'')
  $('standings').textContent=scores()
  for(const i of winners)(i?seat(i):$('mine')).classList.add('champion')
  document.querySelector('main').classList.add('finished')
  $('victory').hidden=false
  $('victory').scrollIntoView({block:'nearest'})
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
  // Decorative motion never consumes a deal or decision random stream.
  for(let j=0;j<48;j++){
    const petal=document.createElement('i')
    petal.style.cssText=`left:${(j*37)%100}%;--sway:${(j*47)%160-80}px;--delay:${j*23}ms;--time:${2400+j*67%1200}ms`
    petal.onanimationend=()=>petal.remove()
    $('blossoms').append(petal)
  }
}

async function advance(){
  const id=run
  while(id===run){
    while(document.querySelector('#setup[open],#rules[open]')&&id===run)await new Promise(resolve=>setTimeout(resolve,100))
    if(id!==run)return
    const i=g.turn
    if(g.over){
      mode='end'
      if($('advisor').open)renderAdvice()
      table()
      status((g.winners.length>1?'Shared win · ':'Winner · ')+g.winners.map(x=>names[x]).join(' & ')+' · '+scores())
      celebrate()
      button('New game',true)
      $('save').hidden=$('review').hidden=false
      return
    }
    if(!replaying&&!i){
      mode='choose'
      if($('advisor').open)renderAdvice()
      prompt()
      return
    }
    const a=replaying?actions[position]:choose(g.view(i),config.levels[i],streams[i],config.memory[config.levels[i]])
    if(!replaying&&!a.to&&matching(g.hands[0],a.r).length){
      mode='give'
      if($('advisor').open)renderAdvice()
      pending=a
      selected=a.r
      table()
      showCard(matching(g.hands[0],a.r)[0])
      status(names[i]+' asks you for '+plural(a.r)+'.')
      button('Give '+names[i]+' your '+plural(a.r),true)
      return
    }
    await resolve(a)
    await wait(450)
  }
}
$('ask').onclick=async()=>{
  if(mode==='end')return settings()
  if(!['choose','give'].includes(mode))return
  await resolve(mode==='give'?pending:{to:target,r:selected})
  advance()
}
function begin(replay=false){
  $('blossoms').replaceChildren()
  $('victory').hidden=true
  $('mine').classList.remove('champion')
  document.querySelector('main').classList.remove('finished')
  run++
  replaying=replay
  position=0
  if(!replay)actions=[]
  selected=target=pending=null
  $('save').hidden=$('review').hidden=true
  g=new Game(config.seed,config.levels.length)
  streams=config.botSeeds.map(random)
  mode='busy'
  updatePanels()
  table()
  advance()
}
$('review').onclick=()=>begin(true)
$('levels').innerHTML=names.slice(1).map((name,i)=>`<label>${name}<select>${['easy','medium','hard'].map((v,j)=>`<option value="${v}" ${i===j?'selected':''}>${v[0].toUpperCase()+v.slice(1)}</option>`).join('')}</select></label>`).join('')
$('number').onchange=()=>[...$('levels').children].forEach((el,i)=>el.hidden=i>=Number($('number').value))
function settings(){
  $('cancel').hidden=!g
  $('setup').showModal()
  $('setup').scrollTop=0
}
$('newGame').onclick=settings
$('setup').oncancel=e=>{if(!g)e.preventDefault()}
$('cancel').onclick=()=>$('setup').close()
$('start').onclick=()=>{
  for(const input of document.querySelectorAll('input')){
    if(!input.validity.valid||(input.id!=='seed'&&!input.value)){
      $('setup').querySelector('details').open=true
      input.focus()
      input.reportValidity()
      return
    }
  }
  const levels=['human',...[...$('levels').querySelectorAll('select')].slice(0,Number($('number').value)).map(el=>el.value)]
  const seed=$('seed').value===''?crypto.getRandomValues(new Uint32Array(1))[0]:Number($('seed').value)
  config={seed,levels,memory:{easy:0,medium:+$('medium').value,hard:+$('hard').value},
    botSeeds:levels.map((_,i)=>(seed*5+i+1)>>>0),id:Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')}
  $('setup').close()
  begin()
}
$('help').onclick=()=>$('rules').showModal()
document.querySelectorAll('.close').forEach(el=>el.onclick=()=>el.closest('dialog').close())
// All presentation and preselection stay outside the scoring module.
// The engine resolves before the animations finish. Publish only completed moves.
let visible
function updatePanels(){
  visible=g.view(0)
  if($('log').open)renderHistory()
  if($('advisor').open)renderAdvice()
}
function renderAdvice(){
  const view=visible
  const selectable=mode==='choose'&&!replaying
  $('suggestions').replaceChildren()
  if(mode==='end'||view.books.flat().length===13){
    $('adviceNote').textContent='All 13 books are complete. Open History to review the game.'
    return
  }
  $('adviceNote').textContent=selectable?
    'Based on your hand and the last four requests. Select a suggestion, then confirm at the table.':
    mode==='give'?'Close Advisor and give the requested cards. Suggestions will update after the transfer.':
    replaying?'Replay · Suggestions reflect the last completed move.':
    'Preview based on the last completed move. Suggestions update automatically and become selectable on your turn.'
  if(mode==='give')return
  advise(view).forEach((item,index)=>{
    const choice=document.createElement('button')
    choice.className='choice'
    choice.disabled=!selectable
    choice.innerHTML=`<em>${index+1}</em><b>Ask ${names[item.to]} for ${plural(item.r)}</b><small></small>`
    choice.querySelector('small').textContent=explain(item,names,plural)
    choice.onclick=()=>{
      if(mode!=='choose'||replaying||view!==visible)return
      $('advisor').close()
      target=item.to
      selected=item.r
      prompt()
      showCard(matching(view.hand,selected)[0])
      $('ask').focus()
    }
    $('suggestions').append(choice)
  })
}
$('advisorBtn').onclick=()=>{
  renderAdvice()
  $('advisor').showModal()
}
$('historyBtn').onclick=()=>{
  renderHistory()
  $('log').showModal()
}
function renderHistory(){
  const list=$('events')
  const asks=visible.events.filter(e=>e.type==='ask')
  const points=visible.books.map((books,i)=>names[i]+' '+books.length).join(' · ')
  list.innerHTML='<small>Visible moves</small><p>'+points+'</p>'
  for(const [i,level] of config.levels.entries()){
    const rows=asks.filter(e=>e.i===i)
    list.insertAdjacentHTML('beforeend',`<small>${names[i]} · ${level} · ${rows.filter(e=>e.count).length}/${rows.length} successful asks · ${rows.filter(e=>e.lucky).length} lucky</small><br>`)
  }
  visible.events.forEach((e,index)=>{
    const row=document.createElement('p')
    row.textContent=(index+1)+'. '+describe(e)
    list.append(row)
  })
  if(visible.books.flat().length===13)list.insertAdjacentHTML('beforeend','<p>Practice deal '+config.seed+'</p>')
}
$('save').onclick=()=>{
  const a=document.createElement('a')
  const data={config,actions,events:g.events,starter:g.starter,revision,version:'1.0.1'}
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  a.download='go-fish-'+config.seed+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
settings()
