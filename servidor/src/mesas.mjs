// Reglas sin DOM de ajedrez.js y cartas.js. El test comprueba su paridad con el navegador.
const chess=(()=>{
  const files='abcdefgh', promos='qrbn';
  const row=i=>i>>3, col=i=>i&7;
  const coord=i=>files[col(i)]+(8-row(i));
  const color=p=>!p?0:p===p.toUpperCase()?1:-1;
  const owned=(kind,side)=>side===1?kind.toUpperCase():kind;
  const inside=(x,y)=>x>=0&&y>=0&&x<8&&y<8;
  const cross=[[0,1],[0,-1],[1,0],[-1,0]], diagonal=[[1,1],[1,-1],[-1,1],[-1,-1]];
  const rays=cross.concat(diagonal);
  const knights=[[1,2],[1,-2],[-1,2],[-1,-2],[2,1],[2,-1],[-2,1],[-2,-1]];
  const corner={0:8,7:4,56:2,63:1};
  function start(){
    return {b:[...'rnbqkbnrpppppppp',...Array(32).fill(''),...'PPPPPPPPRNBQKBNR'],side:1,rights:15,ep:-1,quiet:0};
  }
  function attacked(b,i,by){
    const x=col(i),y=row(i),knight=owned('n',by);
    for(const [u,v] of knights){
      if(inside(x+u,y+v)&&b[i+v*8+u]===knight)return true;
    }
    for(const [u,v] of rays){
      const diag=!!(u&&v);
      for(let n=1;inside(x+n*u,y+n*v);n++){
        const p=b[i+n*(v*8+u)];
        if(!p)continue;
        if(color(p)===by){
          const k=p.toLowerCase();
          if(k==='q'||k===(diag?'b':'r')||(n===1&&(k==='k'||(diag&&v===by&&k==='p'))))return true;
        }
        break;
      }
    }
    return false;
  }
  const check=({b,side})=>attacked(b,b.indexOf(owned('k',side)), -side);
  function move(s,m){
    const b=s.b.slice(), {from,to}=m, side=s.side, kind=b[from].toLowerCase();
    const captured=b[to]||m.ep;
    let rights=s.rights&~(corner[from]|corner[to]);
    b[to]=m.promo?owned(m.promo,side):b[from];
    b[from]='';
    if(m.ep)b[to+8*side]='';
    if(kind==='k'){
      rights&=side===1?12:3;
      if(m.castle){
        const rook=from+(to>from?3:-4);
        b[(from+to)/2]=b[rook]; b[rook]='';
      }
    }
    return {b,side:-side,rights,ep:kind==='p'&&Math.abs(from-to)===16?(from+to)/2:-1,
      quiet:kind==='p'||captured?0:s.quiet+1};
  }
  function legal(s){
    const {b,side}=s,king=b.indexOf(owned('k',side)),moves=[];
    function add(m){
      const next=move(s,m);
      if(!attacked(next.b,m.from===king?m.to:king,-side))moves.push(m);
    }
    for(let from=0;from<64;from++){
      if(color(b[from])!==side)continue;
      const k=b[from].toLowerCase(),x=col(from),y=row(from);
      if(k==='p'){
        const pawn=(to,ep=false)=>{
          if(row(to)===0||row(to)===7){for(const promo of promos)add({from,to,promo});}
          else add({from,to,ep});
        };
        const ahead=from-8*side;
        if(!b[ahead]){
          pawn(ahead);
          if(y===(side===1?6:1)&&!b[ahead-8*side])pawn(ahead-8*side);
        }
        for(const u of [-1,1])if(inside(x+u,y-side)){
          const to=ahead+u;
          if(color(b[to])===-side)pawn(to);
          else if(s.ep===to&&b[from+u]===owned('p',-side))pawn(to,true);
        }
        continue;
      }
      const directions=k==='n'?knights:k==='r'?cross:k==='b'?diagonal:rays;
      for(const [u,v] of directions){
        for(let n=1;inside(x+n*u,y+n*v);n++){
          const to=from+n*(v*8+u);
          if(color(b[to])===side)break;
          add({from,to});
          if(b[to]||k==='k'||k==='n')break;
        }
      }
      if(k==='k'&&from===(side===1?60:4)&&s.rights&&!check(s)){
        for(const d of [-1,1]){
          const rook=from+(d===1?3:-4);
          if(!(s.rights&corner[rook])||b[rook]!==owned('r',side))continue;
          if(b[from+d]||b[from+2*d]||(d<0&&b[from-3]))continue;
          if(!attacked(b,from+d,-side))add({from,to:from+2*d,castle:true});
        }
      }
    }
    return moves;
  }
  function position(s,moves){
    const ep=s.ep!==-1&&(moves||legal(s)).some(m=>m.ep)?s.ep:-1;
    return s.b.map(p=>p||'.').join('')+'/'+s.side+'/'+s.rights+'/'+ep;
  }
  function insufficient(b){
    let n=0,bishops=0,complex=0;
    for(let i=0;i<64;i++){
      const p=b[i].toLowerCase();
      if(!p||p==='k')continue;
      if(p!=='n'&&p!=='b')return false;
      n++;
      if(p==='b'){bishops++;complex|=1<<((row(i)+col(i))%2);}
    }
    return n<=1||(n===bishops&&complex!==3);
  }
  function outcome(s,moves,count){
    if(!moves.length)return check(s)?(s.side===1?'loss':'win'):'ahogado';
    if(insufficient(s.b))return 'material';
    if(count>=5)return 'repetición';
    if(s.quiet>=150)return '75 jugadas';
    return '';
  }
  return {start,move,legal,position,outcome};
})();
const cards=(()=>{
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
})();

// Cada jugador puede sentarse en una sola mesa. No se exponen las manos de otros ni se
// persisten conversaciones, partidas o nombres. Los identificadores caducan con la sesión.
function begin(m,guest,now){
  m.seats.push(guest);
  m.phase='play';
  m.last=now;
  if(m.kind==='ajedrez'){
    m.state=chess.start();
    m.legal=chess.legal(m.state);
    m.positions=new Map([[chess.position(m.state,m.legal),1]]);
  }else m.state=cards.start();
}
function finish(m,reason,winner,now){
  Object.assign(m,{phase:'end',reason,winner,last:now});
}
function chessMove(m,c,seat,now){
  if(seat!==(m.state.side===1?0:1)||c.turn!==m.turn)return;
  const move=m.legal.find(x=>x.from===c.from&&x.to===c.to&&x.promo===c.promo);
  if(!move)return;
  m.lastMove={from:move.from,to:move.to};
  m.state=chess.move(m.state,move);
  m.legal=chess.legal(m.state);
  const key=chess.position(m.state,m.legal),n=(m.positions.get(key)||0)+1;
  m.positions.set(key,n);
  m.turn++;
  m.last=now;
  const result=chess.outcome(m.state,m.legal,n);
  if(result)finish(m,result==='win'||result==='loss'?'mate':result,result==='win'?0:result==='loss'?1:-1,now);
}
function view(m,actor){
  const seat=m.seats.indexOf(actor);
  if(seat<0||m.gone.has(actor))return null;
  const {id,kind,phase,reason,winner}=m;
  const data={id,kind,phase,seat,seats:[...m.seats],reason,winner};
  if(m.state){
    if(kind==='ajedrez'){
      data.board={...m.state,b:[...m.state.b],turn:m.turn,last:m.lastMove};
    }else data.cards=cards.publicState(m.state,seat);
  }
  return data;
}
export function tableSync(cache,req,actor,online,now){
  const tables=cache.recessTables??=new Map();
  const connected=new Set(online.map(p=>p.playerId));
  const valid=req&&typeof req==='object'&&connected.has(actor);
  let own=null;
  for(const [id,t] of tables){
    if(!['ajedrez','diez'].includes(t.kind)){tables.delete(id);continue;}
    const exited=t.seats.find(pid=>!connected.has(pid));
    if(exited&&t.phase!=='end'){
      if(t.phase==='wait'){tables.delete(id);continue;}
      t.gone.add(exited);
      finish(t,'salida',-1,now);
    }
    if((t.phase==='wait'&&now-t.last>90000)||(t.phase==='end'&&now-t.last>90000)||
       t.gone.size===t.seats.length){tables.delete(id);continue;}
    if(t.phase==='play'&&now-t.last>300000)finish(t,'tiempo',-1,now);
    if(t.seats.includes(actor)&&!t.gone.has(actor))own=t;
  }
  let error='';
  if(valid&&req.op==='leave'&&own&&req.id===own.id){
    if(own.phase==='play')finish(own,'salida',-1,now);
    own.gone.add(actor);
    if(own.gone.size===own.seats.length)tables.delete(own.id);
    own=null;
  }else if(valid&&!own&&req.op==='create'&&['ajedrez','diez'].includes(req.kind)){
    own={id:crypto.randomUUID(),kind:req.kind,phase:'wait',seats:[actor],last:now,turn:0,gone:new Set()};
    tables.set(own.id,own);
  }else if(valid&&!own&&req.op==='join'){
    const t=tables.get(req.id);
    if(t&&t.phase==='wait'&&t.kind===req.kind){
      begin(t,actor,now);own=t;
    }else error='ocupada';
  }else if(valid&&own?.phase==='play'&&req.op==='move'&&req.id===own.id){
    const seat=own.seats.indexOf(actor);
    if(own.kind==='ajedrez')chessMove(own,req,seat,now);
    else if(cards.play(own.state,seat,req)){
      own.last=now;
      if(own.state.winner!==null)finish(own,own.state.hands.some(hand=>!hand.length)?'vacia':'limite',own.state.winner,now);
    }
  }
  const open=[];
  for(const m of tables.values())if(m.phase==='wait'&&m!==own)
    open.push([m.id,m.kind,m.seats[0]]);
  return {open:open.length,current:own?view(own,actor):null,
    ...(valid&&req.op==='list'&&!own?{tables:open}:{}),...(error?{error}:{})};
}
