import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Game,deck,random,matching,shuffle,of} from './web/engine.mjs'
import {choose} from './web/policy.mjs'

const levels=['easy','medium','hard']
function check(g){
  const table=[...g.pond,...g.hands.flat(),...g.books.flat().flatMap(r=>deck.filter(c=>of(c)===r))]
  assert.deepEqual(table.sort(),deck.slice().sort())
  for(const hand of g.hands)for(const card of hand)assert(matching(hand,of(card)).length<4)
}
assert.equal(new Game(491,4).books[0][0],'5')
for(const c of deck)assert(readFileSync('web/cards/'+c+'.svg').length)
// Deal 44417: Bob has no 5s. The next pond card completes our book.
{
  const g=new Game(44417,4)
  assert.equal(g.turn,0)
  assert.deepEqual(matching(g.hands[0],'5'),['H5','S5','C5'])
  assert.deepEqual(matching(g.hands[2],'5'),[])
  assert.equal(g.pond[0],'D5')
  g.ask({to:2,r:'5'})
  assert.deepEqual(g.events,[
    {type:'ask',i:0,to:2,r:'5',count:0,drew:true,lucky:true},
    {type:'book',i:0,r:'5'}
  ])
  assert.deepEqual(g.books[0],['5'])
  assert.deepEqual(g.hands[0],['Dj','H2'])
  assert.equal(g.pond.length,31)
  assert.equal(g.turn,0)
  check(g)
  g.ask({to:1,r:'2'})
  assert.equal(g.events[2].i,0)
  assert(g.hands[0].includes('C2'))
  check(g)
}

// Isolate the last-card and refill boundaries while conserving all 52 cards.
for(const keepCard of [true,false])for(const lastDraw of [true,false]){
  const g=new Game(44417,4)
  const extra=g.hands[0].splice(0,keepCard?1:2)
  g.hands[1].push(...extra)
  if(lastDraw)g.hands[1].push(...g.pond.splice(1))
  g.collect(1)
  check(g)
  const start=g.events.length
  g.ask({to:2,r:'5'})
  const follow=keepCard?[]:[lastDraw?'skip':'refill']
  assert.deepEqual(g.events.slice(start).map(e=>e.type),['ask','book',...follow])
  assert.equal(g.turn,!keepCard&&lastDraw?1:0)
  if(!keepCard&&!lastDraw)assert.deepEqual(g.hands[0],['S3'])
  check(g)
}

const seen=new Set()
for(const n of [2,3,4])for(let seed=0;seed<150;seed++){
  const g=new Game(seed,n), replay=new Game(seed,n)
  assert.equal(g.pond.length,[0,0,38,31,32][n])
  assert.throws(()=>g.ask({to:g.turn,r:'k'}))
  assert.throws(()=>g.ask({to:(g.turn+1)%n,r:'x'}))
  const streams=g.hands.map((_,i)=>random(seed*10+i))
  let turn=0
  while(!g.over){
    assert(++turn<=1000)
    const i=g.turn,view=g.view(i)
    const action=choose(view,levels[(i+seed)%3],streams[i])
    const start=g.events.length
    const before=matching(g.hands[action.to],action.r).length
    const pond=g.pond.length,top=g.pond[0]
    g.ask(action)
    replay.ask(action)
    assert.equal(g.checksum(),replay.checksum())
    check(g)
    const events=g.events.slice(start)
    events.forEach(e=>seen.add(e.type))
    assert.equal(events[0].count,before)
    assert.equal(events[0].lucky,!before&&!!top&&of(top)===action.r)
    assert.equal(events[0].drew,!before&&pond>0)
    if(events[0].lucky)seen.add('lucky')
    if(!pond&&!before)seen.add('dry')
    if(!g.over&&!events.some(e=>['pass','skip'].includes(e.type)))
      assert.equal(g.turn,before||events[0].lucky?i:(i+1)%n)
  }
  if(g.winners.length>1)seen.add('tie')
  assert.equal(g.scores.reduce((a,b)=>a+b),13)
}
for(const key of ['lucky','dry','refill','book','skip','pass','tie'])assert(seen.has(key),key)
for(const level of levels){
  const g=new Game(3,4,0)
  const v=g.view(0)
  ;[g.hands[1][0],g.hands[2][0]]=[g.hands[2][0],g.hands[1][0]]
  assert.deepEqual(g.view(0),v)
  assert.deepEqual(choose(v,level,random(11)),choose(g.view(0),level,random(11)))
}
const a=new Game(5,4,1),b=new Game(5,4,1)
const r=a.hands[1].map(of).find(x=>!matching(a.hands[2],x).length&&of(a.pond[0])!==x)
assert(r)
const j=b.pond.findIndex(c=>of(c)!==r&&of(c)!==of(a.pond[0]))
;[b.pond[0],b.pond[j]]=[b.pond[j],b.pond[0]]
for(const g of [a,b])g.ask({to:2,r})
assert.deepEqual(a.view(0),b.view(0))
assert.notDeepEqual(a.view(1),b.view(1))
for(const file of readdirSync('.').filter(x=>x.startsWith('replay-'))){
  const {trial:t,hashes,moves}=JSON.parse(readFileSync(file))
  for(const [path,hash] of Object.entries(hashes))assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),hash)
  const g=new Game(t.deal,t.seats.length,t.starter),streams=t.botSeeds.map(random)
  for(const {i,to,r,checksum,events} of moves){
    assert.equal(g.turn,i)
    assert.deepEqual(choose(g.view(i),t.seats[i],streams[i]),{to,r})
    const first=g.events.length
    g.ask({to,r})
    assert.deepEqual(g.events.slice(first),events)
    assert.equal(g.checksum(),checksum)
  }
  assert(g.over)
}
console.log('450 deals, card conservation, privacy, policy and replay checks passed',seen)
