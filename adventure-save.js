(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolAdventureSave=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  // These keys describe the save format, never the deployment number.
  const KEY='insurgentes-adventure-v1',BACKUP=KEY+'-backup',FORMAT='los-insurgentes-aventura';
  const GAME_RECORDS=['insurgentes-pacman-record-v1','insurgentes-theater-record-v1'];
  const RECORD_KEYS=[...GAME_RECORDS,'insurgentes-sound','insurgentes-controls-v15','insurgentes-weather-settings-v15'];
  const TASK_IDS=['daniel','alexis','joaquin','dalila','criss','cesia','diana','dibujo','ingles','uniforme','puntualidad','romina','memoangel','memoemilio'];
  const copy=value=>JSON.parse(JSON.stringify(value));
  function number(value,name,max=100000000){if(!Number.isFinite(value)||value<0||value>max)throw new Error('Dato no válido: '+name);return value;}
  function validate(game,characters,value){
    if(!value||value.format!==FORMAT||value.version!==1)throw new Error('El archivo no es una partida compatible.');
    if(!characters.find(game,value.playerId))throw new Error('El personaje de la partida no existe.');
    const out={format:FORMAT,version:1,playerId:value.playerId,started:value.started===true,scene:Object.hasOwn(game.WORLD,value.scene)?value.scene:'outside',
      position:{x:number(value.position?.x,'posición X',2000),y:number(value.position?.y,'posición Y',2000),facing:['up','down','left','right'].includes(value.position?.facing)?value.position.facing:'down'},
      points:Math.floor(number(value.points,'puntos')),goals:Math.floor(number(value.goals,'goles')),completed:{},won:value.won===true,
      day:value.day==='auto'?'auto':Number.isInteger(value.day)&&value.day>=1&&value.day<=5?value.day:'auto',challenges:{},quiz:null,
      unlocks:{cleanup:value.unlocks?.cleanup===true||value.challenges?.criss?.won===true}};
    for(const key of ['fountain','classroom','field'])out.completed[key]=value.completed?.[key]===true;
    for(const key of TASK_IDS){const row=value.challenges?.[key];if(row)out.challenges[key]={won:row.won===true,best:Math.floor(number(row.best,'récord',10000)),wins:Math.floor(number(row.wins,'victorias',1000000))};}
    if(value.quiz){const q=value.quiz;if(!Object.hasOwn(game.QUESTIONS,q.station)||!Number.isInteger(q.index)||q.index<0||q.index>=game.QUESTIONS[q.station].length)throw new Error('Pregunta guardada no válida.');
      out.quiz={station:q.station,index:q.index,correct:q.correct===true,awarded:q.awarded===true,feedback:q.correct?'¡Correcto! Bien pensado.':''};}
    return out;
  }
  function capture(state){return {format:FORMAT,version:1,playerId:state.player.id,started:!!state.started,scene:state.scene,
    position:{x:state.player.x,y:state.player.y,facing:state.player.facing},points:state.points,goals:state.goals,completed:{...state.completed},won:!!state.won,
    day:state.dayMode==='auto'?'auto':state.schoolDay,challenges:copy(state.challenges||{}),quiz:state.quiz?copy(state.quiz):null,unlocks:{cleanup:state.unlocks?.cleanup===true}};}
  function restore(game,characters,state,value){
    const data=validate(game,characters,value);characters.select(game,state,data.playerId);
    state.scene=data.scene;
    if(game.canStand(data.scene,data.position.x,data.position.y)){Object.assign(state.player,data.position);}
    else {state.player.x=data.scene==='outside'?1034:640;state.player.y=data.scene==='outside'?1174:705;}
    Object.assign(state,{points:data.points,goals:data.goals,completed:data.completed,won:data.won,started:data.started,challenges:data.challenges,quiz:data.quiz,unlocks:data.unlocks});
    game.setSchoolDay(state,data.day);return state;
  }
  function createStore(game,characters,storage,profileKey=null){
    if(profileKey!==null&&(typeof profileKey!=='string'||!/^[a-f0-9]{64}$/.test(profileKey)))throw new Error('Perfil de alumno no válido.');
    const prefix=profileKey?'insurgentes-profile:'+profileKey+':':'';
    const recordKeys=profileKey?GAME_RECORDS:RECORD_KEYS;
    const cloud=profileKey&&typeof window!=='undefined'?window.SchoolCloud:null;
    const restoredRecords=new Map();
    let importing=false;
    function readRecord(key){
      return restoredRecords.has(key)?restoredRecords.get(key):storage.getItem(prefix+key);
    }
    function writeRecord(key,value){
      if(cloud && GAME_RECORDS.includes(key) && !importing){
        restoredRecords.set(key,value);
        cloud.record(profileKey,key,value);
      }
      storage.setItem(prefix+key,value);
    }

    let last='',message='',available=true;
    function loadLocal(){
      let raw=null;try{raw=readRecord(KEY);if(raw){const result=validate(game,characters,JSON.parse(raw));last=raw;return result;}}
      catch(_){message='Se recuperará la copia anterior de tu partida.';}
      if(raw){try{const backup=readRecord(BACKUP);if(backup){const result=validate(game,characters,JSON.parse(backup));return result;}}catch(_){}
        available=false;message='No se pudo leer la partida. Conservamos el archivo original; puedes importar una copia.';}
      return null;
    }
    function load(){
      const local=loadLocal();
      if(!cloud)return local;
      const records={};
      for(const k of GAME_RECORDS){try{records[k]=readRecord(k);}catch{/* Local storage disabled. */}}
      const result=cloud.hydrate(profileKey,local,records,value=>validate(game,characters,value));
      if(!result)return local;
      for(const [key,value] of Object.entries(result.records)){
        if(!GAME_RECORDS.includes(key))continue;
        restoredRecords.set(key,value);
        if(records[key]!==value){
          try{storage.setItem(prefix+key,value);}catch{/* Remain available in this tab. */}
        }
      }
      return result.progress;
    }
    function save(state,force=false){
      try{
        const validated=validate(game,characters,capture(state));
        const next=JSON.stringify(validated);
        if(cloud && !importing && (next!==last||force))cloud.stage(profileKey,validated);
        if(!available)return false;
        if(next===last&&!force)return true;
        const old=readRecord(KEY);
        // Only a valid previous save can become the recovery copy.
        if(old&&old!==next){try{validate(game,characters,JSON.parse(old));writeRecord(BACKUP,old);}catch(_){}}
        writeRecord(KEY,next);last=next;message=cloud?'Copia guardada en este dispositivo.':'Partida guardada automáticamente.';return true;
      }catch(_){message=cloud?'No se pudo guardar en este dispositivo. Verifica la nube o descarga una copia.':'No se pudo guardar. Exporta una copia desde el mapa antes de cerrar.';return false;}
    }
    function bundle(state,settings){
      const records={};for(const key of recordKeys){try{const value=readRecord(key);if(value!==null)records[key]=value;}catch(_){}}
      const copy={format:'los-insurgentes-copia-completa',version:profileKey?2:1,exportedAt:new Date().toISOString(),progress:validate(game,characters,capture(state)),records};
      if(profileKey)copy.profileKey=profileKey;
      else copy.school=JSON.parse(settings.exportSave());
      return JSON.stringify(copy,null,2);
    }
    function parseBundle(text,settingsDefaults,schoolSettings){
      if(typeof text!=='string'||text.length>262144)throw new Error('La copia debe ser un JSON de menos de 256 KB.');
      let data;try{data=JSON.parse(text);}catch(_){throw new Error('No se pudo leer el archivo JSON.');}
      if(data?.format!=='los-insurgentes-copia-completa')throw new Error('Selecciona una copia de la partida de Los Insurgentes.');
      if(profileKey&&(data.version!==2||data.profileKey!==profileKey))throw new Error('Esta copia no pertenece a tu perfil de alumno.');
      if(!profileKey&&data.version!==1)throw new Error('Abre esta copia desde la cuenta del alumno que la guardó.');
      const progress=validate(game,characters,data.progress),school=profileKey?null:schoolSettings.validate(data.school,settingsDefaults),records={};
      for(const key of recordKeys)if(data.records?.[key]!==undefined){
        const raw=data.records[key];if(typeof raw!=='string'||raw.length>4096)throw new Error('Récord no válido.');
        if(key!=='insurgentes-sound'){const record=JSON.parse(raw);if(!record||Array.isArray(record)||typeof record!=='object')throw new Error('Récord no válido.');}
        else if(!['yes','no'].includes(raw))throw new Error('Ajuste de sonido no válido.');
        records[key]=raw;
      }
      return {progress,school,records};
    }
    function restoreRecords(records){
      for(const key of recordKeys){
        if(records[key]!==undefined)writeRecord(key,records[key]);
        else if(profileKey)storage.removeItem(prefix+key);
      }
    }
    function importProgress(state,records){
      const keys=[...recordKeys,BACKUP,KEY];
      const before=new Map(keys.map(key=>[key,readRecord(key)]));
      const oldLast=last,oldAvailable=available;
      const oldRecords=new Map(restoredRecords);
      importing=true;
      restoredRecords.clear();
      try{
        restoreRecords(records);
        available=true;
        if(!save(state,true))throw new Error(message);
      }catch(error){
        last=oldLast;
        available=oldAvailable;
        // A full storage quota can reject one write after earlier records changed.
        for(const [key,value] of before){
          if(readRecord(key)===value)continue;
          if(value===null)storage.removeItem(prefix+key);
          else writeRecord(key,value);
        }
        for(const [k,v] of oldRecords)restoredRecords.set(k,v);
        throw error;
      }finally{importing=false;}
      if(cloud){
        for(const k of GAME_RECORDS)cloud.record(profileKey,k,records[k]||null);
        cloud.stage(profileKey,JSON.parse(last));
      }
    }
    return {load,save,bundle,parseBundle,readRecord,writeRecord,restoreRecords,importProgress,status:()=>message,allowSaving(){available=true;}};
  }
  return {KEY,BACKUP,FORMAT,RECORD_KEYS,TASK_IDS,validate,capture,restore,createStore};
});
