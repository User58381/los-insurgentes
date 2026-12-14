(function(root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./saltos-mundos.js'));
  else root.SaltosEngine = factory(root.SaltosMundos);
})(typeof globalThis !== 'undefined' ? globalThis : this, function(worlds) {
  'use strict';

  // Coordinates are in 24 px tiles, measured from the bottom of the section (y=270).
  // Small fixed steps keep movement and head bumps consistent across refresh rates.
  const TICK = 1 / 120, SPEED = 188, GRAVITY = 1100, JUMP = 506;
  const names = worlds.map(m => m.name);
  const clamp = (n, a, b) => Math.max(a, Math.min(n, b));
  const moveTowards = (n, goal, delta) => n + clamp(goal - n, -delta, delta);
  const horizontal = (p, b, slack=0) => p.x + p.w > b.x + slack && p.x < b.x + b.w - slack;
  const touches = (p, b, slack=0) => horizontal(p,b,slack) && p.y + p.h > b.y + slack && p.y < b.y + b.h - slack;
  const solid = b => !b.dead && !b.hidden && b.kind !== 'ledge' && b.kind !== 'lava';
  const rand = (s, a, b) => a + Math.floor(clamp(s.random(), 0, .99999999) * (1+b-a));
  const copy = a => a.map(o => ({...o}));

  function emit(s,type,data) {
    s.events.push({type, x:s.player.x+s.player.w/2, y:s.player.y, ...data});
  }

  function create({random = Math.random, level = 1} = {}) {
    const map = worlds[level-1] || worlds[0];
    const s = {phase:'playing', level:worlds.indexOf(map)+1, name:map.name, random,
      width:map.width, viewWidth:480, camX:0, camY:0,
      time:0, carry:0, score:0, coins:0, correct:0, lives:3, events:[],
      platforms:map.platforms, tokens:map.tokens, enemies:map.enemies,
      checkpoints:copy(map.checkpoints), segments:map.segments, warps:map.warps || [], goal:map.goal,
      spawn:map.spawn, challenge:null, nextChallenge:3, held:false, buffered:0, coyote:0,
      shots:[], shotDelay:0,
      player:{x:0,y:0,w:18,h:23,vx:0,vy:0,facing:1,grounded:false,shield:false,star:0,wing:0,magnet:0,yoshi:0,flower:0,crouch:false,invuln:0},
      bridgeDown:false, bridgeEnd:0, moving:[], bumps:[], cells:[]};
    // A lift loops in a train, so the next platform is reachable from either bank.
    for (const b of s.platforms.filter(b=>b.motion==='elevator')) {
      b.y=((b.y+36+324)%324)-36;
      for(const shift of [108,216]) s.platforms.push({...b,y:(b.y+36+shift)%324-36});
    }
    // Each 96 px cell contains its fixed terrain + 48 px margin. A single cell
    // covers every movement query, even when tiles are very large or adjacent.
    for (let i=0; i<=Math.ceil(s.width/96); i++) s.cells.push([]);
    for (const b of s.platforms) {
      if (b.tile === 401) s.bridgeEnd = Math.max(s.bridgeEnd,b.x+b.w);
      if (b.motion) { b.startX=b.x; b.startY=b.y; s.moving.push(b); }
      const margin = b.motion === 'x' ? 96 : 48;
      for(let i=Math.floor((b.x-margin)/96); i<=Math.floor((b.x+b.w+margin)/96); i++) {
        if(s.cells[i]) s.cells[i].push(b);
      }
    }
    for (const e of s.enemies) setEnemy(s,e);
    place(s,s.spawn);
    return s;
  }

  function next(s) {
    if (s.phase !== 'clear' || s.level >= worlds.length) return false;
    const fresh = create({level:s.level+1,random:s.random});
    fresh.score=s.score; fresh.coins=s.coins; fresh.correct=s.correct;
    fresh.lives=s.lives<3 ? s.lives+1 : s.lives; fresh.viewWidth=s.viewWidth;
    fresh.player.shield=s.player.shield;
    fresh.lastPower=s.lastPower; fresh.powerBag=s.powerBag;
    Object.assign(s,fresh);
    camera(s,true);
    return true;
  }

  function nearby(s,x) { return s.cells[Math.floor(x/96)] || []; }

  function place(s,spot) {
    const p=s.player;
    s.segment = s.segments.find(z=>spot.x>=z.left && spot.x<z.right) || s.segments[0];
    p.x=spot.x-p.w/2; p.y=spot.y-23; p.h=23;
    p.vx=0; p.vy=0; p.facing=1; p.grounded=false; p.floor=null;
    s.shots.length=0; s.challenge=null; s.nextChallenge=3; s.buffered=0; s.coyote=0; s.warpTime=0;
    camera(s,true);
  }

  function camera(s,snap) {
    const p=s.player,z=s.segment;
    // Consistent look-ahead, with a vertical dead zone for small hops.
    const x=clamp(p.x+p.w/2-s.viewWidth*.36,z.left,Math.max(z.left,z.right-s.viewWidth));
    const y=clamp(p.y-(p.grounded ? 126 : clamp(p.y-s.camY,62,160)),-198,0);
    s.camX=snap ? x : clamp(s.camX+(x-s.camX)*.11,z.left,Math.max(z.left,z.right-s.viewWidth));
    // In portrait the usual look-ahead scrolls the first choice offscreen
    // before the player reaches the last. Keep the whole row in view while
    // walking under it, even after a rotation. Do not lock the player in.
    const row=s.challenge?.blocks;
    if(row?.length) {
      const first=row[0].x, last=row[2].x+row[2].w, center=p.x+p.w/2;
      const minX=Math.max(z.left,last+6-s.viewWidth);
      const maxX=Math.min(first-6,Math.max(z.left,z.right-s.viewWidth));
      if(center>=first-12 && center<=last+12 && minX<=maxX)
        s.camX=clamp(s.camX,minX,maxX);
    }
    s.camY=snap ? y : s.camY+(y-s.camY)*.1;
  }

  function setEnemy(s,e) {
    const [w,h] = e.kind==='fire' ? [12,12] : e.kind==='boss' ? [42,44] :
      e.kind==='plant' ? [20,30] : e.kind==='flyer' ? [22,19] : [20,18];
    if (e.kind!=='fire' && e.kind!=='boss' && e.kind!=='plant') { e.x+=(24-w)/2; e.y+=24-h; }
    e.w=w; e.h=h; e.startX=e.x; e.startY=e.y;
    e.vx=0;
    if(e.kind==='plant' || e.kind==='fire') return;
    if(e.kind==='flyer') {e.vx=-36; return;}
    // Find a continuous walkable strip. Never patrol through pipes or pits.
    const x=e.x+w/2, feet=e.y+h;
    let bottom=Infinity;
    for (const b of nearby(s,x)) {
      if(!b.hidden && b.kind!=='lava' && !b.motion && b.y>=feet-16 &&
        b.x<=x && x<b.x+b.w && b.y<bottom) bottom=b.y;
    }
    if(!Number.isFinite(bottom) || bottom>270) bottom=feet;
    e.y=e.startY=bottom-h;
    function clearance(x) {
      let under=false;
      for(const b of nearby(s,x)) {
        if(b.hidden || b.motion || b.kind==='lava' || x<b.x || x>=b.x+b.w) continue;
        if(b.y===bottom) under=true;
        if(solid(b) && b.y<bottom && b.y+b.h>bottom-h) return false;
      }
      return under;
    }
    const limit=e.kind==='boss' ? 60 : 84;
    let l=x, r=x;
    while(l>x-limit && clearance(l-4)) l-=4;
    while(r<x+limit && clearance(r+4)) r+=4;
    e.left=Math.min(e.x,l); e.right=Math.max(e.x,r-e.w);
    e.vx=e.kind==='boss' ? -45 : -31;
  }

  function updateTerrain(s) {
    for (let i=s.bumps.length-1; i>=0; i--) {
      const b=s.bumps[i];
      b.bump=Math.max(0,b.bump-TICK);
      if(!b.bump) s.bumps.splice(i,1);
    }
    for (const b of s.moving) {
      const oldX=b.x, oldY=b.y;
      if (b.motion==='x') b.x=b.startX+Math.sin(s.time*1.65)*46;
      if (b.motion==='y') b.y=b.startY+Math.sin(s.time*1.35)*54;
      if (b.motion==='elevator') {
        b.y+=TICK*54*(b.direction||1);
        if(b.y>288) b.y-=324;
        else if(b.y< -36) b.y+=324;
      }
      const p=s.player;
      if (p.grounded && p.floor===b && Math.abs(b.y-oldY)<3) {
        const x=p.x,y=p.y;
        p.x+=b.x-oldX; p.y+=b.y-oldY;
        for(const other of nearby(s,p.x)) if(other!==b && solid(other) && touches(p,other)) {
          p.x=x; p.y=y; break;
        }
      }
    }
  }

  function addCoin(s,x,y) {
    s.coins++; s.score+=10; emit(s,'coin',{x,y,coins:s.coins});
  }

  function reward(s,power) {
    const p=s.player;
    if(!power) {
      // Draw without replacement across stages. Halfway through a short
      // cabinet session, children should already have seen a special companion.
      if(!s.powerBag?.some(item=>item!=='life' || s.lives<3))
        s.powerBag=['mushroom','star','wing','magnet','flower','yoshi','life'];
      let options=s.powerBag.filter(item=>item!==s.lastPower && (item!=='life' || s.lives<3));
      if(s.powerBag.length===6 && options.includes('flower') && options.includes('yoshi'))
        options=['flower','yoshi'];
      power=options[rand(s,0,options.length-1)];
      s.powerBag.splice(s.powerBag.indexOf(power),1);
      s.lastPower=power;
    }
    if(power==='life') s.lives=Math.min(9,s.lives+1);
    else if(power==='mushroom') p.shield=true;
    else if(power==='star') p.star=8;
    else if(power==='magnet') p.magnet=12;
    else if(power==='yoshi') p.yoshi=16;
    else if(power==='flower') p.flower=12;
    else if(power==='wing') {p.wing=12;s.airJump=true;}
    return power;
  }

  function bump(s,b) {
    if (b.bump || (b.kind!=='box' && b.kind!=='brick')) return;
    b.hidden=false; b.bump=.15; s.bumps.push(b);
    const at={x:b.x+b.w/2,y:b.y};
    if(b.content>0 && b.content<=10) {
      addCoin(s,at.x,at.y);
      if(--b.content>0) return;
    } else if(b.content>=1000) {
      const power=reward(s,b.content===1186 ? 'life' : b.content===1182 ? 'mushroom' : 'star');
      s.score+=100; emit(s,power==='life' ? 'life' : 'power',{...at,power});
    } else if(b.kind==='brick') {
      if(s.player.shield || s.player.star) {b.broken=b.dead=true; s.score+=50; emit(s,'break',at);}
      else emit(s,'bump',at);
      return;
    }
    b.content=0; b.used=true; b.kind='stone'; b.tile=192;
  }

  function hurt(s,fall) {
    const p=s.player;
    if(!fall && p.invuln>0) return;
    if(p.shield) { p.shield=false; emit(s,'shield'); }
    else { s.lives--; emit(s,'hit'); }
    if(!s.lives) {
      s.phase='over'; s.challenge=null; emit(s,'over'); return;
    }
    if(fall) place(s,s.spawn);
    p.invuln=2;
  }

  // Both companions work with the same three buttons as the base game.
  // Shots use centered coordinates. They bounce on top and stop against a wall.
  function shots(s) {
    const p=s.player;
    s.shotDelay=Math.max(0,s.shotDelay-TICK);
    if(p.flower && !s.shotDelay) {
      for(const e of s.enemies) {
        if(e.dead || e.hidden || e.kind==='fire' || e.kind==='boss') continue;
        const dx=(e.x-p.x)*p.facing;
        if(dx>15 && dx<215 && Math.abs(e.y-p.y)<66) {
          s.shots.push({x:p.x+p.w/2,y:p.y+12,vx:p.facing*275,vy:-90,life:1.25});
          emit(s,'shoot');
          s.shotDelay=.9; break;
        }
      }
    }
    for(let i=s.shots.length-1;i>=0;i--) {
      const f=s.shots[i], y=f.y;
      f.life-=TICK; f.x+=f.vx*TICK; f.vy+=TICK*660; f.y+=f.vy*TICK;
      for(const b of nearby(s,f.x)) {
        if(b.hidden || b.dead || f.x<b.x || f.x>b.x+b.w) continue;
        if(y+4<=b.y && f.y+4>b.y) {f.y=b.y-4;f.vy=-156;}
        else if(solid(b) && f.y>=b.y && f.y<b.y+b.h) f.life=0;
      }
      if(f.life>0) for(const e of s.enemies) {
        if(e.dead || e.hidden || e.kind==='fire' || e.kind==='boss') continue;
        if(f.x>=e.x-4 && f.x<=e.x+e.w+4 && f.y>=e.y-4 && f.y<=e.y+e.h+4) {
          f.life=0; e.dead=true; s.score+=100;
          emit(s,'stomp',{x:e.x+e.w/2,y:e.y,shot:true}); break;
        }
      }
      if(f.life<=0 || f.y>270) s.shots.splice(i,1);
    }
  }

  function enemies(s,oldFoot) {
    const p=s.player;
    for (const e of s.enemies) {
      if(e.dead || Math.abs(p.x-e.startX)>640) continue;
      if(e.kind==='fire') {
        const angle=s.time*1.75*(e.direction || 1);
        const dx=e.startX+6-e.pivotX, dy=e.startY+6-e.pivotY;
        e.x=e.pivotX-6+dx*Math.cos(angle)-dy*Math.sin(angle);
        e.y=e.pivotY-6+dx*Math.sin(angle)+dy*Math.cos(angle);
      } else if(e.kind==='plant') {
        const opening=clamp(.45+Math.sin(s.time*1.7+e.startX)*1.4,0,1);
        e.hidden=!opening || Math.abs(p.x-e.x)<30 && e.hidden;
        e.y=e.startY+(1-opening)*e.h;
        if(e.hidden) continue;
      } else if(e.kind==='flyer') {
        e.y=e.startY+Math.sin(s.time*2.2)*24;
        e.x=e.startX+Math.cos(s.time*1.3)*22;
        e.vx=-29*Math.sin(s.time*1.3);
      } else {
        e.x+=e.vx*TICK;
        if(e.x<e.left || e.x>e.right) {
          e.x=clamp(e.x,e.left,e.right); e.vx*=-1;
        }
        if(e.kind==='boss') e.y=e.startY-56*Math.max(0,Math.sin(s.time*2.7));
      }
      if(p.yoshi && e.kind!=='fire' && e.kind!=='boss') {
        const x=e.x+e.w/2,y=e.y+e.h/2,dx=(x-p.x-p.w/2)*p.facing;
        if(dx>=0 && dx<=45 && Math.abs(y-p.y-p.h/2)<22) {
          e.dead=true; s.score+=100; emit(s,'eat',{x,y}); continue;
        }
      }
      if(!touches(p,e,e.kind==='fire' ? 3 : 2)) continue;
      if(p.star>0) {
        if(e.kind!=='fire' && e.kind!=='boss') {
          e.dead=true; s.score+=100; emit(s,'stomp',{x:e.x+e.w/2,y:e.y});
        }
        continue;
      }
      if((e.kind==='walker' || e.kind==='flyer') && p.vy>=0 && oldFoot<=e.y+7) {
        p.vy=-310; p.grounded=false; s.coyote=0;
        e.dead=true; s.score+=100; emit(s,'stomp',{x:e.x+e.w/2,y:e.y});
      } else if(!p.invuln) {
        hurt(s,false);
        if(!s.lives) return;
      }
    }
  }

  // Reproduce the teacher's addition game: three unique shuffled choices,
  // with the other two at most four away from the sum.
  function question(s,blocks) {
    const a=rand(s,1,12), b=rand(s,1,12), correct=a+b, candidates=[];
    for(let n=Math.max(1,correct-4); n<=correct+4; n++) if(n!==correct) candidates.push(n);
    const answers=[correct];
    while(answers.length<3) answers.push(candidates.splice(rand(s,0,candidates.length-1),1)[0]);
    for(let i=2;i>0;i--) {
      const j=rand(s,0,i);
      [answers[i],answers[j]]=[answers[j],answers[i]];
    }
    s.challenge={a,b,correct,answers,time:15,blocks,floorY:s.player.y,retry:0,jumping:false};
    emit(s,'question');
  }

  function placeBlocks(s) {
    const p=s.player, bounds=s.segment;
    if(!p.grounded || !p.floor || p.floor.motion) return;
    const center=p.x+p.w/2, feet=p.y+p.h;
    const left=Math.ceil(Math.max(s.camX,bounds.left)+8);
    const right=Math.floor(Math.min(s.camX+s.viewWidth,bounds.right)-8);
    // Find the continuous strip of walkable ground, not just the three
    // centers. A one-tile gap between adjacent answers is still a pit.
    const floor=b=>!b.hidden && !b.dead && !b.motion && b.kind!=='lava' && b.y===feet;
    let start=p.floor.x, end=start+p.floor.w;
    while(start>left) {
      const b=nearby(s,start).find(t=>floor(t) && t.x<start && t.x+t.w>=start);
      if(!b) break;
      start=b.x;
    }
    while(end<right) {
      const b=nearby(s,end).find(t=>floor(t) && t.x<=end && t.x+t.w>end);
      if(!b) break;
      end=b.x+b.w;
    }
    // Stay on the player's side of obstacles. Lower the row under low
    // ceilings and switch to smaller blocks on short platforms.
    for(const rise of [44,31,20]) {
      const h=rise===20 ? 26 : 30, y=p.y-rise-h;
      if(y<s.camY+5) continue;
      let lo=Math.max(left,start), hi=Math.min(right,end);
      for(const b of s.platforms) {
        if(b.dead || b.y>=feet || b.x>=hi || b.x+b.w<=lo ||
           b.y+(b.kind==='ledge' ? 8 : b.h)<=y-2) continue;
        if(b.x+b.w<=center) lo=Math.max(lo,b.x+b.w+2);
        else if(b.x>=center) hi=Math.min(hi,b.x-2);
        else { hi=lo; break; }
      }
      const [w,step]=hi-lo>=174 ? [46,64] : hi-lo>=138 ? [38,50] : [34,43];
      const width=step*2+w;
      if(hi-lo<width) continue;
      const ahead=p.vx ? step*p.facing : 0;
      const x=clamp(Math.round(center+ahead-width/2),lo,hi-width);
      return [0,1,2].map(i=>({x:x+step*i,y,w,h}));
    }
  }

  function penalty(s) {
    const p=s.player;
    // A patrol is a consequence, never an unavoidable collision. Keep at most
    // two extra patrols in play, even in a very long practice session.
    for(const distance of [144,-144,192,-192,240,-240]) {
      const x=p.x+p.w/2+distance*p.facing;
      if(x<s.segment.left+24 || x>s.segment.right-24 || Math.abs(x-s.spawn.x)<70) continue;
      for(const b of nearby(s,x)) {
        if(b.hidden || b.dead || b.motion || b.kind==='lava' || b.x>x || b.x+b.w<=x ||
          Math.abs(b.y-p.y-p.h)>60 || b.y>230) continue;
        const space={x:x-12,y:b.y-24,w:24,h:24};
        if(nearby(s,x).some(t=>solid(t)&&touches(space,t)) ||
          s.enemies.some(e=>!e.dead&&Math.abs(e.x-x)<36&&Math.abs(e.y-space.y)<30)) continue;
        const e={x:space.x,y:space.y,id:89,kind:'walker',extra:true};
        setEnemy(s,e);
        const extras=s.enemies.filter(enemy=>enemy.extra);
        if(extras.length>=2) s.enemies.splice(s.enemies.indexOf(extras[0]),1);
        s.enemies.push(e); return;
      }
    }
  }

  function resolve(s,index,byJump=false) {
    const q=s.challenge, ok=q.answers[index]===q.correct;
    s.challenge=null; s.nextChallenge=rand(s,6,12);
    let power=null;
    if(ok) {
      s.correct++; s.score+=500;
      power=reward(s);
    } else penalty(s);
    emit(s,ok ? 'correct' : index<0 ? 'timeout' : 'wrong',
      {a:q.a,b:q.b,answer:q.correct,power,index,byJump,hitBlock:q.blocks[index]||null});
    return ok;
  }

  function answer(s,index) {
    if(!s.challenge || s.phase!=='playing' || !Number.isInteger(index) || index<0 || index>2) return false;
    return resolve(s,index);
  }

  function lesson(s,oldX,oldY) {
    if(!s.challenge) {
      s.nextChallenge-=TICK;
      if(s.nextChallenge>1e-8) return;
      // Start the timer and announce the sum only when all three answers
      // are reachable. Wait out moving platforms and the castle stairway.
      const row=placeBlocks(s);
      if(!row) { s.nextChallenge=.08; return; }
      question(s,row);
    } else {
      const q=s.challenge, p=s.player;
      // A deliberate jump can choose a block. Falling, brushing a corner,
      // bouncing off an enemy or riding a lift cannot submit an answer.
      if(p.y>=oldY) q.jumping=false;
      if(q.blocks.length && q.jumping) {
        const bottom=q.blocks[0].y+q.blocks[0].h+q.headOffset;
        if(oldY>=bottom && p.y<=bottom) {
          const center=oldX+p.w/2+(p.x-oldX)*(oldY-bottom)/(oldY-p.y);
          const j=q.blocks.findIndex(b=>Math.abs(center-b.x-b.w/2)<=b.w/2);
          if(j>=0) { resolve(s,j,true); return; }
        }
      }
      q.time-=TICK;
      if(q.time<=1e-8) {resolve(s,-1);return;}
      if(q.blocks.length) {
        const first=q.blocks[0].x, last=q.blocks[2].x+q.blocks[2].w, center=p.x+p.w/2;
        if(first<s.camX+2 || last>s.camX+s.viewWidth-2 ||
          q.blocks[0].y<s.camY || q.blocks[0].y>s.camY+235 ||
          center<first-24 || center>last+24 || (p.grounded && p.y!==q.floorY)) {
          q.blocks=[]; q.jumping=false;
        }
      }
      // The touch buttons stay live even if the player leaves the strip.
      // Bring the same choices back in the same order as soon as possible.
      if(!q.blocks.length && (q.retry-=TICK)<=0) {
        const row=placeBlocks(s);
        if(row) {q.blocks=row; q.floorY=p.y; q.retry=0;}
        else q.retry=.08;
      }
    }
  }

  function warp(s,input) {
    const p=s.player, feet=p.y+p.h, center=p.x+p.w/2;
    for(const w of s.warps) {
      if(Math.abs(feet-w.y-w.h)>6 || Math.abs(center-w.x-w.w/2)>20) continue;
      if(w.dir==='right') {
        if(input.axis<=0 || p.x+p.w<w.x+w.w-3) continue;
      } else {
        if(!p.grounded || Math.abs(p.vx)>5) continue;
        s.warpTime+=TICK;
        if(!input.down && s.warpTime<.6) return false;
      }
      place(s,{x:w.toX,y:w.toY});
      s.player.invuln=1.5;
      s.spawn={x:w.toX,y:w.toY};
      emit(s,'warp');return true;
    }
    s.warpTime=0;return false;
  }

  function progress(s) {
    const p=s.player,center=p.x+p.w/2;
    for (const c of s.checkpoints) {
      if(!c.active && center>=c.x && c.x>=s.segment.left && c.x>s.spawn.x && p.y+p.h<250) {
        c.active=true; s.spawn=c; emit(s,'checkpoint',{x:c.x,y:c.y});
      }
    }
    if(s.bridgeEnd && center>=s.bridgeEnd && !s.bridgeDown) {
      s.bridgeDown=true;
      for(const b of s.platforms) if(b.tile===401) b.dead=b.broken=true;
      for(const e of s.enemies) if(e.kind==='boss') e.dead=true;
      emit(s,'bridge');
    }
    if(center>=s.goal.x && s.goal.x>=s.segment.left && p.y+p.h<=s.goal.y+25) {
      s.score+=1000; s.challenge=null;
      s.phase=s.level===worlds.length ? 'won' : 'clear';
      emit(s,s.phase);
    }
  }

  function update(s,input) {
    const p=s.player;
    s.time+=TICK;
    p.invuln=Math.max(0,p.invuln-TICK);
    updateTerrain(s);

    p.star=Math.max(0,p.star-TICK);
    p.magnet=Math.max(0,p.magnet-TICK);
    p.wing=Math.max(0,p.wing-TICK);
    p.flower=Math.max(0,p.flower-TICK);
    p.yoshi=Math.max(0,p.yoshi-TICK);
    const terrain=nearby(s,p.x);
    // Growth is visible but still allows the original one-tile passage in 1-2.
    p.crouch=!!(p.shield||p.yoshi||p.flower) && terrain.some(b=>solid(b) && horizontal(p,b) &&
      b.y<p.y && b.y+b.h>p.y-13);
    const oldX=p.x,oldY=p.y,foot=p.y+p.h, axis=clamp(input.axis || 0,-1,1);
    if(p.grounded) {s.coyote=.135;s.airJump=true;}
    else s.coyote=Math.max(0,s.coyote-TICK);
    if(s.buffered>0 && (s.coyote>0 || (p.wing>0 && s.airJump))) {
      const extra=s.coyote<=0;
      if(extra) s.airJump=false;
      if(s.challenge?.blocks.length) {
        s.challenge.jumping=true;
        // Match the visible head of taller forms without changing their
        // terrain collision box or the height of the jump itself.
        s.challenge.headOffset=!p.crouch && (p.shield||p.flower||p.yoshi) ? 12 : 0;
      }
      p.vy=-JUMP; p.grounded=false; p.floor=null;
      s.coyote=s.buffered=0; emit(s,'jump',{extra});
    }
    s.buffered=Math.max(0,s.buffered-TICK);
    if (!input.jump && p.vy< -345) p.vy=-345;
    if(axis) p.facing=Math.sign(axis);
    const accel=p.grounded ? (axis ? 1200 : 1950) : 920;
    p.vx=moveTowards(p.vx,SPEED*axis,accel*TICK);
    p.x=clamp(oldX+p.vx*TICK,s.segment.left,s.segment.right-p.w);
    for(const b of terrain) {
      if(!solid(b) || foot<=b.y+.05 || p.y>=b.y+b.h-.05) continue;
      if(oldX+p.w<=b.x && p.x+p.w>b.x) {p.x=b.x-p.w;p.vx=0;}
      if(oldX>=b.x+b.w && p.x<b.x+b.w) {p.x=b.x+b.w;p.vx=0;}
    }

    p.vy=Math.min(input.jump && p.yoshi>0 ? 145 : 550,p.vy+GRAVITY*TICK);
    p.y+=p.vy*TICK;
    p.grounded=false; p.floor=null;
    let head=null;
    for(const b of terrain) {
      if(b.dead || !horizontal(p,b)) continue;
      if(b.kind==='lava') {
        if(touches(p,b,2)) {hurt(s,true);return;}
        continue;
      }
      if(!b.hidden && p.vy>=0 && foot<=b.y+(b.motion ? 1 : .05) && p.y+p.h>=b.y) {
        p.y=b.y-p.h; p.vy=0; p.grounded=true; p.floor=b;
      } else if(p.vy<0 && b.kind!=='ledge' && oldY>=b.y+b.h && p.y<=b.y+b.h) {
        if(!head || Math.abs(p.x+p.w/2-b.x-b.w/2)<Math.abs(p.x+p.w/2-head.x-head.w/2)) head=b;
      }
    }
    if(head) {p.y=head.y+head.h;p.vy=0;bump(s,head);}
    if(p.y>270) {hurt(s,true);return;}
    if(warp(s,input)) return;
    for(const t of s.tokens) {
      if(t.taken) continue;
      const dx=Math.abs(t.x-p.x-p.w/2), dy=Math.abs(t.y-p.y-p.h/2);
      if((dx<p.w/2+7 && dy<p.h/2+7) || (p.magnet>0 && dx*dx+dy*dy<104*104)) {
        t.taken=true; addCoin(s,t.x,t.y);
      }
    }
    shots(s);
    enemies(s,foot);
    if(!s.lives) return;
    camera(s,false);
    progress(s);
    if(s.phase==='playing') lesson(s,oldX,oldY);
  }

  function step(s,dt,input={}) {
    if(s.phase!=='playing') return;
    if(input.jumpPressed || (input.jump && !s.held)) s.buffered=.15;
    s.held=!!input.jump;
    s.carry+=clamp(Number(dt)||0,0,.12);
    while(s.carry+1e-10>=TICK && s.phase==='playing') {
      s.carry-=TICK;
      update(s,input);
    }
  }

  return {names,create,step,answer,next};
});
