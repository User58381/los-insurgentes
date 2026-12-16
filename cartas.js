// Insurgentes · ¡Me queda una! Las reglas son las mismas en la mesa en línea y en la individual.
(function(root,make){
  const game=make();
  if(typeof module==='object'&&module.exports)module.exports=game;
  else root.CartasInsurgentes=game;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const COLORS=5,SIZE=50,HAND=6,MAX_TURNS=140;
  // Un solo ejemplar de cada número del 1 al 10 por tinta. El 8 permite elegir tinta.
  const color=card=>Math.floor(card/10);
  const number=card=>card%10+1;
  function shuffled(input,random){
    const list=input.slice();
    for(let i=list.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [list[i],list[j]]=[list[j],list[i]];
    }
    return list;
  }
  function start(random=Math.random){
    const deck=shuffled(Array.from({length:SIZE},(_,i)=>i),random);
    const top=deck.splice(deck.findIndex(c=>![2,8].includes(number(c))),1)[0];
    return {deck,discard:[],top,active:color(top),hands:[deck.splice(0,HAND),deck.splice(0,HAND)],
      side:0,turn:0,passes:0,winner:null,last:null};
  }
  function fits(s,card){
    return color(card)===s.active||number(card)===number(s.top)||number(card)===8||number(card)+number(s.top)===10;
  }
  function moves(s,seat=s.side){
    if(s.winner!==null||s.side!==seat)return [];
    const hand=s.hand||s.hands[seat];
    return hand.filter(card=>fits(s,card)).map(card=>({card,extra:number(card)+number(s.top)===10,
      choose:number(card)===8&&hand.length>1,take:number(card)===2?2:0}));
  }
  function draw(s,seat,n,random){
    let added=0;
    while(added<n){
      if(!s.deck.length){
        if(!s.discard.length)break;
        s.deck=shuffled(s.discard.splice(0),random);
      }
      s.hands[seat].push(s.deck.pop());added++;
    }
    return added;
  }
  function play(s,seat,cmd,random=Math.random){
    if(!cmd||s.winner!==null||seat!==s.side||cmd.turn!==s.turn||!Number.isInteger(cmd.card))return false;
    const hand=s.hands[seat],options=moves(s,seat),{card,choice}=cmd;
    const move=options.find(x=>x.card===card);
    if(card===-1){
      if(options.length||choice!==undefined)return false;
      const count=draw(s,seat,1,random);
      s.passes=count?0:s.passes+1;
      s.last={seat,card,count,extra:false};s.side=1-seat;
    }else{
      if(!move)return false;
      if(move.choose?(!Number.isInteger(choice)||choice<0||choice>=COLORS):choice!==undefined)return false;
      const previous=number(s.top);
      s.discard.push(s.top);s.top=card;s.passes=0;
      hand.splice(hand.indexOf(card),1);
      s.active=move.choose?choice:color(card);
      const count=move.take?draw(s,1-seat,move.take,random):0;
      s.last={seat,card,previous,count,extra:move.extra};
      if(!hand.length)s.winner=seat;
      else if(!move.extra)s.side=1-seat;
    }
    s.turn++;
    if(s.winner===null&&(s.turn>=MAX_TURNS||s.passes>=2)){
      const [a,b]=s.hands.map(h=>h.length);
      s.winner=a===b?-1:a<b?0:1;
    }
    return true;
  }
  function publicState(s,seat){
    return {top:s.top,active:s.active,hand:s.hands[seat].slice(),otherCount:s.hands[1-seat].length,
      stock:s.deck.length+s.discard.length,side:s.side,turn:s.turn,winner:s.winner,last:s.last&&{...s.last}};
  }
  // El rival local solo sopesa sus propias cartas y el descarte visible.
  function robot(s,random=Math.random){
    const view=publicState(s,s.side),opts=moves(view);
    if(!opts.length)return {turn:s.turn,card:-1};
    function score(m){
      const left=view.hand.filter(c=>c!==m.card),key=m.choose?-1:color(m.card);
      const follow=left.some(c=>fits({top:m.card,active:key},c));
      return (m.extra&&follow?9:0)+m.take*(view.otherCount<3?4:1)+
        left.filter(c=>color(c)===key).length-(m.choose?1:0)+random()*.4;
    }
    const sorted=opts.map(m=>({m,score:score(m)})).sort((a,b)=>b.score-a.score),move=sorted[0].m;
    const cmd={card:move.card,turn:s.turn};
    if(move.choose){
      const counts=Array(COLORS).fill(0);
      for(const c of view.hand)if(c!==move.card)counts[color(c)]++;
      cmd.choice=counts.indexOf(Math.max(...counts));
    }
    return cmd;
  }
  return {COLORS,SIZE,HAND,MAX_TURNS,color,number,start,fits,moves,play,publicState,robot};
});
