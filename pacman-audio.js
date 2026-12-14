// Sonidos del paquete Pac-Man FX del maestro. Los tiempos están en segundos.
// Dos partes de munch.wav se alternan al comer. Las sirenas usan ciclos enteros.
(function(root){
  'use strict';
  const clips={
    'credit':[0.07, 0.217375],
    'waka1':[0.347375, 0.115],
    'waka2':[0.522375, 0.095],
    'eat_ghost':[0.677375, 0.456469],
    'eat_fruit':[1.193844, 0.259937],
    'extend':[1.513781, 1.912281],
    'pacman_death':[3.486063, 1.534344],
    'sweep':[5.080406, 0.645469],
    'game_start':[5.785875, 4.151],
    'intermission':[9.996875, 5.045875],
    'level-complete':[15.10275, 2.170969],
    'game-over':[17.333719, 2.253687],
    'siren_1':[19.697406, 1.087906],
    'siren_2':[20.945312, 0.989812],
    'siren_3':[22.095125, 0.890375],
    'siren_4':[23.1455, 1.055687],
    'retreating':[24.361187, 1.056281],
    'ghost-turn-to-blue':[25.577469, 0.923469]
  };
  const file='assets/audio/pacman/arcade.mp3';
  let bank=null,shift=0,pending=null,retryAt=0;
  function warm(player){
    const ctx=player?.context;
    if(bank||pending||!player?.enabled||!ctx?.decodeAudioData||Date.now()<retryAt)return;
    pending=Promise.resolve().then(()=>fetch(root.SchoolAssets.url(file)))
      .then(r=>{if(!r.ok)throw Error('Audio');return r.arrayBuffer();})
      .then(data=>ctx.decodeAudioData(data)).then(decoded=>{
        if(decoded.duration<26.55||decoded.duration>26.85)throw Error('Audio incompleto');
        // Some mobile decoders keep MP3 priming samples. Align the first coin
        // before looking up precise loop offsets in the rest of the buffer.
        const pcm=decoded.getChannelData(0),rate=decoded.sampleRate;
        let i=0;while(i<.15*rate&&Math.abs(pcm[i])<.04)i++;
        shift=i<.15*rate?i/rate-.071844:0;
        if(Math.abs(shift)<.001)shift=0;
        bank=decoded;
      }).catch(()=>{retryAt=Date.now()+12000;}).finally(()=>{pending=null;});
  }

  function create(player){
    let tune=null,shown=false,alternate=false;
    const voices=new Set();
    const enabled=()=>player.enabled&&!player.paused&&!player.destroyed&&player.context?.state==='running';
    function fade(voice){
      if(!voice||!voices.delete(voice))return;
      const {node,gain}=voice,t=node.context.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(0,t,.006);
      try{node.stop(t+.036);}catch{}
    }
    function silence(){
      voices.forEach(fade);tune=null;
    }
    function play(key,volume,{delay=0,loop=false,offset=0,speed=1}={}){
      if(!bank||!enabled())return null;
      const [start,length]=clips[key],from=start+shift;
      if(offset>=length)return null;
      const ctx=player.context,node=ctx.createBufferSource(),gain=ctx.createGain();
      node.buffer=bank;node.playbackRate.value=speed;
      node.connect(gain);gain.connect(player.master);
      const at=ctx.currentTime+delay;
      gain.gain.setValueAtTime(0,at);
      gain.gain.linearRampToValueAtTime(volume,at+.005);
      const voice={key,node,gain,speed};
      node.onended=()=>{
        voices.delete(voice);node.disconnect();gain.disconnect();
        if(tune===voice)tune=null;
      };
      if(loop){
        node.loop=true;node.loopStart=from;node.loopEnd=from+length;
        node.start(at,from+offset);
      }else node.start(at,from+offset,length-offset);
      voices.add(voice);
      return voice;
    }
    function theme(key,volume,speed=1){
      if(tune?.key===key&&tune.speed===speed)return;
      fade(tune);tune=play(key,volume,{loop:true,speed});
    }
    function cue(type){
      if(type==='start'){silence();alternate=false;}
      if(!bank||!enabled())return false;
      switch(type){
        case 'dot':
          alternate=!alternate;play(alternate?'waka1':'waka2',.54);break;
        case 'power':play('credit',.58);break;
        case 'power-end':play('sweep',.45);break;
        case 'fruit':play('eat_fruit',.92);break;
        case 'extra-life':play('extend',.62);break;
        case 'wrong':play('eat_ghost',.76);break;
        case 'correct':
          silence();play('eat_ghost',.76);play('level-complete',.82,{delay:.18});break;
        case 'level':play('sweep',.55);break;
        case 'death':silence();play('pacman_death',.86);break;
        case 'gameover':play('game-over',.8,{delay:.44});break;
      }
      return true;
    }
    function sync(s,startAt){
      if(s.phase==='paused'||!enabled()){
        if(!player.enabled&&s.phase==='intro')shown=false;
        silence();return;
      }
      if(!bank){warm(player);return;}
      if(s.phase==='intro'){
        if(!shown){
          shown=true;play('credit',.75);
          tune=play('intermission',.64,{delay:.28});
        }
        return;
      }
      // The opening fanfare overlaps the first steps without delaying play.
      // The game clock stops on pause, so resume the phrase at the same beat.
      const elapsed=s.time-startAt;
      if(s.level===1&&s.lives>=3&&s.phase!=='levelclear'&&s.phase!=='gameover'&&
          s.phase!=='dying'&&!s.power&&elapsed>=0&&elapsed<clips.game_start[1]){
        if(tune?.key!=='game_start'){
          fade(tune);tune=play('game_start',.68,{offset:elapsed});
        }
        return;
      }
      if(s.phase!=='playing'){fade(tune);tune=null;return;}
      if(s.ghosts.some(g=>g.mode==='returning'))theme('retreating',.24);
      else if(s.power>0)theme('ghost-turn-to-blue',.3,s.power<4?1.16:1);
      else{
        // Speed up as the maze empties, even on short educational levels.
        const intensity=Math.min(4,1+Math.floor(s.foodEaten/30)+Math.floor((s.level-1)/2));
        theme('siren_'+intensity,.21);
      }
    }
    return {sync,cue,silence};
  }
  root.PacmanAudio={warm,create};
})(window);
