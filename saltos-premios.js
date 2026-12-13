// Cuadros de 16 × 16 del material entregado para SMBX. Se guardan juntos
// para no solicitar hojas de gráficos ni cargar un motor adicional en el celular.
(function () {
  'use strict';
  const colors = ["#0c0c0c", "#c80010", "#f8c078", "#f81810", "#f8f8f8", "#7f7f7f", "#f89050", "#408800", "#68b020", "#ceffff", "#4ebdde", "#8cffff", "#ffffff", "#f89820", "#f83030", "#90d810", "#111631", "#ffffef", "#aae9ff", "#65adff", "#ffb18a", "#f03751", "#a61641", "#181818", "#a0e820", "#80c030", "#ffaa73", "#e9604f", "#a0d8f8", "#c0f0f8", "#f8e0a8", "#78b0f8", "#c00010", "#f82820", "#f89020"];
  const glyphs = {
    mushroom:
      '.....AAAAAA........AABBCCBBAA.....ACBDDEEDDBCA...ACEDDEEEEDDECA.'+
      '.ABEEEEEEEEEEBA.ABDDEEDDDDEEDDBAABDDEDDDDDDEDDBAABDDEDDDDDDEDDBA'+
      'ABDEEDDDDDDEEDBAACECCCBBBBCCCECAACCAAAAAAAAAACCAFAAACCACCACCAAAF'+
      '.FACEEAEEAEECAF...AGCEEEEEECGA....FAGCCCCCCGAF.....FAAAAAAAAF...',
    life:
      '.....AAAAAA........AAHHCCHHAA.....ACHIIEEIIHCA...ACEIIEEEEIIECA.'+
      '.AHEEEEEEEEEEHA.AHIIEEIIIIEEIIHAAHIIEIIIIIIEIIHAAHIIEIIIIIIEIIHA'+
      'AHIEEIIIIIIEEIHAACECCCHHHHCCCECAACCAAAAAAAAAACCAFAAACCACCACCAAAF'+
      '.FACEEAEEAEECAF...AGCEEEEEECGA....FAGCCCCCCGAF.....FAAAAAAAAF...',
    star:
      '.......AA.............AJJA............AJJA...........AJJJJA.....'+
      'AAAAAAJJJJAAAAAAAJJJJJJJJJJJJJJA.AKLJJAJJAJJLKA...AKLJAJJAJLKA..'+
      '...AKLAJJALKA......AKLJJJJLKA.....AKLLLLLLLLKA....AKLLLKKLLLKA..'+
      '.AKLLKKAAKKLLKA..AKKKAA..AAKKKA.AKKAA......AAKKAAAA..........AAA',
    flower:
      '...AAAAAAAAAA....AAAMMMMMMMMAAA.AAMMMAAAAAAMMMAAAMMAAANNNNAAAMMA'+
      'ACMANNOOOONNAMCAAGCAAANNNNAAACGAAAGCCAAAAAACCGAA.AAAGCCCCCCGAAA.'+
      '...AAAAAAAAAA....AA...AHHA...AA.APPAA.AIIA.AAPPAAPHPPAAIIAAPPHPA'+
      'AIPHPPAIIAPPHPIA.AIIHPAIIAPHIIA...AAIHIIIIHIAA......AAAAAAAA....',
    boot:
      '.AAAAAAAAAAAAA..AAAIPPPPPPPPPAA.AAHHIIIIIIIIPPA.AAHHHIIIIIIIIPA.'+
      'AAHHHHHHHHHHHIA..AAAAAAAAAAAAAA..AAHHHHHHHHHHA..AEEAHHHHIIIIHA..'+
      'ACCCAHHHIHAAAAA.ACCAHHHHHAHHPIAAAAAHHHHHHHIPPPIAAAHHHHHHHIIIPIIA'+
      'AAHHHHHHIIIIIIIAAAHHHHHHIIIIIHHAAAAHHHHHHHHHHHAA.AAAAAAAAAAAAAA.',
    wing:
      '............QQQQ..........QQRRSQ........QQRRRSTQ......QQRRRSSTQQ'+
      '....QQRRRSSQQQSQ...QRRRSQQQRRSTQ..QRRRQRRRRSSTQQ..QRRRRRSSSQQQSQ'+
      '.QRRRSSQQQQRRSTQ.QRRSQRRRRRSSTQQ.QRSQRRRSSSQQQ...QRSRRRSQQQQ....'+
      '..QSRSSQRSQ.......QSTTTSTQ.........QQQQQQ.......................',
    magnet:
      '...QQQ....QQQ.....QRRRQ..QRRRQ....QRSSQ..QRSSQ....QSSTQ..QSSTQ..'+
      '..QQQQQ..QQQQQ....QUVWQ..QUVWQ....QUVWQ..QUVWQ....QUVWQ..QUVWQ..'+
      '..QUVWQ..QUVWQ....QUVVWQQUVVWQ....QUVVVVVVVVWQ.....QUVVVVVVWQ...'+
      '...QQUUVVVWWQ........QWWWWQQ..........QQQQ......................',
    yoshi:
      '.....XX.............XYYX...........XZZEEX..........XZEEXX.......'+
      '...XZEEXXXXX......XXZEEXXZZZXX...XaXHZEEZYYYZZX..XbXZHHZZYYYXZX.'+
      '.XXHZZYZZZYYYYZXXaXHZYYYHZZYYYZXXbXHZEEYXHZZYYZX.XXHcdEdXHZZZZZX'+
      '.XbXccdXXHHZZZHX..XXHccdEXXHHHX...XbXddcddEXXX....XXdEXXXXX.....',
    chew:
      '....XX.............XZZX..XXXX.....XZEEEXXZZZZX....XHEXXEZZYXYZX.'+
      '..XHZEEEZZZYYZX...XXHZZZZZXZZYZX.XaXZZZYYYZXHZZX.XXHZZYYYYYZXHZX'+
      '.XXHZZYEEEEZXHHXXaXHZZEEEEEdXXX.XbXHZddEEEddXEX..XXHZcdddddXEEX.'+
      '.XbXHccdddddEX....XXHZccccdddX....XbXddccccXX.....XXdEXXXXX.....',
    lick:
      '..........XXX.....XXX...XXZZZX...XZYEX.XZZYYYZX..XZEEXXXZXYYYZX.'+
      '.XHEEXXZZYYYZZZX.XHEEEXZZZZZZZHX..XHEEZZZZZZZHX..XaXHHZZZZHHXX..'+
      'XbbXHZZZHHHX.....XXHZZYYZHX.....XaXHZYEEYX......XbXHZdEEdX......'+
      '.XXHHcddcX.......XbXHdccdEX.......XbXddccdEX......XXdEXXXXXX....',
    run0:
      '..........XXbXEX.....XXXXXEXXZEX..XXXbaaeXEXHZEXXXXEXbbbaXXXXYEX'+
      'XYXEEXXXXXYZXEEX.XYXXEEEXYZXYEdX.XdYZXXXXZXYEEX...XdYZZXZYYXEdX.'+
      '..XcdHZXHZZXcX.....XfXHXHHHXX.......XXHHXXXX.........XXXXX......'+
      '....XgghhhX.........XgghiiiX........XggghhhX........XXXXXXXX....',
    run1:
      '............XXEX..........XXbXEX.....XXXXXEXXZEX..XXXbaaeXEXHZEX'+
      'XXXEXbbbaXEXZYEXXYXEEXXXXEXZXEEX.XYXXEEEEXXYXXdX.XdYZXXXXZXZZYXX'+
      '..XdYHZZZZXZYZXX..XcXXZYXYXHZHXX...XggXZXccXXXX...XggghXXfXXXX..'+
      '..XgghihXXghiiX....XghiiiXghhhX.....XghhhXggXX.......XXXXXXX....',
    run2:
      '............XXEX..........XXbXEX.....XXXXXEXXZEX..XXXbaaeXEXHZEX'+
      'XXXEXbbbaXEXZYEXXYXEEXXXXEXZXXXX.XYXXEEEEXXHZZYX.XdYZXXXXZZXHZZX'+
      '..XdYZZZZZYXHHZX..XXXZYXZYddXXX..XgggXZXcccfXXXXXggghhXXffXXghiX'+
      '.XghihXXXXgghhhX..XghiiXXgggggX....XghhX.XgggX......XXXX..XXX...',
    run3:
      '............XXEX..........XXbXEX.....XXXXXEXXZEX..XXXbaaeXEXHZEX'+
      'XXXEXbbbaXEXZYEXXYXEEXXXXEXZXXXX.XYXXEEEEXXHZZYX.XdYZXXXXZXXZYZX'+
      '.XXXXXZZZZYXHZHX.XghhXYZXYddXXX..XghhXZHXccfX....XghhXHXffXX....'+
      '.XgiiXXXXX.......XgihX...........XghX............XXX............'
  };
  const frames = Object.create(null);
  const indices = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_$';
  function get(name) {
    if (frames[name]) return frames[name];
    const data = glyphs[name];
    if (typeof data !== 'string') return null;
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 16;
    const pen = sprite.getContext('2d');
    for (let i=0; i<256; i++) {
      const index = indices.indexOf(data[i]);
      if (index<0) continue;
      pen.fillStyle = colors[index];
      pen.fillRect(i%16,i>>4,1,1);
    }
    return frames[name] = sprite;
  }

  function icon(ctx,kind,x,y,size=20) {
    const sprite = get(kind);
    if (!sprite) return;
    const smoothing = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite,Math.round(x-size/2),Math.round(y-size/2),size,size);
    ctx.imageSmoothingEnabled = smoothing;
  }

  // Ancla común en los pies. Se devuelve el asiento para que ambos cuerpos
  // coincidan incluso en los cuadros de carrera, vuelo y cambio de dirección.
  const gait = [1,2,1,3];
  function mount(ctx,x,y,facing,time,moving,jumping,tongue=0) {
    const f=facing<0?-1:1;
    const leg = jumping ? (Math.floor(time*17)%2 ? 2 : 1) :
      moving ? gait[Math.floor(time*13)%4] : 0;
    const bob = leg===1 ? 1 : 0;
    const bite = Math.min(1,Math.max(0,tongue));
    x=Math.round(x);
    y=Math.round(y);
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.translate(x,y);
    ctx.scale(f,1);
    ctx.drawImage(get('run'+leg),-12,-20,20,20);
    ctx.drawImage(get(bite>.22?'lick':bite>0?'chew':'yoshi'),1,-36+bob,20,20);
    if (bite>0) {
      const end=11+Math.round(bite*31);
      const mouth=-23+bob;
      ctx.fillStyle='#321430';
      ctx.fillRect(10,mouth-1,end-10,4);
      ctx.fillRect(end-2,mouth-2,5,6);
      ctx.fillStyle='#fd3f59';
      ctx.fillRect(10,mouth,end-10,2);
      ctx.fillRect(end-1,mouth-1,3,4);
      ctx.fillStyle='#ffd1ab';
      ctx.fillRect(end-1,mouth-1,2,1);
    }
    ctx.restore();
    return {x:x-f*6,y:y-14+bob};
  }
  window.SaltosPremios={icon,mount};
})();
