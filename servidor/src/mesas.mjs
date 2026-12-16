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
  }else if(valid&&!own&&req.op==='create'&&['ajedrez','colores'].includes(req.kind)){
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
      if(own.state.winner!==null)finish(own,'faroles',own.state.winner,now);
    }
  }
  const open=[];
  for(const m of tables.values())if(m.phase==='wait'&&m!==own)
    open.push([m.id,m.kind,m.seats[0]]);
  return {open:open.length,current:own?view(own,actor):null,
    ...(valid&&req.op==='list'&&!own?{tables:open}:{}),...(error?{error}:{})};
}
