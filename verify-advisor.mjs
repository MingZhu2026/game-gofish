import assert from 'node:assert/strict'
import {Game,random,matching,unique} from './web/engine.mjs'
import {choose} from './web/policy.mjs'
import {advise,explain} from './web/advisor.mjs'

const example={i:0,hand:['C8','D2'],counts:[2,2,0],events:[]}
const clue={type:'ask',i:1,to:2,r:'8',count:1}
const other={...clue,r:'k'}
assert.equal(advise({...example,events:[clue,other,other,other]})[0].clue,clue)
assert.deepEqual(advise({...example,events:[clue,other,other,other,other]}),advise(example))
assert.equal(advise({...example,events:[clue,{...clue,i:2,to:1}]})[0].r,'2')
assert.equal(advise({...example,hand:['C8']}).length,1)
assert.equal(advise({...example,counts:[2,0,0]}).length,0)
let decisions=0
for(const n of [2,3,4])for(const follow of [0,.25,.5,.75,1]){
  let credit=0,books=0,asks=0,success=0
  for(let seed=1501;seed<=2000;seed++){
    const game=new Game(seed,n)
    const streams=game.hands.map((_,i)=>random(seed*5+i+1))
    const obey=random(seed+7900)
    let steps=0
    while(!game.over){
      assert(++steps<1000)
      const i=game.turn,v=game.view(i)
      let action=choose(v,i?'medium':'easy',streams[i])
      if(!i){
        const hints=advise(v)
        const size=unique(v.hand).length*v.counts.slice(1).filter(Boolean).length
        assert.equal(hints.length,Math.min(3,size))
        assert.equal(new Set(hints.map(h=>h.to+'-'+h.r)).size,hints.length)
        assert.deepEqual(hints,advise(game.view(0)))
        for(const h of hints){
          assert(h.to&&v.counts[h.to]&&matching(v.hand,h.r).length)
          if(h.clue)assert(v.events.filter(e=>e.type==='ask').slice(-4).includes(h.clue))
          assert(!explain(h,['You','Alice','Bob','Charlie'],r=>r).includes('undefined'))
        }
        if(obey()<follow)action=hints[0]
        asks++
        success+=Number(matching(game.hands[action.to],action.r).length>0)
      }
      game.ask(action)
    }
    if(game.winners.includes(0))credit+=1/game.winners.length
    books+=game.scores[0]
  }
  decisions+=asks
  console.log(JSON.stringify({n,follow,games:500,credit,books:books/500,asks,success}))
}
const g=new Game(7,4,0)
const before=advise(g.view(0))
;[g.hands[1][0],g.pond[0]]=[g.pond[0],g.hands[1][0]]
assert.deepEqual(before,advise(g.view(0)))
console.error(decisions,'decisions checked')
