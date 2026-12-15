/* Pirinola de madera torneada. Coordenadas locales: X recorre el eje
   desde la empuñadura hasta la punta; el radio del hexágono mide 100.
   El ángulo de la última vuelta depende sólo del resultado de la mesa. */
(function () {
  'use strict';
  const PI = Math.PI, TAU = PI * 2, step = PI / 3;
  const {cos, sin, min, max, abs} = Math;
  const names = ['TOMA 1','TOMA 2','TOMA TODO','PON 1','PON 2','TODOS PONEN'];
  const cap = v => min(1, max(0, v));
  const mix = (a, b, f) => a + (b-a)*f;
  function ease(x) { x = cap(x); return x*x*(3-2*x); }

  // La veta y el grabado se pintan una sola vez, antes de proyectar
  // las caras planas como paralelogramos en cada cuadro.
  const labels = [];
  function label(i) {
    if (labels[i]) return labels[i];
    const tile = document.createElement('canvas');
    tile.width = 630; tile.height = 300;
    const g = tile.getContext('2d');
    g.scale(3, 3); g.translate(105, 50);
    const pine = g.createLinearGradient(-105,-50,75,45);
    ['#f5b871','#ffe0a2','#ffeab8','#ffdda3','#eeb574'].forEach((col,n)=>pine.addColorStop(n/4,col));
    g.fillStyle = pine;
    g.fillRect(-105,-50,210,100);
    let seed = i*73 + 371;
    const rnd = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
    for (let j=0; j<170; j++) {
      const y = -54+rnd()*108;
      const a = rnd()*4-2, bend = 7*sin(.054*y+i);
      g.strokeStyle = rnd()<.6?'#a85414':'#fff8e0';
      g.lineWidth = .18+rnd()**4 * 2.3;
      g.globalAlpha = .016 + rnd()**5*.166;
      g.beginPath();
      g.moveTo(-105,y);
      g.bezierCurveTo(-34,y+a+bend,40,y+bend*.3,105,y+a);
      g.stroke();
    }
    g.globalAlpha = 1;
    const ink = i<3 ? '#122965':'#9c241f';
    const words = names[i].split(' ');
    g.textAlign = 'center';
    g.font = '900 40px "Arial Black", Arial, "Liberation Sans", "DejaVu Sans", sans-serif';
    g.lineJoin = 'round';
    function stamp(word,y,width) {
      const m = g.measureText(word);
      const number = word.length===1;
      g.save();
      g.translate(0,y);
      g.scale(width/m.width, (number?34:28)/(m.actualBoundingBoxAscent || 28));
      g.fillStyle = '#fff8d785'; g.fillText(word,0,1.75);
      g.strokeStyle = g.fillStyle = ink;
      g.lineWidth = 1.7; g.strokeText(word,0,0); g.fillText(word,0,0);
      g.restore();
    }
    stamp(words[0],-5,words[0]==='PON'?99:words[0]==='TODOS'?139:122);
    if (words[1].length===1) {
      stamp(words[1],36,30);
      g.fillStyle = ink;
      for (const x of [-36,36]) {
        g.beginPath();g.arc(x,19,2.6,0,TAU);g.fill();
      }
    } else stamp(words[1],33,words[1]==='TODO'?121:147);
    labels[i] = tile;
    return tile;
  }

  // Una segunda textura de baja resolución simula la exposición de la
  // cámara en el sentido de giro. Se evita aplicar filtros en cada cuadro.
  const blurred = [];
  function spinningLabel(i) {
    if (blurred[i]) return blurred[i];
    const tile = document.createElement('canvas');
    tile.width = 210; tile.height = 100;
    const g = tile.getContext('2d');
    const image = label(i);
    g.drawImage(image,0,0,210,100);
    for (let n=1; n<=20; n++) {
      g.globalAlpha = 1/(n+1);
      const y = n%2 ? (n+1)*1.35 : -n*1.35;
      g.drawImage(image,0,y,210,100);
      if (y>0) g.drawImage(image,0,0,image.width,2,0,0,210,y);
      else g.drawImage(image,0,image.height-2,image.width,2,0,100+y,210,-y);
    }
    return blurred[i] = tile;
  }

  // Perfil del torno de derecha a izquierda. Cada tramo indica su
  // coordenada axial final, radio y color del barniz de esa franja.
  const paint = {
    wood:['#984216','#e89a40','#ffdf8e','#ffd889','#e99433','#b65b1d','#753311'],
    blue:['#05164b','#1257ba','#2aabff','#137bd8','#083e9d','#072974','#020e39'],
    red:['#790a24','#cf1722','#ff7053','#ff3122','#dc181b','#990a1e','#4c0a16'],
    green:['#00443d','#009587','#48ecbd','#00ad90','#007263','#004f47','#012f2e'],
    black:['#201313','#412224','#754038','#51261d','#2d1811','#1d0b07','#190702'],
    gold:['#b95209','#ff9721','#fff4aa','#ffcb40','#fa8d09','#bd5109','#6b2209']
  };
  const tip = [
    [157,0],[155,6,'gold'],[151,8,'gold'],[147,9,'black'],
    [143,18,'blue'],[136,38,'blue'],[127,56,'blue'],[124,61,'blue'],
    [121,65,'gold'],[118,68,'red'],[115,71,'black'],[111,75,'wood'],
    [107,80,'gold'],[103,83,'wood'],[97,92,'wood'],[85,99,'wood']
  ];
  const grip = [
    [-103,80],[-106,83,'gold'],[-109,83,'red'],[-111,82,'black'],
    [-114,81,'gold'],[-117,78,'wood'],[-118,77,'wood'],[-119,75,'green'],
    [-120,70,'green'],[-121,68,'gold'],[-123,65,'wood'],[-125,48,'wood'],
    [-126,43,'red'],[-127,39,'red'],[-128,33,'wood'],[-130,28,'black'],
    [-132,27,'gold'],[-136,26,'blue'],[-147,25,'blue'],[-162,22,'blue'],
    [-172,21,'blue'],[-177,21,'gold'],[-181,22,'wood'],[-187,24,'wood'],
    [-193,26,'red'],[-198,27,'wood'],[-205,28,'green'],[-216,29,'wood'],
    [-221,29,'red'],[-224,29,'black'],[-228,28,'gold'],[-233,26,'wood'],
    [-237,23,'wood'],[-241,18,'wood'],[-244,12,'wood'],[-245,6,'wood'],[-246,0,'wood']
  ];
  function lathe(g, profile, c, s, angle) {
    const band = {};
    const highlight = -.5*cos(angle)+.2*sin(angle);
    for (let i=1; i<profile.length; i++) {
      const [a,r] = profile[i-1], [b,z,color] = profile[i];
      const slope = (z-r)/(b-a);
      const arc = Math.acos(min(1,max(-1,slope*s/c)));
      if (arc<.0001) continue;
      const R = max(1,(r+z)/2);
      const key = color+Math.round(R/6);
      if (!band[key]) {
        const grad = g.createLinearGradient(0,-R,0,R);
        const stops = [0,.18,.33,.49,.72,.94,1];
        paint[color].forEach((col,n)=>grad.addColorStop(stops[n],col));
        band[key]=grad;
      }
      g.beginPath();
      g.ellipse(a*c,0,-s*r,r,0,-arc,arc);
      g.ellipse(b*c,0,-s*z,z,0,arc,-arc,true);
      g.closePath();
      g.fillStyle = g.strokeStyle = band[key];
      g.lineWidth = .72; g.stroke(); g.fill();
      if (abs(slope)>.21) {
        const alpha = min(.32,abs(slope)*.055);
        g.fillStyle = slope<0?'rgba(83,22,1,'+alpha+')':'rgba(255,240,160,'+alpha+')';
        g.fill();
      }
      // Brillo de la laca; atraviesa de forma continua los aros pintados.
      const spec = sin(highlight);
      if (arc>abs(highlight)) {
        g.beginPath();
        g.moveTo(a*c-s*r*cos(highlight),r*spec);
        g.lineTo(b*c-s*z*cos(highlight),z*spec);
        g.strokeStyle = 'rgba(255,255,250,.45)';
        g.lineWidth = min(2.5,R*.06); g.stroke();
      }
    }
  }

  function body(g, c, s, angle, theta, blur) {
    // Barril hexagonal con bisel de madera entre el plano y los aros.
    const d = 100*cos(step/2);
    g.save();
    const wood = g.createLinearGradient(0,-100,0,100);
    ['#b25c21','#ffda88','#e89835','#954015'].forEach((col,n)=>wood.addColorStop(n/3,col));
    g.fillStyle = wood;
    g.beginPath();
    g.ellipse(94*c,0,-s*90,90,0,-PI/2,PI/2);
    g.ellipse(-94*c,0,-s*90,90,0,PI/2,-PI/2);
    g.closePath();g.fill();
    for (let i=0; i<6; i++) {
      const phi = theta+step*i, x = cos(phi), y = sin(phi);
      if (x<=.0001) continue;
      g.save();
      g.transform(c,0,s*y,x,-s*x*d,y*d);
      g.beginPath();
      g.moveTo(-82,-50); g.lineTo(82,-50);
      g.quadraticCurveTo(103,-28,105,0);g.quadraticCurveTo(103,28,82,50);
      g.lineTo(-82,50); g.quadraticCurveTo(-103,28,-105,0);
      g.quadraticCurveTo(-103,-28,-82,-50);
      g.closePath();
      g.strokeStyle='#c5853c';g.lineWidth=1.3;g.stroke();g.clip();
      if (blur<1) g.drawImage(label(i),-105,-50,210,100);
      if (blur>0) {
        const alpha=g.globalAlpha;
        g.globalAlpha*=blur;
        g.drawImage(spinningLabel(i),-105,-50,210,100);
        g.globalAlpha=alpha;
      }
      const nx = -s*x*cos(angle)-y*sin(angle), ny = -s*x*sin(angle)+y*cos(angle);
      const diffuse = -.43*nx-.73*ny+.53*c*x;
      const shade = cap(.25-.36*diffuse);
      if (shade>0) {
        g.fillStyle = 'rgba(116,45,7,'+shade+')';
        g.fillRect(-105,-50,210,100);
      }
      const side = g.createLinearGradient(-105,0,105,0);
      side.addColorStop(0,'#9f420477');side.addColorStop(.06,'#ac620c22');
      side.addColorStop(.19,'#ffedaa00');side.addColorStop(.78,'#ffedaa00');
      side.addColorStop(.94,'#ffe7c32f');side.addColorStop(1,'#bd650f74');
      g.fillStyle=side;g.fillRect(-105,-50,210,100);
      const reflection = max(0,-.25*nx-.4*ny+.88*c*x)**12;
      const shine = g.createLinearGradient(0,-50,0,50);
      shine.addColorStop(0,'#fffdd7bc');shine.addColorStop(.025,'#fff1c206');
      shine.addColorStop(.16,'rgba(255,255,255,'+(.04+.29*reflection)+')');
      shine.addColorStop(.46,'#fffdd700');shine.addColorStop(.966,'#d3781f00');
      shine.addColorStop(1,'#a6521680');
      g.fillStyle=shine;g.fillRect(-105,-50,210,100);
      g.restore();
    }
    g.restore();
  }

  function shadow(g, x, y, rx, ry) {
    g.save(); g.translate(x,y);g.scale(rx,ry);
    const haze=g.createRadialGradient(0,0,.04,0,0,1);
    haze.addColorStop(0,'rgba(26,11,8,.54)');haze.addColorStop(.5,'rgba(29,16,15,.25)');haze.addColorStop(1,'rgba(29,16,15,0)');
    g.fillStyle=haze;g.fillRect(-1,-1,2,2);g.restore();
  }
  function trail(g, x, y, size, p, front) {
    if (p<=0 || p>=.95) return;
    g.save(); g.translate(x,y);
    g.globalAlpha*=ease(p/.12)*(1-ease((p-.66)/.29));
    g.lineCap='round';
    g.scale(size,size);
    for(let i=0;i<3;i++) {
      const r=131+13*i;
      const a=(p*38+2.1*i)%PI + (front?0:PI);
      g.strokeStyle=['#fff6a0eb','#fffef0a0','#77fff7be'][i];
      g.lineWidth=3-i*.6;
      g.beginPath(); g.ellipse(0,0,r,28+i*4,0,a,min(a+1.4,(front?1:2)*PI));g.stroke();
    }
    for (let i=0; i<12; i++) {
      const a=(p*19+i*2.4), r=126+i%4*9;
      if ((sin(a)>0)!==front) continue;
      const t=sin(p*33+i)**2;
      const px=r*cos(a),py=40*sin(a)+16*cos(i*1.4);
      g.fillStyle=i%2?'#ffe76a':'#f0fff4';
      const z=1+t*6;
      g.beginPath();g.moveTo(px,py-z);g.lineTo(px+z*.22,py-z*.2);
      g.lineTo(px+z*.8,py);g.lineTo(px+z*.2,py+z*.2);g.lineTo(px,py+z);
      g.lineTo(px-z*.2,py+z*.2);g.lineTo(px-z*.8,py);g.lineTo(px-z*.2,py-z*.2);
      g.fill();
    }
    g.restore();
  }

  // Sólo el arranque hereda la postura de reposo del mismo lienzo. La
  // trayectoria a partir del despegue y la llegada se sincronizan por p.
  const previous = new WeakMap();
  function draw(g, w, h, face=2, progress=-1, timeMs=0) {
    if (!(w>0&&h>0)) return;
    const idle=progress<0, p=cap(progress), t=idle?timeMs*.001:0;
    const rise=ease(p/.13), fall=ease((p-.70)/.225);
    const upright=rise*(1-fall), wobble=.065+.17*ease((p-.38)/.43);
    const precess=TAU*(p*6-2*p*p);
    const bounce=cap((p-.925)/.075);
    let angle=mix(.34+.048*sin(t*1.58),.085,fall)+
      upright*(PI/2-.34+wobble*sin(precess))+.102*sin(bounce*TAU*1.5)*(1-bounce);
    let elevation=mix(-.27+.056*cos(t),-.19,fall)+
      upright*(-.12+wobble*cos(precess));

    // 13 vueltas, velocidad decreciente y último cuarto de giro amortiguado.
    const speedup = p<.09 ? p*p/.18 : p-.045;
    const spin = 1-(1-cap(speedup/.92))**2.15;
    const blur = ease(p/.075)*(1-ease((p-.23)/.47));
    let theta=-2*step+.112*sin(t*1.9)+
      (13*TAU+(2-face)*step)*spin+.095*sin(bounce*TAU*1.5)*(1-bounce);
    const start=previous.get(g);
    if (idle||p===1) {
      previous.set(g,{angle,elevation,offset:idle ? .112*sin(t*1.9) : (2-face)*step});
    } else if (start && rise<1) {
      angle=mix(start.angle,angle,rise);
      elevation=mix(start.elevation,elevation,rise);
      theta+=start.offset*(1-rise);
    }
    const c=cos(elevation),s=sin(elevation);
    const co=cos(angle),si=sin(angle);
    let l=Infinity,r=-Infinity,top=Infinity,bottom=-Infinity;
    function bound(ax,rad) {
      const x=ax*c*co,y=ax*c*si;
      const dx=rad*Math.hypot(si,s*co),dy=rad*Math.hypot(co,s*si);
      l=min(l,x-dx);r=max(r,x+dx);top=min(top,y-dy);bottom=max(bottom,y+dy);
    }
    for (const [x,rad] of [[-246,8],[-220,29],[-117,79],[-82,100],[82,100],[119,68],[157,8]]) bound(x,rad);
    const scale=min(w*.925/(r-l), h*.865/(bottom-top));
    const drift=upright*(.021*w*sin(precess));
    const X=w/2-(l+r)*.5*scale+drift;
    const Y=h*.48-(top+bottom)*.5*scale;
    g.save();g.imageSmoothingEnabled=true;
    shadow(g,mix(X,X+157*c*co*scale,upright),Y+scale*(bottom-4),
      scale*mix(177,88,upright),scale*mix(28,19,upright));
    const streak=min(scale,min(X,w-X)/170);
    trail(g,X,Y+scale*65,streak,p,false);
    g.save();g.translate(X,Y);g.rotate(angle);g.scale(scale,scale);
    g.lineJoin='round';
    lathe(g,tip,c,s,angle);
    body(g,c,s,angle,theta,blur);
    lathe(g,grip,c,s,angle);
    g.fillStyle='#f6b944';g.beginPath();g.ellipse(-245*c,0,-s*6,6,0,0,TAU);g.fill();
    g.restore();
    trail(g,X,Y+scale*65,streak,p,true);
    g.restore();
  }
  window.PirinolaArte=Object.freeze({draw});
})();
