/* Memorama de la explanada. Los bancos sólo contienen material didáctico.
   La clave de grupo procede de la sesión y nunca se guarda en la baraja. */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SchoolMemoDeck = api;
})(globalThis, function () {
  'use strict';
  const hosts = {memoangel:'angel', memoemilio:'emilio'};
  const decks = {
    '3A': {memoangel:'Guardianes del patio', memoemilio:'Grupos iguales'},
    '6B': {memoangel:'El árbol de los retos', memoemilio:'La cooperativa'}
  };
  // Cada número corresponde al mismo dibujo y la misma palabra grabada.
  const labels = [
    'Llave de agua','Bicicleta','Brote','Reciclaje',
    'Árbol','Bolsa de tela','Balón','Lápiz',
    'Galleta','Flores','Libro','Jugo',
    'Pino','Esfera','Estrella','Regalo'
  ];
  const eco = [
    [0,'Cierra la llave para ahorrar agua.'],
    [1,'En bici cuidas el aire.'],
    [2,'Protege los brotes al caminar.'],
    [3,'Separa la basura para reciclar.'],
    [4,'Cuida las ramas de los árboles.'],
    [5,'Lleva tu bolsa de tela al mercado.'],
    [10,'Comparte tus libros para ahorrar papel.'],
    [9,'Riega las flores con agua de lluvia.']
  ];
  const things = [6,7,8,9,10,11,12,13,14,15];
  const tree = [13,14,15,12,4,9];
  const plural = {4:'árboles',6:'balones',7:'lápices',8:'galletas',9:'flores',
    10:'libros',11:'jugos',12:'pinos',13:'esferas',14:'estrellas',15:'regalos'};
  function shuffle(items,rand) {
    const out=items.slice();
    for(let i=out.length-1;i>0;i--){
      const j=Math.floor(rand()*(i+1));
      [out[i],out[j]]=[out[j],out[i]];
    }
    return out;
  }
  function title(id,group) {
    const name=decks[group==='6B'?'6B':'3A'][id];
    return {name,instruction:'¡Vamos a jugar! Busca dos dibujos iguales.',host:hosts[id]};
  }
  // El dato de cada reto aparece al encontrar el par, sin dar pistas en el reverso.
  function pairs(id,group,rand) {
    if(group!=='6B' && id==='memoangel')return shuffle(eco,rand).slice(0,6);
    if(group!=='6B'){
      const facts=[];
      for(let a=2;a<=5;a++)for(let b=2;b<=9;b++)facts.push([a,b]);
      const objects=shuffle(things,rand), result=[], used=new Set();
      for(const [a,b] of shuffle(facts,rand)){
        if(used.has(a*b))continue;
        used.add(a*b);
        const icon=objects[result.length];
        result.push([icon,a+' × '+b+' = '+(a*b)+' '+plural[icon]]);
        if(result.length===6)break;
      }
      return result;
    }
    if(id==='memoangel'){
      const answers=shuffle([6,8,10,12,14,15,18,20,24,25,27,30],rand);
      return shuffle(tree,rand).map((icon,i)=>{
        const n=answers[i], k=2+i%3;
        const question=i<3?['½','⅓','¼'][i]+' de '+(n*k):(n*k)+' ÷ '+k;
        return [icon,question+' = '+n+' '+plural[icon]];
      });
    }
    const orders=shuffle([[2,3],[2,5],[3,4],[3,5],[4,6],[4,7],[5,6],[5,8],[6,9],[3,7],[2,7],[4,5]],rand);
    const used=new Set();
    return shuffle(things,rand).slice(0,6).map((icon,i)=>{
      const [base,count]=orders[i];
      let price=2+Math.floor(rand()*8);
      while(used.has(price*count))price++;
      used.add(price*count);
      return [icon,base+' '+plural[icon]+' por $'+(base*price)+' → '+count+' por $'+(count*price)];
    });
  }
  function create(id,group,rand=Math.random){
    if(!Object.hasOwn(hosts,id))throw Error('Memorama desconocido');
    const data=pairs(id,group,rand);
    const cards=shuffle(data.flatMap(([icon,note],index)=>{
      const label=labels[icon];
      return [0,1].map(side=>({icon,label,speech:label,note,index,side,matched:false}));
    }),rand);
    return {id,group,info:title(id,group),cards,first:-1,second:-1,turns:0,found:0,done:false};
  }
  function flip(s,n) {
    if(s.done||s.second!==-1||!Number.isInteger(n)||!s.cards[n]||s.cards[n].matched||s.first===n)return null;
    const item=s.cards[n];
    if(s.first===-1){s.first=n;return {type:'first',item};}
    s.turns++;
    s.second=n;
    if(s.cards[s.first].index!==item.index)return {type:'miss',item};
    s.cards[s.first].matched=item.matched=true;
    s.done=++s.found===6;
    return {type:s.done?'win':'pair',item};
  }
  function settle(s){if(s.second!==-1)s.first=s.second=-1;}
  return {create,title,flip,settle,hosts};
});
