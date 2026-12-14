// Cuadros usados de mario-1, mario-2 y mario-3 del episodio entregado.
// Se conservan los índices de las celdas. Se decodifican solo al entrar.
(function(){
  'use strict';
const palette=["#181818", "#a50000", "#ce0018", "#ff2039", "#e7615a", "#ffaa73", "#4259bd", "#31388c", "#738aef", "#fffbff", "#ad5100", "#e78231", "#f7cb31", "#a00000", "#c80018", "#f82038", "#e06058", "#f8a870", "#f8f8f8", "#303888", "#4058b8", "#7088e8", "#202020", "#e08030", "#a85000", "#f0c830", "#ca0010", "#212021", "#000000", "#232323", "#f9f9f9", "#f1ca2c", "#282828", "#203d75", "#dc7527", "#9f4500", "#c20012", "#970000", "#f7192e", "#f91a35", "#234681", "#e8d098", "#f8e0c0", "#c8b078", "#a80000", "#e80000", "#f9681a"],frames={
    105:["...AAAAAA","..ABBCCDDAA",".ABBCCCCCCCA",".AAAEEAEAAA","AFFAAEAFFFFA","AEEAAFFAEEEA",".AAEEFAAAAA","..AAEEEEEA",".AGGACHGA","AHGIGACHGA","AHHHGACCCA",".AJJJABJDA",".AJJKLLABA","..AKKKLMA","..AAAAAAA"],
    115:[".....AAAAA","....ABBCDDAAA","...ABBCCCCCCCA","...AAAEEAEAAA","..AFFAAEAFFFFA","..AEEAAFFAEEEA","...AAEEFAAAAA","...AAAEEEEEA",".AAGIIBCHGAAA","AJJHGGHBCHGAGA","AJJJHHACCCCAHJA",".AJJAACCJDDAAJA","..AABBBCCCAMMA",".AKKABAABALLKA",".AKLLA..AKKKA","..AAA....AAA"],
    125:[".....AAAAA..AAA","....ABBCDDAAJJJA","...ABBCCCCCCAJJA","...AAAEEAEAAAGA","..AFFAAEAFFFFGA","..AEEAAFFAEEEGA","...AAEEFAAAAAA","....AAEEEEEEGA","..AGIGBCHGAGA",".AAAHIGBCHGAAAA","AJJJAHHAJDDJAMKA","AJJJAHACCCCAMKKA",".AAAAACBBBBALKA","AKKLACBBBAAALKA","AKLABBBAA...AA",".AA.AAA"],
    135:["....AAAAA","...ANNOPPAA","..ANNOOOOOOA",".AAAAAQQAQA","AVARRAAQARAAA","AUAQQAARRRRRRA","ASSAQQQAAAAQQA",".AAAAAAVVVUAA","..A]SSAUUUTA","..AASSATTTAA",".AZZAANOONA",".AYYXXANNA","..AAYYAAA","....AAAYA","...AXXYA","...AAAAA"],
    137:[".....AAAAA","....ANN[PPAAA","...ANN[[[[[[[A","...AAAQQAQ^^^","..ARRAARARRRRA","..AQQAARRAQQQA","...AAQQRAAAAA","...AAAQQQQQA",".AAVVUAGIGAAAA","ASSAUUTAAAOASSA","ASSSATANOAAASSA",".ASS^^NO_AA_AA","..AANNOOA`YAXYA","...ANNNAXYYAYYA","...AANNAXYAXYA",".....AAAAA.AA"],
    205:["......AAAA","....AACCPPA","...ACCCCCMA","..ABCBBAAAAAA",".ABBBAAAAAAAAA",".ABBAAEJJEAAA","AAAAAEFJAFA","AFFAAEFJAFAAA","AFFAAAEFFFFFFA","AEFEAEFAEFFFFA",".AEEEFAAAEEEA","..AAEEFFAAAA",".AAAAEEEEEA",".AHGAAAAAA","AHGIGAAJJJA","AHGIGAMJJJJA","AHGGIAMMJJJA","AAHGGGAMMMAAA","AAAHHHAAAAPCA",".ABAAACJJPPCA",".ABBBCCCPPCCA",".ABBCCCCCCCA",".ABBBBBBBBBA","..AAAAAAAAA","..AKKLLMA","..AKKKLLMA","..AAAAAAAA"],
    215:[".......AAAA",".....AACPPPA","....ABCCCLMA","...ABCCCAAAAAA","..ABBBAAAAAAAAA","..ABBAAEJJEJAA",".AAAAAEFJAFAA",".AFFAAEFJAFAAA",".AFFAAAEFFFFFFA",".AEFEAEFAEEFFFA","..AEEEFAAAAEEAAA","...AAEEFFAAAAA","..AACAEEEEEA",".AHGACAAAAA",".AGGIAAAHIAA.A","AHGIAJJJAHIAAJA","AHGAMJJJJAHGAMA","AHHAMMJJJAAAAA","AAHHAMMMAJPPJA",".AAABAAAJJPPJA",".ABBBCCPCPPPCA","..ABCCPCBCCCCAA",".AKABCCBABBCAMLA",".AKABBBA.ABAMLKA",".AKLAAA...ALLKA","..AKLLKA..AKKA","...AAAAA...AA"],
    225:[".......AAAA",".....AAPPPAA","....ANOOLMMA","...ANOOAAAAAA","..ANNNAAAAAAAA","..ANAAEJJEJEAA",".AAAAEFJAFAFA",".AFAAEFJAFAFA","AFFAAAEFFFFFFA","AEFEAEFAEEFFFA",".AEEEFAAAAEEAAA","..AAEEFFAAAAA","...AAAEEEEEA","..AGGGAAAAAA.AA",".AHGIIGAAGIAAMJA","AHGIAAACAHGIAAJA","AHHAJJJACAHGGAMA","AHAMJJJJAPAAAAA",".AAMMJJJAJJPPAA","..AAMMMACJJPAMLA",".AKKAAACCCCAMLKA","AAKABCCCBBBALKKA","AKLABBBBAAAALKKA","AKLABAAA...ALKAA","AKLAA.......AAA",".AA"],
    235:[".......AAAA.AAA",".....AAPPPAAJJJA","....ANOOLMMAMJJA","...ANOOAAAAAAMMA","..ANNNAAAAAAAAMA","..ANAAEJJEJEAAA",".AAAAEFJAFAFAGHA",".AFAAEFJAFAFAGHA","AFFAAAEFFFFFFAHA","AEFEAEFAEEFFFAHA",".AEEEFAAAAEEAAA","..AAEEFFAAAAAHA","...AAAEEEEEAGHA","..AGGGAAAAAAHA",".AHGIIGAAGIAA","AHGIAAACAHGIAA","AHHAJJJACAHGGA","AHAMJJJJAPAAAAA",".AAMMJJJAJJPPAA","..AAMMMACJJPAMLA",".AKKAAACCCCAMLKA","AAKABCCCBBBALKKA","AKLABBBBAAAALKKA","AKLABAAA...ALKAA","AKLAA.......AAA",".AA"],
    237:[".......AAAA",".....AA[PPPA","....A[[[[LMA","...AN[[[AAAAAA","..ANNNAAAAAAAAA","..ANAAEJJEJEAA",".AAAAEFJAFAFA",".AFAAEFJAFAFA","AFFAAAEFFFFFFA","AEFEAEFAEEFFFA",".AEEEFAAAAEEAAA","..AAEEFFAAAAA","...AAAEEEEEA","..AHGAAAAAA","..AHIGACAGGA.AA",".AHGIGHACAGGAJJA",".AHHAAAACAHHAMMA",".AH^JJJABCAAAAMA",".AAMJJJJAJJCCJA",".AAMMJJJAAMLBAMA",".ABAMMMAAMLLKALA",".ABBAAABALLKKAKA","..ABCCCCALLKKAKA","..ABBCCCALLKKAKA","...AABBBBALKAAA",".....AAAAAAA"],
    245:[".......AAAA.AAA",".....AAPPPAAJJJA","....ANOOLMMAMJJA","...ANOOAAAAAAMMA","..ANNNAAAAAAAAMA","..ANAAEJJEJEAAA",".AAAAEFJAFAFAGHA",".AFAAEFJAFAFAGHA","AFFAAAEFFFFFFAHA","AEFEAEFAEEFFFAHA",".AEEEFAAAAEEAAA","..AAEEFFAAAAAHA","...AAAEEEEEAGHA","..AGGGAAAAAAHA",".AHGIIGAAGIAA","AHGIAAACAHGIAA","AHHAJJJACAHGGA","AHAMJJJJAPAAAAA",".AAMMJJJAJJPPAA","..AAMMMACJJPAMLA",".AKKAAACCCCAMLKA","AAKABCCCBBBALKKA","AKLABBBBAAAALKKA","AKLABAAA...ALKAA","AKLAA.......AAA",".AA"],
    305:["......AAAA","....AAjjkkA","...AjjjjjMA","..AljllAAAAAA",".AlllAAAAAAAAA",".AllAAEJJEAAA","AAAAAEFJAFA","AFFAAEFJAFAAA","AFFAAAEFFFFFFA","AEFEAEFAEFFFFA",".AEEEFAAAEEEA","..AAEEFFAAAA",".AAAAEEEEEA",".AmnAAAAAA","AmnonAAJJJA","AmnonAMJJJJA","AmnnoAMMJJJA","AAmnnnAMMMAAA","AAAmmmAAAAkjA",".AlAAAjJJkkjA",".AllljjjkkjjA",".AlljjjjjjjA",".AlllllllllA","..AAAAAAAAA","..AKKLLMA","..AKKKLLMA","..AAAAAAAA"],
    315:[".......AAAA",".....AAjkkkA","....AljjjLMA","...AljjjAAAAAA","..AlllAAAAAAAAA","..AllAAEJJEJAA",".AAAAAEFJAFAA",".AFFAAEFJAFAAA",".AFFAAAEFFFFFFA",".AEFEAEFAEEFFFA","..AEEEFAAAAEEAAA","...AAEEFFAAAAA","..AAjAEEEEEA",".AmnAjAAAAA",".AnnoAAAmoAA.A","AmnoAJJJamoAAJA","AmnAMJJJJAmnAMA","AmmAMMJJJAAAAA","AAmmAMMMAJkkJA",".AAAlAAAJJkkJA",".AllljjkjkkkjA","..AljjkjljjjjAA",".AKAljjlAlljAMLA",".AKAlllA.AlAMLKA",".AKLAAA...ALLKA","..AKLLKA..AKKA","...AAAAA...AA"],
    325:[".......AAAA",".....AAkkkAA","....AljjLMMA","...AljjAAAAAA","..AlllAAAAAAAA","..AlAAEJJEJEAA",".AAAAEFJAFAFA",".AFAAEFJAFAFA","AFFAAAEFFFFFFA","AEFEAEFAEEFFFA",".AEEEFAAAAEEAAA","..AAEEFFAAAAA","...AAAEEEEEA","..AnnnAAAAAA.AA",".AmnoonAAnoAAMJA","AmnoAAAjAmnoAAJA","AmmAJJJAjamnnAMA","AmAMJJJJAkAAAAA",".AAMMJJJAJJkkAA","..AAMMMAjJJkAMLA",".AKKAAAjjjjAMLKA","AAKAljjjlllALKKA","AKLAllllAAAALKKA","AKLAlAAA...ALKAA","AKLAA.......AAA",".AA"],
    335:[".......AAAA.AAA",".....AAkkkAAJJJA","....AljjLMMAMJJA","...AljjAAAAAAMMA","..AlllAAAAAAAAMA","..AlAAEJJEJEAAA",".AAAAEFJAFAFAnmA",".AFAAEFJAFAFAnmA","AFFAAAEFFFFFFAmA","AEFEAEFAEEFFFAmA",".AEEEFAAAAEEAAA","..AAEEFFAAAAAmA","...AAAEEEEEAnmA","..AnnnAAAAAAmA",".AmnoonAAnoAA","AmnoAAAjAmnoAA","AmmAJJJAjAmnnA","AmAMJJJJAkAAAAA",".AAMMJJJAJJkkAA","..AAMMMAjJJkAMLA",".AKKAAAjjjjAMLKA","AAKAljjjlllALKKA","AKLAllllAAAALKKA","AKLAlAAA...ALKAA","AKLAA.......AAA",".AA"],
    345:[".......AAAA.AAA",".....AAkkkAAJJJA","....AljjLMMAMJJA","...AljjAAAAAAMMA","..AlllAAAAAAAAMA","..AlAAEJJEJEAAA",".AAAAEFJAFAFAnmA",".AFAAEFJAFAFAnmA","AFFAAAEFFFFFFAmA","AEFEAEFAEEFFFAmA",".AEEEFAAAAEEAAA","..AAEEFFAAAAAmA","...AAAEEEEEAnmA","..AnnnAAAAAAmA",".AmnoonAAnoAA","AmnoAAAjAmnoAA","AmmAJJJAjAmnnA","AmAMJJJJAkAAAAA",".AAMMJJJAJJkkAA","..AAMMMAjJJkAMLA",".AKKAAAjjjjAMLKA","AAKAljjjlllALKKA","AKLAllllAAAALKKA","AKLAlAAA...ALKAA","AKLAA.......AAA",".AA"]
  };
  const atlas=new Map(),round=Math.round;
  function sprite(ctx,id,x,y,h,dir=1) {
    if(!atlas.has(id)){
      const rows=frames[id],surface=document.createElement('canvas');
      surface.width=Math.max(...rows.map(row=>row.length));surface.height=rows.length;
      const g=surface.getContext('2d');
      rows.forEach((row,j)=>{
        for(let i=0;i<row.length;i++)if(row[i]!=='.'){
          g.fillStyle=palette[row.charCodeAt(i)-65];g.fillRect(i,j,1,1);
        }
      });
      atlas.set(id,surface);
    }
    const cell=atlas.get(id),w=round(cell.width*h/cell.height);
    ctx.save();ctx.translate(round(x),round(y));ctx.scale(dir,1);
    ctx.drawImage(cell,-round(w/2),-h,w,h);ctx.restore();
  }

  function sparkle(ctx,x,y,c,size=3){
    x=round(x);y=round(y);
    ctx.fillStyle=c;ctx.fillRect(x-size,y,2*size+1,1);ctx.fillRect(x,y-size,1,2*size+1);
    ctx.fillStyle='#fff';ctx.fillRect(x-1,y-1,3,3);
  }
  function hero(ctx,p,t,lick){
    const facing=p.facing,run=Math.abs(p.vx)>10,jumping=!p.grounded&&t>0;
    const x=p.x+p.w/2,y=p.y+p.h;
    if(p.invuln>0&&Math.floor(t*10)%2)ctx.globalAlpha=.6;
    if(p.star>0||p.magnet>0){
      for(let i=0;i<5;i++){
        const a=t*3+i*1.2566;
        sparkle(ctx,x+Math.cos(a)*18,y-14+Math.sin(a)*16,p.star>0?'#ffd537':'#33f9ff',i%2?2:4);
      }
    }
    if(p.wing>0)window.SaltosPremios.icon(ctx,'wing',x-facing*10,y-14+Math.sin(t*18)*2,15);
    if(p.yoshi>0&&!p.crouch){
      const seat=window.SaltosPremios.mount(ctx,x,y,facing,t,run,jumping,lick);
      sprite(ctx,137,seat?.x??x-5*facing,seat?.y??y-10,21,facing);
    }else{
      const form=p.crouch?1:p.flower>0?3:p.shield?2:1;
      const stride=[5,15,5,form===1?35:25][Math.floor(t*13)%4];
      const frame=jumping?(form===1?25:35):run?stride:5;
      sprite(ctx,form*100+frame,x,y,form===1?24:36,facing);
    }
    ctx.globalAlpha=1;
  }

  // These positions are shared by collision detection, drawing and touch input.
  // The coloured frame means "above you", never "correct answer".
  function numberTile(ctx,b,value,active,accent,glow){
    const {x,y,w,h}=b;
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='900 '+(w<38?17:20)+'px system-ui, sans-serif';
    const trim=accent||(active?'#52fff1':'#ffe268');
    ctx.fillStyle='#101a39';ctx.fillRect(x-3,y-3,w+6,h+7);
    ctx.fillStyle=trim;ctx.fillRect(x-2,y-2,w+4,h+4);
    ctx.fillStyle=active?'#14788f':'#b16214';ctx.fillRect(x,y,w,h);
    ctx.fillStyle=active?'#92fff3':'#ffcd49';ctx.fillRect(x+1,y+1,w-2,h-4);
    ctx.fillStyle='#fff6cf';ctx.fillRect(x+2,y+1,w-4,2);
    ctx.fillStyle=active?'#146982':'#994402';
    for(const dx of [2,w-4])for(const dy of [4,h-7])ctx.fillRect(x+dx,y+dy,2,2);
    ctx.fillStyle='#101932';ctx.fillText(String(value),x+w/2,y+h/2-.5,w-5);
    if(glow>0){
      ctx.save();ctx.globalAlpha*=glow;ctx.strokeStyle=trim;ctx.lineWidth=2;
      ctx.strokeRect(x-4,y-4,w+8,h+9);ctx.restore();
    }
  }
  function answers(ctx,s,selection,fx){
    const q=s.challenge,cx=s.player.x+s.player.w/2;
    const lit=selection>=0?selection:q.blocks.findIndex(b=>Math.abs(cx-b.x-b.w/2)<=b.w/2);
    const pulse=fx.reduced?0:.45+.30*Math.cos(s.time*4);
    // Repeat the sum in the player's line of sight when there is headroom.
    const middle=q.blocks[1];
    if(middle&&middle.y-s.camY>60&&s.player.y>middle.y-4){
      const mx=round(middle.x+middle.w/2),my=round(middle.y-22);
      ctx.fillStyle='#101d3b';ctx.fillRect(mx-49,my-11,98,22);ctx.fillRect(mx-46,my-14,92,28);
      ctx.fillStyle='#25436c';ctx.fillRect(mx-46,my-10,92,20);
      ctx.fillStyle='#fff6cb';ctx.font='900 16px system-ui,sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(q.a+' + '+q.b+' = ?',mx,my,88);
    }
    q.blocks.forEach((b,i)=>{
      const active=lit===i;
      numberTile(ctx,b,q.answers[i],active,null,active ? .94 : pulse);
      if(active&&s.player.y-b.y-b.h>=26){
        const mid=round(b.x+b.w/2),y=round(b.y+b.h+8);
        ctx.fillStyle='#102343';
        ctx.fillRect(mid-3,y-2,6,12);ctx.fillRect(mid-5,y,10,6);ctx.fillRect(mid-7,y+2,14,4);
        ctx.fillStyle='#83fff6';
        ctx.fillRect(mid-1,y,2,8);ctx.fillRect(mid-3,y+2,6,2);ctx.fillRect(mid-5,y+3,10,1);
      }
    });
  }
  function impact(ctx,hit){
    const k=hit.time/hit.max;
    ctx.save();ctx.globalAlpha=Math.min(1,k*2.1);
    const b={...hit.box,y:round(hit.box.y-(hit.still?0:Math.sin(k*Math.PI)*10))};
    numberTile(ctx,b,hit.value,hit.good,hit.good?'#91ff9d':'#ff7552',.94);
    ctx.restore();
  }
  function cover(canvas){
    const ctx=canvas.getContext('2d'),s=window.SaltosEngine.create();
    s.viewWidth=416;s.camX=288;
    ctx.save();ctx.imageSmoothingEnabled=false;
    ctx.scale(canvas.width/416,canvas.width/416);ctx.translate(0,-38);
    window.SaltosArt.paint(ctx,s,288,1.5);
    ctx.translate(-288,0);
    window.SaltosEnemigos.paint(ctx,s,1.5);
    sprite(ctx,125,465,147,55);
    window.SaltosPremios.icon(ctx,'mushroom',540,105,35);
    for(let i=0;i<3;i++)sparkle(ctx,447+22*i,74-Math.sin(i)*11,'#ffe451',6);
    ctx.restore();
  }
  function paint(ctx,s,fx,selected){
    ctx.save();ctx.imageSmoothingEnabled=false;
    window.SaltosArt.paint(ctx,s,s.camX,s.time);
    ctx.translate(-round(s.camX),-round(s.camY));
    window.SaltosEnemigos.paint(ctx,s,s.time);
    for(const ball of s.shots||[]){
      const x=round(ball.x),y=round(ball.y);
      ctx.fillStyle='#dd3b12';ctx.fillRect(x-6,y-4,12,8);ctx.fillRect(x-4,y-6,8,12);
      ctx.fillStyle='#ffdf35';ctx.fillRect(x-4,y-4,8,8);ctx.fillRect(x-Math.sign(ball.vx)*9,y-2,4,4);
      ctx.fillStyle='#fffde3';ctx.fillRect(x-2,y-2,4,4);
    }
    if(s.challenge)answers(ctx,s,selected,fx);
    if(fx.hit)impact(ctx,fx.hit);
    hero(ctx,s.player,s.time,fx.lick);
    for(const item of fx.bits){
      ctx.globalAlpha=Math.min(1,item.life*4);
      if(item.icon)window.SaltosPremios.icon(ctx,item.icon,item.x,item.y,24);
      else if(item.glow)sparkle(ctx,item.x,item.y,item.color,3);
      else {ctx.fillStyle=item.color;ctx.fillRect(round(item.x),round(item.y),4,4);}
    }
    ctx.restore();
  }
  function clear(){atlas.clear();window.SaltosArt.clear();window.SaltosEnemigos.clear();}
  window.SaltosEscena={cover,paint,clear};
})();
