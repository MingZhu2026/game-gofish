import {unique,matching} from './engine.mjs'
export const defaults={easy:0,medium:4,hard:40}
export const revision='1'
export function scoreRequests(view,level,rng,memory=defaults[level]){
  const {i,hand,counts,events}=view
  const options=[]
  const recent=memory?events.filter(e=>e.type==='ask').slice(-memory):[]
  for(const r of unique(hand))counts.forEach((n,to)=>{
    if(!n||to===i)return
    let known=0,age=0,draws=0,clue=null
    for(const e of recent){
      age++
      if(e.r===r&&e.i===to){known=1;clue=e;age=draws=0}
      if(e.r===r&&e.to===to){known=-1;clue=e;age=draws=0}
      if(e.i===to&&e.drew&&!e.lucky)draws++
    }
    let score=rng()
    if(level==='medium')score+=known*1.3/(1+age*.4)
    if(level==='hard'){
      const evidence=known<0?known/(1+draws*2):known
      score=score*.45+evidence*4+matching(hand,r).length*.4+Math.min(n,8)*.08
    }
    options.push({to,r,score,clue})
  })
  return options
}
export function choose(view,level,rng,memory=defaults[level]){
  const {to,r}=scoreRequests(view,level,rng,memory).sort((a,b)=>b.score-a.score)[0]
  return {to,r}
}
