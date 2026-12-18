'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const R=require('../theater-engine.js'),G=require('../engine.js');
const root=path.join(__dirname,'..'),music={};
vm.runInNewContext(fs.readFileSync(path.join(root,'theater-song.js'),'utf8'),music);
const songs=music.TheaterSongs;

test('Las dos partituras apuntan a los MP3 exactos y contienen una sola línea melódica cada una',()=>{
  assert.equal(music.TheaterSong,songs.ensayo);
  for(const [name,count,duration] of [['feliz',649,169.6],['ensayo',609,156]]){
    const song=songs[name];
    assert.equal(song.duration,duration);
    const data=fs.readFileSync(path.join(root,song.audioPath));
    assert.equal(crypto.createHash('sha256').update(data).digest('hex'),song.sourceSha256);
    assert.equal(song.lead.length,count);
    assert.equal(song.sections[0][0],0);
    let end=0;
    for(const [ms,pitch,hold,easy,hard] of song.lead){
      assert(ms>=end&&hold>0&&pitch>0&&pitch<128);
      assert(!easy||hard);
      const at=R.musicAt(song,ms/1000);
      assert.equal(at.pitch,pitch);assert(at.sounding);assert.equal(at.age,0);
      end=ms+hold;
    }
    assert(end<=duration*1000);
    assert(!R.musicAt(song,duration).sounding);
    assert(!R.musicAt(song,-.2).sounding);
  }
});

test('Feliz Navidad conserva las cinco entradas del motivo en los seis regresos y las dos anclas en Tranquilo',()=>{
  for(const t of [12140,25114,64030,77004,115923,128894]){
    const hook=Array.from(songs.feliz.lead.filter(line=>line[0]>=t&&line[0]<t+1100));
    assert.deepEqual(hook.map(n=>n[1]),[57,62,61,62,59]);
    assert.deepEqual(hook.map(n=>n[4]),[1,3,2,3,1]);
    assert.deepEqual(hook.map(n=>!!n[3]),[true,false,false,false,true]);
  }
});

test('El ensayo sigue las síncopas de la melodía y descansa aunque siga el acompañamiento',()=>{
  const song=songs.ensayo,chart=R.makeChart(song,'hard');
  assert.deepEqual(chart.slice(0,4).map(n=>[n.time,n.pitch]),[[2.730,60],[3.174,59],[3.629,55],[3.929,50]]);
  assert.deepEqual([chart.at(-1).time,chart.at(-1).pitch],[153.504,55]);
  assert(!R.musicAt(song,155.6).sounding);
  assert.notEqual(R.musicAt(song,3).index,R.musicAt(song,4).index);
});

test('El ensayo conserva los 29 ataques revisados y sus botones en ambos niveles',()=>{
  // Índice de la melodía, ataque en ms, botón de Tranquilo y botón de Reto.
  const ataques=[
    [15,2730,4,4],[26,5679,0,1],[55,10093,3,3],[60,12345,0,4],[65,13553,2,3],
    [81,17192,3,4],[103,22631,4,4],[123,28247,0,3],[127,29309,2,2],[132,30667,0,2],
    [141,33115,4,4],[150,35543,0,4],[169,40384,4,2],[171,41307,2,3],[185,45259,0,4],
    [256,61037,3,3],[261,63318,0,4],[266,64512,1,1],[269,65309,3,2],[331,78111,3,3],
    [332,79618,0,1],[417,101167,0,3],[426,103600,4,2],[435,106020,0,2],[453,110899,3,3],
    [469,115754,2,3],[475,118181,0,3],[515,130292,3,3],[531,135151,0,3],
  ];
  assert.equal(ataques.length,29);
  assert.equal(ataques.filter(a=>a[2]).length,17);
  for(const [index,ms,easy,hard] of ataques){
    const [start,,,a,b]=songs.ensayo.lead[index];
    assert.deepEqual([start,a,b],[ms,easy,hard]);
  }
});

for(const name of ['feliz','ensayo']){
  for(const mode of ['easy','hard']){
    const song=songs[name];
    test(name+' / '+mode+' · lectura completa sin desvíos, incluso con pausa y ajuste Bluetooth',()=>{
      for(const offsetMs of [-250,0,250]){
        const state=R.createState(song,{mode,offsetMs,highScore:72000});
        assert.equal(state.highScore,72000);
        assert.equal(state.notes.length,mode==='hard'?335:168);
        R.start(state);
        const previous=Array(4).fill(-Infinity);
        let last=-Infinity;
        for(const n of state.notes){
          if(name==='ensayo'&&mode==='easy'&&n.time===22.631){
            // La melodía se adelanta al acompañamiento. Quedan 42 ms entre ventanas.
            assert.equal(last,22.089);
            assert(n.time-last>2*state.settings.window);
          }else assert(n.time-last>=(mode==='hard'?.19:.59));
          assert(n.time-previous[n.lane]>=.56);
          last=previous[n.lane]=n.time;
          const t=n.time+offsetMs/1000;
          if(n.id===50){
            R.advance(state,t-.01);R.pause(state);
            assert.equal(R.hit(state,n.lane,t),null);
            assert.equal(R.advance(state,t+120),false);
            R.pause(state);
          }
          const result=R.hit(state,n.lane,t+.04,.04);
          assert.equal(result?.kind,'perfect');
          assert(Math.abs(result.delta)<1e-10);
          assert.equal(n.status,'perfect');
        }
        R.advance(state,state.duration);
        const report=R.snapshot(state);
        assert(report.completed);assert.equal(report.score,report.maxScore);
        assert.equal(report.misses+report.offBeat,0);assert.equal(report.accuracy,100);
        assert(!R.finish(state));
      }
    });
    test(name+' / '+mode+' · las flechas cruzan el centro el mismo instante que su nota a cualquier tamaño',()=>{
      const s=R.createState(song,{mode}),points=[];
      const ctx=new Proxy({translate:(x,y)=>points.push([x,y])},{get:(o,key)=>o[key]??(()=>{})});
      R.start(s);
      for(const n of s.notes){
        R.advance(s,n.time);
        for(const [width,height] of [[320,275],[360,420],[440,650]]){
          points.length=0;R.draw(s,ctx,{width,height});
          // Las primeras cuatro posiciones son las marcas fijas. La siguiente es la ficha que llega.
          assert.deepEqual(points[4],points[n.lane]);
        }
        R.hit(s,n.lane,n.time);
      }
    });
  }
}

test('Una pulsación tardía por el procesamiento se juzga antes de retirar la flecha y jamás puntúa dos veces',()=>{
  const state=R.createState(songs.feliz,{mode:'hard'});R.start(state);
  const first=state.notes[0],time=first.time+.23;
  assert.equal(R.hit(state,first.lane,time,.06).kind,'ok');
  assert.equal(state.elapsed,time);
  assert.equal(R.hit(state,first.lane,time,.06).kind,'empty');
  assert.equal(state.ok,1);assert.equal(state.misses,0);
  assert.equal(R.hit(state,-1,time),null);
  const second=state.notes[1];
  assert.equal(R.hit(state,second.lane,second.time+.32,5).kind,'empty');
  assert.equal(state.misses,1);
});

test('La rampa de Usos Múltiples es transitable sin quitarle sus lugares a Criss ni al teatro',()=>{
  const s=G.createState();s.scene='outside';s.phase='play';
  for(const [x,y,role] of [[910,859,'challenge-criss'],[G.THEATER.x,G.THEATER.y,'theater'],[G.POSADA.x,G.POSADA.y,'posada']]){
    assert(G.canStand('outside',x,y));Object.assign(s.player,{x,y});assert.equal(G.nearby(s)?.id,role);
  }
  assert.equal(G.interact(s),'posada');assert.equal(s.phase,'theater');
  assert.deepEqual(s.events.at(-1),{type:'theater-open',venue:'posada'});
});
