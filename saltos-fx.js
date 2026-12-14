// Short, original arcade cues. Reuse the game's unlocked context, never resume it here.
(function (root) {
  'use strict';
  const active = new Set(), recent = new Map();
  let context = null, noise = null;
  const gaps = {coin:.06, pick:.07, jump:.09, bump:.08, stomp:.06, break:.06, eat:.07,
    question:.45, hit:.18, shield:.18, start:.3, correct:.3, wrong:.3, timeout:.3};
  const priority = new Set(['correct','wrong','timeout','clear','won','over','life','power']);
  const prizes = {
    flower:[74,81,85], star:[81,88,90], wing:[76,78,85], magnet:[81,78,83],
    yoshi:[78,85,81], mushroom:[69,76,78], life:[74,78,81,86]
  };
  const hz = midi => 440 * Math.pow(2,(midi-69)/12);

  function silence(group) {
    active.delete(group);
    const t=group.bus.context.currentTime;
    // Also cancel notes whose scheduled start is still in the future.
    group.bus.gain.setTargetAtTime(0,t,.0015);
    for (const source of group.sources) source.stop(t+.008);
  }

  function stop() {
    for (const group of active) silence(group);
    recent.clear();
  }

  function play(ctx,e) {
    if (!e || ctx?.state!=='running' || !ctx.createOscillator || !ctx.createGain) return false;
    if (ctx!==context) { stop(); context=ctx; noise=null; }
    const key=e.type, now=ctx.currentTime, important=priority.has(key);
    if (now-(recent.get(key) ?? -1)<(gaps[key] ?? .12)) return false;
    // A cluster of coins should never crowd out the result of the sum.
    if (active.size>=6) {
      if (!important) return false;
      silence([...active].find(g=>!g.important) || active.values().next().value);
    }
    const bus=ctx.createGain(), sources=new Set(), group={bus,sources,important};
    const at=now+.003;
    function envelope(source,offset,length,peak) {
      const t=at+offset, env=ctx.createGain(), param=env.gain;
      param.setValueAtTime(0,t);
      param.linearRampToValueAtTime(peak,t+.004);
      param.exponentialRampToValueAtTime(peak*.35,t+length*.44);
      param.exponentialRampToValueAtTime(.00005,t+length);
      param.linearRampToValueAtTime(0,t+length+.003);
      source.connect(env); env.connect(bus);
      sources.add(source);
      source.onended=()=>{
        source.disconnect(); env.disconnect(); sources.delete(source);
        if (!sources.size) { bus.disconnect(); active.delete(group); }
      };
      source.start(t); source.stop(t+length+.006);
    }
    function tone(offset,length,from,to,peak,wave='triangle') {
      const osc=ctx.createOscillator();
      osc.type=wave;
      osc.frequency.setValueAtTime(from,at+offset);
      if (from!==to) osc.frequency.exponentialRampToValueAtTime(to,at+offset+length*.77);
      envelope(osc,offset,length,peak);
    }
    function crack(offset,peak) {
      // A tiny, reusable, softened noise burst for brick and impact transients.
      if (!noise) {
        noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.09),ctx.sampleRate);
        const data=noise.getChannelData(0);
        let value=0;
        for (let i=0;i<data.length;i++) data[i]=value=.63*value+.37*(Math.random()*2-1);
      }
      const source=ctx.createBufferSource();
      source.buffer=noise;
      envelope(source,offset,.08,peak);
    }
    function chime(notes,step,length,volume,delay=0) {
      notes.forEach((note,i)=>{
        const start=delay+i*step, f=hz(note);
        tone(start,length,f,f,volume);
        tone(start,length*.47,f*2,f*2,volume*.21,'sine');
      });
    }
    switch (key) {
      case 'start':
        chime([62,69,66,76],.065,.21,.066);break;
      case 'pick': {
        const f=hz([69,73,76][e.index] || 73);
        tone(0,.078,f*.9,f,.042);break;
      }
      case 'jump':
        if (e.extra) {
          tone(0,.17,520,1175,.059);
          tone(.046,.15,786,1580,.021,'sine');
        } else {
          tone(0,.16,198,745,.078);
          tone(.022,.10,261,920,.012,'square');
        }
        break;
      case 'coin':
        tone(0,.083,1047,1319,.044);
        tone(.034,.19,1568,1568,.042,'sine');
        if (e.coins>0 && e.coins%25===0) chime([88,93],.073,.19,.048,.12);
        break;
      case 'bump':
        tone(0,.106,344,115,.079);tone(0,.043,709,422,.013,'square');break;
      case 'break':
        crack(0,.069);tone(0,.17,199,73,.086);
        tone(.04,.071,530,192,.021,'square');tone(.097,.092,367,129,.026,'square');break;
      case 'stomp':
        tone(0,.115,288,83,.094);tone(.017,.093,435,128,.022,'square');break;
      case 'eat':
        tone(0,.066,442,834,.053);tone(.054,.134,747,210,.071);break;
      case 'question':
        chime([74,81],.087,.155,.041);break;
      case 'correct':case 'power':case 'life': {
        const notes=key==='life' ? prizes.life : prizes[e.power] || [74,81,86];
        if (key==='correct') {
          tone(0,.084,331,559,.063);
          tone(.037,.24,294,294,.051,'sine');
        }
        chime(notes,.069,.238,.073,key==='correct' ? .063 : 0);
        break;
      }
      case 'wrong':
        tone(0,.127,420,347,.062);tone(.11,.205,331,288,.06);break;
      case 'timeout':
        chime([69,64,62],.115,.201,.05);break;
      case 'shield':
        crack(0,.046);tone(0,.173,741,286,.051);tone(.054,.199,618,220,.037);break;
      case 'hit':
        crack(0,.064);tone(0,.175,244,89,.077);
        tone(.092,.18,335,128,.024,'square');break;
      case 'warp':
        for(let i=0;i<3;i++) tone(i*.085,.128,557-i*104,222-i*54,.068);
        break;
      case 'checkpoint':
        chime([69,78,76],.078,.224,.068);break;
      case 'bridge':
        for(let i=0;i<4;i++) {
          crack(i*.084,.048);tone(i*.084,.137,255-i*33,83,.064);
        }
        break;
      case 'clear':
        chime([66,69,76,73,81],.088,.285,.074);break;
      case 'won':
        chime([62,69,78,76,81,86],.105,.345,.076);
        chime([50,54,57],.21,.36,.05);break;
      case 'over':
        chime([66,62,59,57],.144,.32,.069);break;
      default: return false;
    }
    bus.connect(ctx.destination);
    active.add(group); recent.set(key,now);
    return true;
  }
  root.SaltosFX={play,stop};
})(window);
