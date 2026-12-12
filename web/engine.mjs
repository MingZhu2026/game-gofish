export const ranks = "23456789TJQKA";
export const deck = Array.from(
  { length: 52 },
  (_, i) => "CDHS"[Math.floor(i / 13)] + ranks[i % 13].toLowerCase(),
).map((c) => c.replace("t", "10"));
export const rank = (c) => deck.indexOf(c) % 13;
export const label = (c) =>
  c.slice(1).toUpperCase() + "♣♦♥♠"["CDHS".indexOf(c[0])];

export function random(seed) {
  return () => {
    let t = (seed = (seed + 0x6d2b79f5) | 0)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle(seed) {
  const a = deck.slice(), rng = random(seed)
  for (let i=51;i;i--) {
    const j=Math.floor(rng()*(i+1))
    ;[a[i],a[j]]=[a[j],a[i]]
  }
  return a
}

export const of = c=>c.slice(1)
export const matching = (hand,r)=>hand.filter(c=>of(c)===r)
export const unique = hand=>[...new Set(hand.map(of))]

export class Game {
  constructor(seed,n,starter=Math.floor(random(seed^0x785c912f)()*n)){
    if(![2,3,4].includes(n)||!Number.isInteger(starter)||starter<0||starter>=n)throw Error('Invalid table')
    this.seed=seed
    this.turn=this.starter=starter
    this.pond=shuffle(seed)
    this.hands=Array.from({length:n},()=>[])
    this.books=this.hands.map(()=>[])
    this.events=[]
    for(let k=0;k<(n===4?5:7);k++)for(const h of this.hands)h.push(this.pond.shift())
    this.hands.forEach((h,i)=>this.collect(i))
    this.prepare()
  }
  get scores(){return this.books.map(b=>b.length)}
  get over(){return this.books.flat().length===13}
  get winners(){return this.over?this.scores.flatMap((x,i)=>x===Math.max(...this.scores)?[i]:[]):[]}
  collect(i){
    for(const r of unique(this.hands[i])){
      if(matching(this.hands[i],r).length!==4)continue
      this.books[i].push(r)
      this.hands[i]=this.hands[i].filter(c=>of(c)!==r)
      this.events.push({type:'book',i,r})
    }
  }
  next(){this.turn=(this.turn+1)%this.hands.length}
  prepare(){
    if(!this.over&&this.hands[this.turn].length&&this.hands.every((h,i)=>i===this.turn||!h.length)){
      this.events.push({type:"pass",i:this.turn})
      this.next()
    }
    while(!this.over&&!this.hands[this.turn].length){
      const i=this.turn
      if(this.pond.length){
        this.hands[i].push(this.pond.shift())
        this.events.push({type:'refill',i})
      }else{
        this.events.push({type:'skip',i})
        this.next()
      }
    }
  }
  view(i){
    return {i,hand:[...this.hands[i]],counts:this.hands.map(h=>h.length),
      books:this.books.map(b=>[...b]),pond:this.pond.length,events:this.events.map(e=>({...e}))}
  }
  ask({to,r}){
    const i=this.turn
    if(this.over||!Number.isInteger(to)||to===i||!this.hands[to]?.length||
      !matching(this.hands[i],r).length)throw Error('Illegal request')
    const given=matching(this.hands[to],r)
    const draw=!given.length&&this.pond.length?this.pond.shift():null
    const lucky=!!draw&&of(draw)===r
    this.events.push({type:'ask',i,to,r,count:given.length,drew:!!draw,lucky})
    this.hands[to]=this.hands[to].filter(c=>of(c)!==r)
    this.hands[i].push(...given)
    if(draw)this.hands[i].push(draw)
    this.collect(i)
    if(!given.length&&!lucky)this.next()
    this.prepare()
  }
  checksum(){
    const str=JSON.stringify([this.turn,this.hands,this.books,this.pond])
    let h=2166136261
    for(const c of str)h=Math.imul(h^c.charCodeAt(0),16777619)
    return (h>>>0).toString(16)
  }
}
