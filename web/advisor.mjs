import {scoreRequests,defaults} from './policy.mjs'
import {matching} from './engine.mjs'

// Remove Medium's random tie-breaking. Use only the requesting player's view.
export function advise(view){
  const ranked=scoreRequests(view,'medium',()=>0,defaults.medium)
  for(const item of ranked){
    item.held=matching(view.hand,item.r).length
    item.opponentCount=view.counts[item.to]
  }
  // Heads-up, holding fewer leaves more possible matches outside our hand.
  // At larger tables, prefer building on sets when the clues are equally strong.
  const headsUp=view.counts.length===2
  ranked.sort((a,b)=>b.score-a.score||
    (headsUp?a.held-b.held:b.held-a.held)||view.counts[b.to]-view.counts[a.to])
  const choices=[]
  // When evidence ties, offer a variety of ranks first.
  for(const score of new Set(ranked.map(x=>x.score))){
    const group=ranked.filter(x=>x.score===score)
    for(const item of group){
      if(!choices.some(x=>x.r===item.r))choices.push(item)
    }
    for(const item of group)if(!choices.includes(item))choices.push(item)
    if(choices.length>=3)break
  }
  return choices.slice(0,3)
}

export function explain({to,r,held,clue,opponentCount},names,plural){
  const who=names[to],rankName=plural(r)
  if(!clue)return `No recent clue. You hold ${held} of this rank and ${who} has ${opponentCount} ${opponentCount===1?"card":"cards"}.`
  if(clue.i===to){
    if(clue.lucky)return `${who} asked for ${rankName} and drew another in a lucky catch.`
    if(clue.count)return `${who} received ${clue.count} of this rank after asking for ${rankName}.`
    return `${who} asked for ${rankName}. Players must hold that rank to ask.`
  }
  return clue.count
    ? `A long shot. ${who} recently gave away all their ${rankName}.`
    : `A long shot. ${who} had no ${rankName} when last asked.`
}
