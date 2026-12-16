// Dos faroles. Las cartas siempre permanecen del lado del servidor en una partida en red.
(function(root,make){
  const game=make();
  if(typeof module==='object'&&module.exports)module.exports=game;
  else root.DosFaroles=game;
})(typeof window!=='undefined'?window:globalThis,function(){
  'use strict';
  const GOAL=7;
  // Cuatro tintas, cinco sellos. Hay dos ejemplares de cada combinación.
  const color=n=>Math.floor(n%20/5), shape=n=>n%5;
  const fits=(a,b)=>color(a)===color(b)||shape(a)===shape(b);
  function shuffled(list,random){
    const next=list.slice();
    for(let n=next.length-1;n>0;n--){
      const i=Math.floor(random()*(n+1));
      [next[n],next[i]]=[next[i],next[n]];
    }
    return next;
  }
  function start(random=Math.random){
    const deck=shuffled(Array.from({length:40},(_,i)=>i),random);
    const left=deck.pop(),other=deck.findIndex(c=>!fits(left,c));
    const lanterns=[left,...deck.splice(other,1)];
    return {deck,discard:[],lanterns,hands:[deck.splice(0,5),deck.splice(0,5)],side:0,
      points:[0,0],turn:0,winner:null,last:null};
  }
  const value=(lanterns,n)=>Number(fits(n,lanterns[0]))+Number(fits(n,lanterns[1]));
  function moves(s,seat=s.side){
    const result=[];
    if(s.winner!==null||s.side!==seat)return result;
    for(const card of s.hands[seat]){
      s.lanterns.forEach((top,pile)=>{
        if(fits(card,top))result.push({card,pile,gain:value(s.lanterns,card)});
      });
    }
    return result;
  }
  function play(s,seat,cmd,random=Math.random){
    if(!cmd||s.winner!==null||seat!==s.side||cmd.turn!==s.turn)return false;
    const hand=s.hands[seat],choices=moves(s);
    if(choices.length){
      const move=choices.find(a=>a.card===cmd.card&&a.pile===cmd.pile);
      if(!move)return false;
      const {card,pile,gain}=move;
      hand.splice(hand.indexOf(card),1);
      s.discard.push(s.lanterns[pile]);
      s.lanterns[pile]=card;
      s.points[seat]+=gain;
      s.last={seat,card,pile,gain};
    }else{
      // Sin coincidencias, cambia una carta a elección y pasa el turno.
      if(cmd.pile!==-1||!hand.includes(cmd.card))return false;
      s.discard.push(hand.splice(hand.indexOf(cmd.card),1)[0]);
      s.last={seat,gain:0};
    }
    if(!s.deck.length)s.deck=shuffled(s.discard.splice(0),random);
    hand.push(s.deck.pop());
    s.turn++;
    if(s.points[seat]>=GOAL)s.winner=seat;
    else if(s.turn>=80)s.winner=s.points[0]===s.points[1]?-1:Number(s.points[1]>s.points[0]);
    s.side=1-seat;
    return true;
  }
  function robot(s,random=Math.random){
    const options=moves(s);
    const best=options.filter(x=>x.gain===2),pool=best.length?best:options;
    return {turn:s.turn,...(pool.length?pool[Math.floor(random()*pool.length)]:{card:s.hands[s.side][0],pile:-1})};
  }
  function publicState(s,seat){
    return {lanterns:[...s.lanterns],hand:[...s.hands[seat]],side:s.side,points:[...s.points],turn:s.turn,winner:s.winner,last:s.last&&{...s.last}};
  }
  return {GOAL,color,shape,fits,value,start,moves,play,robot,publicState};
});
