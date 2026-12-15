const test=require('node:test'),assert=require('node:assert/strict');
const Deck=require('../memoramas.js'),Game=require('../engine.js'),Characters=require('../characters.js'),Save=require('../adventure-save.js');
const Cloud=require('../cloud-save.js');
function checkNote(note,id,group) {
  assert.equal(typeof note,'string');
  assert(note.trim().length>0);
  if(id==='memoangel' && group==='3A'){
    assert(note.trim().split(/\s+/).length>=3,note);
    return;
  }
  const nums=note.match(/\d+/g).map(Number);
  if(id==='memoemilio' && group==='6B'){
    const [base,price,order,total]=nums;
    assert.equal(nums.length,4,note);
    assert.equal(price*order/base,total,note);
  }else if(id==='memoemilio'){
    assert.match(note,/×/);
    assert.equal(nums.length,3,note);
    assert.equal(nums[0]*nums[1],nums[2],note);
  }else{
    const fraction={'½':2,'⅓':3,'¼':4}[note.trim()[0]];
    assert.equal(nums.length,fraction?2:3,note);
    assert.equal(nums[0]/(fraction||nums[1]),nums.at(-1),note);
  }
}
for(const group of ['3A','6B'])for(const id of Object.keys(Deck.hosts)){
  test(group+' · '+id+' muestra exactamente dos copias de cada una de seis imágenes con la misma lectura',()=>{
    let seed=1234;
    const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    for(let round=0;round<100;round++){
      const s=Deck.create(id,group,rand);
      assert.equal(s.cards.length,12);
      assert.equal(new Set(s.cards.map(c=>c.label)).size,6);
      assert.equal(new Set(s.cards.map(c=>c.icon)).size,6);
      assert.equal(new Set(s.cards.map(c=>c.speech)).size,6);
      const byPair=Array.from({length:6},(_,i)=>s.cards.filter(c=>c.index===i));
      for(const pair of byPair){
        assert.equal(pair.length,2);
        const [a,b]=pair;
        assert.notEqual(a,b);
        assert(Number.isInteger(a.icon) && a.icon>=0 && a.icon<16);
        assert(a.label.trim() && a.speech.trim());
        assert.equal(a.icon,b.icon);
        assert.equal(a.label,b.label);
        assert.equal(a.speech,b.speech);
        assert.equal(a.speech,a.label);
        assert.equal(a.note,b.note);
        checkNote(a.note,id,group);
      }
      const different=s.cards.findIndex(c=>c.index!==s.cards[0].index);
      assert.equal(Deck.flip(s,0).type,'first');
      assert.equal(Deck.flip(s,0),null);
      assert.equal(Deck.flip(s,different).type,'miss');
      assert.equal(Deck.flip(s,1),null);
      Deck.settle(s);
      for(const [a,b] of byPair){
        Deck.flip(s,s.cards.indexOf(b));const ev=Deck.flip(s,s.cards.indexOf(a));
        assert.equal(ev.type,s.found===6?'win':'pair');
        Deck.settle(s);assert.equal(Deck.flip(s,s.cards.indexOf(a)),null);
      }
      assert(s.done);assert.equal(s.found,6);assert.equal(s.turns,7);
    }
  });
}
test('Ambos maestros se encuentran en la explanada sin tapar puertas, dibujo o saludo',()=>{
 const G=require('../visita.js')(Game,require('../direccion.js'));
 require('../school-settings.js').createStore(G,{getItem:()=>null,setItem(){}});
 const state=G.createState();state.phase='play';
 for(const [host,p] of Object.entries(G.PATIO_MEMOS)){
   assert.equal(G.teachersInScene(state).find(t=>t.id===host).x,p.x);
   for(const [dx,dy] of [[0,0],[15,0],[0,15],[0,-15],[-15,0]]){
     Object.assign(state.player,{x:p.x+dx,y:p.y+dy});
     assert(G.canStand('outside',state.player.x,state.player.y));
     assert.equal(G.nearby(state)?.id,'teacher-'+host);
     assert.equal(G.interact(state),'teacher-'+host);
     const e=state.events.pop();
     assert.equal(e.id,p.id);state.phase='play';
   }
 }
 for (const [spot,expected] of [[G.EMILIO_DOOR,'emilio-door'],[G.CLASSROOM_DOOR,'door']]){
   Object.assign(state.player,spot);assert.equal(G.nearby(state).id,expected);
 }
 for (const [scene,id,expected] of [['classroom','angel','teacher-angel'],['classroom6b','emilio','emilio']]){
   state.scene=scene;Object.assign(state.player,G.TEACHERS.find(a=>a.id===id).positions[scene]);
   assert.equal(G.nearby(state).id,expected);
 }
});
test('Un servidor anterior conserva localmente el premio y admite las demás misiones',()=>{
  const root={SchoolSala:{league:()=>false}};
  const cloud=Cloud.create(root),s=Game.createState();s.started=true;
  s.challenges={memoangel:{won:true,wins:1,best:98},ingles:{won:true,wins:1,best:6}};
  const local=Save.capture(s),data=Cloud.pack(local,{});
  delete data.challenges.memoangel;
  cloud.begin('test',{data,rev:5,seq:1},0);
  const r=cloud.hydrate('test',local,{},v=>Save.validate(Game,Characters,v));
  assert.equal(r.progress.challenges.memoangel.best,98);
  cloud.stage('test',{...r.progress,goals:1});
  const old=cloud.packet(true);
  assert.equal(old.data.challenges.memoangel,undefined);
  assert.deepEqual(old.data.challenges.ingles,[true,6,1]);
  root.SchoolSala.league=()=>true;cloud.stage('test',r.progress);
  assert.deepEqual(cloud.packet(true).data.challenges.memoangel,[true,98,1]);
});
