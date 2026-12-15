'use strict';
// Node only. No browser, credentials, network or calendar time are needed.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const script=['participacion.js','../participacion.js'].map(name=>path.join(__dirname,name)).find(p=>fs.existsSync(p));
const source=fs.readFileSync(script,'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const pending=()=>Promise.withResolvers();
function harness() {
  const timers=new Map();
  let seq=0, now=0;
  function setTimeout(fn,ms) { timers.set(++seq,{when:now+ms,fn});return seq; }
  function clearTimeout(id) { timers.delete(id); }
  async function advance(ms) {
    const end=now+ms;
    for (;;) {
      const entry=[...timers].sort((a,b)=>a[1].when-b[1].when)[0];
      if (!entry || entry[1].when>end) break;
      const [id,{fn,when}]=entry;
      timers.delete(id);
      now=when;
      fn();
      await tick();
    }
    now=end;
  }
  class Elem extends EventTarget {
    constructor(tag) {
      super();
      this.tagName=tag.toUpperCase();
      this.children=[];
      this.className=this._text='';
      this.style={setProperty(){}};
      this.attrs={};
      this.classList={
        add:n=>this.classList.toggle(n,true),
        remove:n=>this.classList.toggle(n,false),
        contains:n=>this.className.split(' ').includes(n),
        toggle:(n,on)=>{
          const names=new Set(this.className.split(' ').filter(Boolean));
          if (on) names.add(n); else names.delete(n);
          this.className=[...names].join(' ');
        }
      };
    }
    set textContent(s) {this._text=String(s);this.children=[];}
    get textContent() {return this._text+this.children.map(n=>n.textContent).join('');}
    getAttribute(n) {return this.attrs[n];}
    setAttribute(n,v) {this.attrs[n]=String(v);}
    append(...a) {this.children.push(...a);for(const child of a) child.parent=this;}
    replaceChildren(...a) {this._text='';this.children=[];this.append(...a);}
    contains(node) {return node===this || this.children.some(el=>el.contains(node));}
    matches(s) {
      const match=s.match(/^([.\w-]+)(?:\[([\w-]+)="([^"]+)"\])?$/);
      const [,type,attr,value]=match;
      return (type.startsWith('.') ? this.classList.contains(type.slice(1)) : this.tagName===type.toUpperCase()) &&
        (!attr || this.attrs[attr]===value);
    }
    querySelector(s) {
      for (const child of this.children) {
        if (child.matches(s)) return child;
        const found=child.querySelector(s);
        if (found) return found;
      }
      return null;
    }
    click(){if(!this.disabled)this.dispatchEvent(new Event('click'));}
    focus(){document.activeElement=this;}
    showModal(){this.open=true;}
    close(){this.open=false;this.dispatchEvent(new Event('close'));}
    remove(){if(this.parent)this.parent.children=this.parent.children.filter(el=>el!==this);}
  }
  const root=new Elem('div');
  const document=Object.assign(new EventTarget(),{hidden:false,body:root,createElement:tag=>new Elem(tag)});
  const window=Object.assign(new EventTarget(),{document,setTimeout,clearTimeout,AbortController,navigator:{onLine:true}});
  window.window=window;
  vm.runInNewContext(source,window);
  const panel=window.SchoolParticipation;
  function visible(flag) {document.hidden=!flag;document.dispatchEvent(new Event('visibilitychange'));}
  function online(flag) {window.navigator.onLine=flag;window.dispatchEvent(new Event(flag?'online':'offline'));}
  const q=s=>root.querySelector(s);
  return {panel,document,window,advance,root,q,timers,visible,online};
}
function report(online=2,group='3A',v=1) {
  const date='2026-12-15';
  const days=[{date:'2026-12-14',unique:v},{date,unique:0}];
  const p={unique:v,days,games:['quiz','futbol','pacman','trompo','otros','theater'].map(id=>({id,unique:v}))};
  return {group,online,asOf:Date.UTC(2026,11,15,20,10,v),roster:27,rewarded:v,saved:9,periods:{
    today:{unique:0,days:days.slice(-1),games:[]},week:p,month:p
  }};
}
test('Live view updates presence every 20 seconds, preserves controls, filters locally',async()=>{
  const h=harness(),{panel,q,root,advance}=h;
  let calls=0;
  const dispose=panel.mount(root,'3A',async()=>report(++calls,'3A',calls===1 ? 1 : 2));
  await tick();
  assert.match(q('.pp-live').textContent,/En línea ahora1/);
  assert.equal(q('.pp-close'),null);
  q('.pp-switch').children[0].click();
  assert.match(q('.pp-number').textContent,/0 de 27/);
  q('.pp-switch').children[1].click();
  q('.pp-plot').children[1].click();
  q('.pp-link').click();
  q('.pp-link').focus();
  q('.pp-guide').open=true;
  await advance(19999);assert.equal(calls,1);
  await advance(1);assert.equal(calls,2);
  assert.match(q('.pp-live').textContent,/En línea ahora2/);
  assert.equal(q('.pp-plot').children[1].getAttribute('aria-pressed'),'true');
  assert.equal(q('.pp-list').children.length,6);
  assert.equal(h.document.activeElement,q('.pp-link'));
  assert.equal(q('.pp-guide').open,true);
  const previous=q('.pp-plot');
  await advance(20000);
  assert.equal(q('.pp-plot'),previous);
  assert.equal(q('.pp-live-count').textContent,'3');
  dispose();await advance(50000);
  assert.equal(calls,3);assert.equal(h.timers.size,0);
  assert.equal(root.textContent,'');
});
test('Background, page lifecycle and offline stop polling until foreground',async()=>{
  const {root,advance,visible,online,panel,window}=harness();
  visible(false);
  let calls=0;
  const dispose=panel.mount(root,'3A',async()=>report(++calls));
  await advance(60000);assert.equal(calls,0);
  visible(true);await tick();assert.equal(calls,1);
  visible(false);await advance(60000);assert.equal(calls,1);
  visible(true);await tick();assert.equal(calls,2);
  online(false);await advance(60000);assert.equal(calls,2);
  online(true);await tick();assert.equal(calls,3);
  window.dispatchEvent(new Event('pagehide'));await advance(60000);assert.equal(calls,3);
  window.dispatchEvent(new Event('pageshow'));await tick();assert.equal(calls,4);
  dispose();visible(false);visible(true);online(false);online(true);
  await advance(120000);assert.equal(calls,4);
});
test('No overlapping reads, close aborts the signal, late results never reappear',async()=>{
  const {root,q,panel,advance,timers,visible}=harness();
  const reply=pending();let calls=0,signal;
  panel.open('3A',async(group,s)=>{++calls;signal=s;return reply.promise;});
  await tick();
  assert(panel.isOpen());
  q('.pp-refresh').click();visible(false);visible(true);
  assert.equal(calls,1);
  q('.pp-close').click();
  assert.equal(panel.isOpen(),false);
  assert(signal.aborted);
  assert.equal(timers.size,0);
  reply.resolve(report(8));
  await tick();await advance(40000);
  assert.equal(calls,1);
  assert.equal(root.textContent,'');
});
test('Temporary errors keep the last result without live label, back off and recover',async()=>{
  const {root,q,panel,advance}=harness();
  let calls=0;
  panel.mount(root,'3A',async()=>{
    if (++calls>=2 && calls<=5) throw new Error();
    return report(calls);
  });
  await tick();await advance(20000);
  assert.match(q('.pp-status').textContent,/No se pudo actualizar/);
  assert.match(q('.pp-live').textContent,/último corte1/);
  for (const ms of [20000,40000,80000,120000]) {
    const start=calls;
    await advance(ms-1);assert.equal(calls,start);
    await advance(1);assert.equal(calls,start+1);
  }
  assert.match(q('.pp-live').textContent,/En línea ahora6/);
  await advance(20000);assert.equal(calls,7);
});
test('Auth errors remove data, suppress future attempts and cancel all updates',async()=>{
  for (const error of [{status:401},{status:403},{code:'expired'},{code:'teacher_only'}]) {
    const {panel,root,q,advance,visible,timers}=harness();
    let calls=0;
    panel.mount(root,'3A',async()=>{if (++calls>1) throw error;return report(3);});
    await tick();q('.pp-refresh').click();await tick();
    assert.equal(q('.pp-number'),null);assert.equal(q('.pp-live-count').textContent,'—');
    assert.match(q('.pp-status').textContent,/iniciar sesión/);
    visible(false);visible(true);q('.pp-refresh').click();await advance(150000);
    assert.equal(calls,2);assert.equal(timers.size,0);
  }
});
test('Group mismatch clears previous data and does not leak cross-group counts',async()=>{
  const {panel,root,q,advance}=harness();
  let calls=0;
  panel.mount(root,'3A',async()=>++calls===1 ? report() : report(10,'6B'));
  await tick();await advance(20000);
  assert.equal(q('.pp-number'),null);
  assert.equal(q('.pp-live-count').textContent,'—');
  assert.match(q('.pp-status').textContent,/No se pudo/);
});
test('Review mode remains static with no polling and switches groups locally',async()=>{
  const {panel,root,q,advance,visible,timers}=harness();
  let calls=0;
  panel.mount(root,'all',async group=>{calls++;return report(null,group);},true);
  await tick();
  assert.match(q('.pp-status').textContent,/Corte fijo/);
  assert.equal(q('.pp-live'),null);assert.equal(q('.pp-refresh'),null);
  q('.pp-switch').children[1].click();await tick();
  assert.match(q('.pp-number').textContent,/1 de 27/);
  visible(false);visible(true);await advance(120000);
  assert.equal(calls,2);assert.equal(timers.size,0);
});
test('Private live mode switches groups and refreshes the selected data, without simultaneous reads',async()=>{
  const {root,q,panel,advance}=harness();
  const calls=[];let signal;
  const delayed=pending();
  const dispose=panel.mount(root,'all',async (group,s)=>{
    calls.push(group);
    if (calls.length===1) {signal=s;return delayed.promise;}
    return report(calls.length,group);
  },'live');
  assert.equal(q('.pp-close'),null);
  q('.pp-switch').children[1].click();
  q('.pp-switch').children[2].click();
  assert(signal.aborted);
  assert.deepEqual(calls,['all']);
  delayed.resolve(report(19,'all'));
  await tick();
  assert.deepEqual(calls,['all','6B']);
  assert.doesNotMatch(q('.pp-status').textContent,/Corte fijo/);
  assert.equal(q('.pp-live-count').textContent,'2');
  await advance(20000);
  assert.deepEqual(calls,['all','6B','6B']);
  q('.pp-switch').children[1].click();await tick();
  q('.pp-switch').children[0].click();await tick();
  q('.pp-refresh').click();await tick();
  assert.deepEqual(calls,['all','6B','6B','3A','all','all']);
  dispose();await advance(40000);
  assert.equal(calls.length,6);
});
test('Room feed only affects the active dialog, never issues network requests, and overrides a cached report',async()=>{
  const {q,panel,advance,visible}=harness();
  let calls=0;
  panel.updateOnline('3A',7);
  panel.open('3A',async()=>{calls++;return report(4);});
  await tick();
  const count=q('.pp-live-count');
  const chart=q('.pp-plot');
  panel.updateOnline('6B',7);panel.updateOnline('3A',-1);
  panel.updateOnline('3A',90);panel.updateOnline('3A',1.5);
  assert.equal(count.textContent,'4');
  panel.updateOnline('3A',3);
  assert.equal(count.textContent,'3');
  assert.equal(q('.pp-plot'),chart);
  assert.equal(calls,1);
  await advance(20000);
  assert.equal(count.textContent,'3');
  assert.equal(calls,2);
  visible(false);panel.updateOnline('3A',2);
  assert.equal(count.textContent,'3');
  panel.close();panel.updateOnline('3A',6);
  assert.equal(q('.pp-live-count'),null);
});
