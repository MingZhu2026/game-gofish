import {Game,random} from './web/engine.mjs'
import {choose,defaults,revision} from './web/policy.mjs'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {createInterface} from 'node:readline'
const hashes=Object.fromEntries(['rules.json','web/engine.mjs','web/policy.mjs'].map(f=>[f,createHash('sha256').update(readFileSync(f)).digest('hex')]))
function play(trial,save){
  const {deal,seats,starter,botSeeds}=trial
  const g=new Game(deal,seats.length,starter),streams=botSeeds.map(random)
  const moves=[]
  let last=-1,streak=0,max=0,hits=0
  while(!g.over&&moves.length<1000){
    const i=g.turn
    streak=last===i?streak+1:1
    max=Math.max(max,streak)
    last=i
    const a=choose(g.view(i),seats[i],streams[i])
    const start=g.events.length
    g.ask(a)
    hits+=Number(g.events[start].count>0)
    moves.push(save?{i,...a,events:g.events.slice(start),checksum:g.checksum()}:a)
  }
  if(save||!g.over)writeFileSync('replay-'+deal+'-'+seats.join('-')+'.json',JSON.stringify({trial,hashes,revision,defaults,moves}))
  return {...trial,status:g.over?'complete':'stall',books:g.scores,hits,max,requests:moves.length}
}
if(process.argv[2]==='multi'){
  for(const n of [3,4])for(const level of ['easy','medium','hard']){
    let wins=0,books=0,hits=0,requests=0,stalls=0,streak=0
    const games=100*n
    for(let d=1;d<=100;d++)for(let seat=0;seat<n;seat++){
      const seats=Array(n).fill('medium')
      seats[seat]=level
      const v=play({deal:d,seats,starter:d%n,botSeeds:seats.map((_,i)=>d*10+i)},false)
      if(v.status!=='complete'){stalls++;continue}
      const best=Math.max(...v.books)
      if(v.books[seat]===best)wins+=1/v.books.filter(x=>x===best).length
      books+=v.books[seat];hits+=v.hits;requests+=v.requests;streak+=v.max
    }
    console.log(JSON.stringify({n,level,games,wins:wins/games,books:books/games,tableHitRate:hits/requests,meanLongestStreak:streak/games,meanRequests:requests/games,stalls}))
  }
}else{
  for await(const line of createInterface({input:process.stdin})){
    const t=JSON.parse(line)
    console.log(JSON.stringify(play(t,t.deal===1||t.deal===251)))
  }
}
