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
    '3A': {
      memoangel: ['Guardianes del patio','Une cada dibujo con una acción para cuidar el ambiente.'],
      memoemilio: ['Grupos iguales','Une cada multiplicación con su resultado.']
    },
    '6B': {
      memoangel: ['El árbol de los retos','Une cada problema del árbol con su resultado.'],
      memoemilio: ['La cooperativa','Calcula el costo del pedido. Encuentra la tarjeta con el precio total.']
    }
  };
  // En cada partida las seis soluciones son distintas. Cada lado se puede oír por separado.
  const card=(icon,label,speech=label)=>({icon,label,speech});
  const pair=(icon,a,b,sayA,sayB)=>[card(icon,a,sayA),card(null,b,sayB)];
  const eco = [
    pair(0,'Llave abierta','Cierra el grifo','Una llave abierta.','Cierra el grifo para ahorrar agua.'),
    pair(1,'Bicicleta','Pedalea sin humo','Una bicicleta.','Pedalea sin producir humo. Así cuidas el aire.'),
    pair(2,'Brote','Cuida el suelo','Una planta que brota de la tierra.','Cuida el suelo donde crece la planta.'),
    pair(3,'Reciclaje','Separa residuos','Un bote de reciclaje.','Separa los residuos para reciclar.'),
    pair(4,'Árbol','No rompas ramas','Un árbol frondoso.','Cuida los árboles. No rompas sus ramas.'),
    pair(5,'Bolsa de tela','Úsala otra vez','Una bolsa de tela.','Úsala otra vez para evitar bolsas desechables.'),
    pair(10,'Cuaderno','Usa ambas caras','Un cuaderno de papel.','Escribe en ambas caras del papel.'),
    pair(9,'Flores','Riega con lluvia','Flores en una maceta.','Riega las flores con agua de lluvia.')
  ];
  const things = [
    [6,'balones'],[7,'lápices'],[8,'galletas'],[9,'macetas'],[10,'libros'],[11,'jugos'],
    [12,'pinos'],[13,'esferas'],[14,'estrellas'],[15,'regalos']
  ];
  const tree = [
    [13,'esferas'],[14,'estrellas'],[15,'regalos'],[12,'pinos'],[4,'árboles'],[9,'macetas']
  ];
  function shuffle(items,rand) {
    const out=items.slice();
    for(let i=out.length-1;i>0;i--){
      const j=Math.floor(rand()*(i+1));
      [out[i],out[j]]=[out[j],out[i]];
    }
    return out;
  }
  function title(id,group) {
    const [name,instruction] = decks[group==='6B'?'6B':'3A'][id];
    return {name,instruction,host:hosts[id]};
  }
  function pairs(id,group,rand) {
    if(group!=='6B'&&id==='memoangel')return shuffle(eco,rand).slice(0,6);
    if(group!=='6B'){
      const facts=[];
      for(let a=2;a<=5;a++)for(let b=2;b<=9;b++)facts.push([a,b]);
      const objects=shuffle(things,rand), result=[], used=new Set();
      for(const [a,b] of shuffle(facts,rand)){
        if(used.has(a*b))continue;
        used.add(a*b);
        const [icon,word]=objects[result.length];
        result.push(pair(icon,a+' × '+b,String(a*b),a+' grupos de '+b+' '+word+'. ¿Cuánto es '+a+' por '+b+'?',String(a*b)+'.'));
        if(result.length===6)break;
      }
      return result;
    }
    if(id==='memoangel'){
      const objects=shuffle(tree,rand);
      // Comparte una historia del árbol. Los datos cambian en cada ronda.
      const answers=shuffle([6,8,10,12,14,15,18,20,24,25,27,30],rand);
      return objects.map(([icon,word],i)=>{
        const n=answers[i], k=[2,3,4][i%3];
        const portion=['la mitad','la tercera parte','la cuarta parte'][i%3];
        const short=['½','⅓','¼'][i%3];
        const question=i<3?short+' de '+(n*k):(n*k)+' ÷ '+k;
        const text=i<3?'Hay '+n*k+' '+word+'. ¿Cuánto es '+portion+'?':
          'Repartimos '+n*k+' '+word+' entre '+k+' equipos por igual. ¿Cuántos recibe cada equipo?';
        return pair(icon,question,String(n),text,String(n)+'.');
      });
    }
    const groups=shuffle([[2,3],[2,5],[3,4],[3,5],[4,6],[4,7],[5,6],[5,8],[6,9],[3,7],[2,7],[4,5]],rand);
    const objects=shuffle(things,rand), result=[], used=new Set();
    for(const [base,order] of groups){
      let price=2+Math.floor(rand()*8);
      while(used.has(price*order))price++;
      used.add(price*order);
      const [icon,word]=objects[result.length];
      const line=base+' por $'+base*price+'\n'+order+' por $…';
      const speech='Si '+base+' '+word+' cuestan '+base*price+' pesos, ¿cuánto cuestan '+order+' al mismo precio por unidad?';
      result.push(pair(icon,line,'$'+order*price,speech,(order*price)+' pesos.'));
      if(result.length===6)break;
    }
    return result;
  }
  function create(id,group,rand=Math.random){
    if(!Object.hasOwn(hosts,id))throw Error('Memorama desconocido');
    const data=pairs(id,group,rand);
    const cards=shuffle(data.flatMap((row,index)=>row.map((item,side)=>({...item,index,side,matched:false}))),rand);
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
