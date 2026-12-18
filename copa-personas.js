// El uniforme y color de pelo salen del sprite de la escuela ya vestido.
// No hay copias del directorio ni fotos, y el atlas se muestrea sólo al entrar.
const ink='252540',ivory='fff4dc';
function tone(hex,f){
  return hex.match(/../g).map(v=>Math.min(255,Math.round(parseInt(v,16)*f)).toString(16).padStart(2,'0')).join('');
}
function costumes(source,actor,gold){
  const {characters:C,game,images,day,uniform}=source;
  const remote=Number.isInteger(uniform)&&actor.kind==='student';
  const G=remote?{...game,studentUniformColumn:()=>uniform}:game;
  const draw={gold:false,ignoreWeather:remote};
  const column=C?.frame?.(G,actor,day,'down',draw)?.column??-1;
  let hair='41293a',skin='f6b184',shirt='e6eff7',pants='25396d',trim='c43a40';
  try{
    const can=document.createElement('canvas');can.width=104;can.height=112;
    const c=can.getContext('2d',{willReadFrequently:true});
    C.draw(c,G,images,actor,day,52,102,96,'down',draw);
    const {data}=c.getImageData(0,0,104,112);
    const sample=(min,max,width,test,def)=>{
      const buckets=new Map();
      for(let y=6+min;y<6+max;y++)for(let x=52-width;x<=52+width;x++){
        const i=(y*104+x)*4,r=data[i],g=data[i+1],b=data[i+2];
        if(data[i+3]<185||!test(r,g,b))continue;
        const key=(r>>5)*64+(g>>5)*8+(b>>5);
        const bin=buckets.get(key)||[0,0,0,0];
        bin[0]+=r;bin[1]+=g;bin[2]+=b;bin[3]++;buckets.set(key,bin);
      }
      const win=[...buckets.values()].sort((a,b)=>b[3]-a[3])[0];
      if(!win)return def;
      return win.slice(0,3).map(n=>Math.round(n/win[3]).toString(16).padStart(2,'0')).join('');
    };
    hair=sample(1,24,24,(r,g,b)=>r+g+b<328&&r+g+b>52&&b<r+45&&g>r*.22,hair);
    skin=sample(18,46,16,(r,g,b)=>r>173&&r>g+16&&g>b+10&&g>95,skin);
    const fabric=(r,g,b)=>r+g+b>88&&!(r>g+32&&g>b+21&&r>172);
    shirt=sample(47,66,14,fabric,shirt);
    pants=sample(70,83,12,(r,g,b)=>fabric(r,g,b)&&r+g+b<525,pants);
    trim=sample(43,68,18,(r,g,b)=>Math.max(r,g,b)-Math.min(r,g,b)>86&&!(r>g&&g>b+18),trim);
  }catch{/* Un atlas sin acceso a píxeles conserva los colores de gala. */}
  // Las fichas del personal no siempre incluyen "style". Tomamos las
  // señas del dibujo de cada profe también al verlo desde otro teléfono.
  if(actor.kind==='staff'&&actor.id==='angel'){
    hair='39201c';shirt='db1f30';pants='ba8851';trim='951823';skin='ffae72';
  }
  if(actor.kind==='staff'&&actor.id==='emilio'){
    hair='341f22';shirt='342831';pants='966244';trim='503434';skin='ed935b';
  }
  if(column===1)shirt='cf1937';
  if(column===3)shirt='35306a';
  if(column>=4)shirt='e12b32';
  if(column>=0)pants='1b3254';
  return {column,hair,skin,shirt:gold?'ffcf31':shirt,pants:gold?'ad6325':pants,trim:gold?'fff197':trim,
    gold,girl:actor.style==='girl'&&!(actor.kind==='staff'&&['angel','emilio'].includes(actor.id)),staff:actor.kind==='staff',id:actor.id};
}
export function costume(source,info,girl,gold){
  let actor=source.actor;
  if(info){
    const tmp={player:{}};
    source.characters.selectStudent(source.game,tmp,{...info,displayName:'',avatar:girl?'girl':'boy'});
    actor=tmp.player;
  }
  const look=costumes(info?{...source,uniform:info.uniform}:source,actor,!!(info?gold:source.gold));
  look.dark=tone(look.hair,.74);look.shine=tone(look.hair,1.43);
  look.shadow=tone(look.skin,.85);look.fabric=tone(look.shirt,.73);
  return look;
}
// Gorro de lana con pompón, bufanda y abrigo. Estas piezas son visuales.
// Se respetan la coleta, el rostro, las gafas y los detalles de oro.
function nochebuena(pose,gold,girl,t,wind,move,light=false){
  const red='df1539',snow='fff7e7',spruce='007766',golden=gold?'ffe55d':'ffc445';
  const tail=.037*Math.sin(t*4)+wind*.074+Math.abs(move)*.03;
  pose(0,1.608,.003,.851,.172,.839,gold?'ffcc35':snow,1.17);
  pose(.017,1.767,.014,.773,.176,.722,red,1.15);
  pose(.107,1.934,.03,.572,.118,.575,red,1.14);
  pose(.313,1.971,.083,.31,.119,.341,red,1.17);
  pose(.451,1.875+tail*.52,.076,.161,.152,.195,red);
  pose(.515,1.763+tail,.076,.187,.195,.203,snow,1.18);
  pose(0,.465,0,.573,.551,.428,red,1.16);
  pose(0,.388,0,girl?.698:.596,.136,girl?.475:.434,snow,1.17);
  pose(0,.557,0,.594,.098,.444,'422442');
  pose(0,.916,0,.606,.149,.488,spruce,1.18);
  pose(0,.941,-.04,.615,.049,.438,gold?golden:'6ae3ad');
  pose(0,.65,.246,.361,.217,.154,spruce,1.12);
  if(light)return;
  pose(-.191,1.772,-.368,.128,.052,.024,'ff6774',1.28);
  pose(-.236,1.814,-.369,.042,.04,.023,'ffccc1',1.23);
  pose(.251,1.66,-.42,.136,.072,.047,'007757');
  pose(.312,1.707,-.421,.072,.073,.045,'29bb87');
  pose(.264,1.669,-.448,.068,.066,.044,red);
  pose(.156,.702,-.246,.121,.326,.065,spruce,1.14);
  for(const dy of [.724,.795])pose(.155,dy,-.251,.127,.034,.067,'74efb8',1.16);
  pose(0,.531,-.228,.147,.138,.049,golden,1.19);
  pose(0,.566,-.258,.078,.067,.024,'693042');
  for(const y of [.728,.838])pose(0,y,-.216,.044,.055,.036,golden,1.22);
  if(girl)pose(0,.457,0,.667,.103,.454,red,1.19);
  // El paquetito del dorso se reconoce desde la cámara de persecución.
  pose(0,.648,.248,.389,.063,.164,'22ad79');
  pose(0,.618,.329,.068,.302,.037,golden,1.23);
  pose(0,.751,.328,.376,.048,.039,golden);
  for(const u of [-1,1])pose(u*.063,.873,.314,.103,.074,.081,golden,1.23);
}
export function drawActor(box,a,t,d){
  const {hair,skin,shirt,pants,trim,girl,gold,dark,shine,shadow,fabric,id,staff,column}=a.look;
  const gear=a.gear,noel=gear==='noel',full=noel||gear&&plumage[gear]&&gear!=='frog';
  const bow=gold?'ffd548':'eb1737',skirt=column===1||column===3;
  const sleeve=noel?'df1539':skirt&&!gold?'f5f8ff':shirt,sole=column>=4?'eef6ff':gold?'ffe799':'453443';
  const teacher=staff&&(id==='angel'||id==='emilio');
  const walk=a.walk||0,move= Math.sin(a.pace||0)*walk;
  const air=!a.on,wind=air?Math.min(1,Math.max(0,(a.air||0)*10)):0;
  const land=a.land||0,kick=air&&a.vy<0?Math.sin(t*21)*.66:0;
  const bounce=air?0:Math.abs(move)*.061;
  const surprise=!!(a.out||a.fx?.mode==='wrong'||a.fall);
  const smile=!surprise&&!!(a.celebrate||a.portrait||a.finish);
  const blink=!surprise&&d<20&&(t+.46+(a.x||0)*.101)%4.17>4.044;
  const spin=a.spin||0,dir=a.dir||0;
  const rot={x:a.x,y:a.y+bounce,z:a.z,c:Math.cos(dir),s:Math.sin(dir),a:0,b:0,cp:1,sp:0,
    spin,cf:Math.cos(spin),sf:Math.sin(spin),height:(1-land*.118+wind*.032)*(a.scale||1)};
  const pose=(x,y,z,w,h,l,c,lit=1)=>box(x-w/2,y,z-l/2,w,h,l,c,lit,0,rot);
  const joint=(y,z,angle,roll=0,pivot=0)=>{
    rot.a=y;rot.b=z;rot.cp=Math.cos(angle);rot.sp=Math.sin(angle);
    rot.roll=roll;rot.pivot=pivot;rot.sr=Math.sin(roll);rot.cr=Math.cos(roll);
  };
  const skinLight=1.13;
  if(d>28){
    pose(0,1.05,0,.68,.66,.62,skin,skinLight);
    pose(0,1.55,0,.76,.27,.72,hair);
    if(noel)nochebuena(pose,gold,girl,t,wind,move,true);
    if(gear&&plumage[gear]){
      const [outer,deep]=plumage[gear];
      pose(0,1.51,0,.96,.48,.91,outer);
      for(const s of [-1,1])pose(s*.403,1.11,0,.158,.501,.779,outer);
      if(full)pose(0,.42,0,.963,.631,.652,outer);
      pose(0,.96,0,.824,.086,.687,gold?'ffdf52':deep);
    }
    if(gold)pose(0,1.57,0,.967,.087,.96,'ffdc46');
    pose(0,girl?1:1.18,.29,.68,.46,.13,hair);
    if(!full)pose(0,.49,0,.68,.53,.39,shirt,1.13);
    if(girl){
      pose(-.306,.914,.33,.253,.479,.21,hair);
      pose(-.33,1.425,.404,.343,.17,.234,bow,1.12);
      if(skirt&&!full)pose(0,.329,0,.65,.205,.411,pants);
      if(column===1&&!plumage[gear]&&!noel)pose(0,1.699,.005,.791,.147,.79,bow);
    }
    if(!full)pose(0,.59,.24,.42,.386,.18,gold?'ffcf31':'226e88');
    if(full&&!noel)pose(0,1.281,-.451,.215,.122,.155,'ff9236');
    for(const side of [-1,1]){joint(.5,0,move*.64*side);pose(side*.135,0,0,.245,.50,.28,pants);}
    return;
  }
  // Cabeza amplia, flequillo con relieve, ojos de dos tonos y distintivo del colegio.
  pose(0,1.045,0,.68,.65,.62,skin,skinLight);
  pose(0,1.556,.008,.726,.242,.698,hair,1.12);
  pose(0,girl?1.00:1.18,.268,.708,girl?.71:.53,.165,hair);
  pose(0,1.63,-.034,.754,.114,.69,shine);
  pose(-.17,1.512,-.331,.338,.12,.061,hair,1.22);
  if(d<19){
    // Mechones que conservan el contraste cuando el jugador mira al horizonte.
    pose(-.146,1.552,.352,.282,.071,.024,shine,1.14);
    pose(.056,1.594,.351,.123,.055,.023,shine,1.13);
    pose(.278,1.27,.348,.121,.242,.029,dark,1.12);
    pose(-.251,1.227,.351,.166,.211,.026,hair,1.23);
    pose(.127,1.7,.351,.266,.05,.018,hair,1.2);
    pose(-.124,1.79,.028,.282,.017,.199,shine,.87);
    pose(-.162,1.79,-.122,.164,.016,.098,shine,.87);
  }
  pose(.249,1.477,-.322,.158,.18,.071,hair,1.16);
  for(const s of [-1,1]){
    pose(s*.326,1.322,.058,.081,.297,.475,hair,1.14);
    pose(s*.352,1.213,-.024,.075,.124,.12,shadow);
    if(blink)pose(s*.139,1.302,-.32,.119,.038,.037,ink);
    else pose(s*.139,1.263,-.32,.089,.123,.035,ink);
    if(d<20){
      if(!blink)pose(s*.139-.014,1.334,-.341,.037,.043,.02,ivory,1.44);
      pose(s*.22,1.207,-.32,.097,.046,.021,'ed8a79',1.16);
      pose(s*.14,surprise?1.464:1.415,-.32,.109,.036,.022,hair);
      if(smile)pose(s*.065,1.164,-.325,.033,.039,.03,'994a4a');
    }
    if(girl)pose(s*.315,.984,.153,.135,.474,.265,hair);
  }
  pose(0,1.145,-.322,.106,surprise?.092:.031,.028,'994a4a');
  if(surprise)pose(0,1.149,-.341,.064,.032,.015,'f68d90',1.09);
  else if(smile&&a.celebrate)pose(0,1.167,-.323,.106,.043,.028,'ce5356',1.1);
  if(girl&&!plumage[gear]){
    pose(-.266,1.207,.405,.33,.312,.219,shine);
    pose(-.277,.87,.405,.264,.456,.21,hair);
    pose(-.355,.97,.512,.068,.247,.028,shine);
    pose(-.212,.852,.515,.128,.185,.026,dark,1.19);
    for(const s of [-1,1])pose(-.36+s*.105,1.466,.355,.167,.198,.36,bow,1.12);
    pose(-.36,1.489,.521,.13,.122,.113,gold?'fff9b9':'ff7783',1.14);
    if(column===1&&!noel){
      pose(.015,1.634,.005,.78,.191,.785,bow,1.07);
      pose(.06,1.81,0,.602,.088,.647,bow,1.14);
      pose(0,1.894,0,.102,.04,.12,gold?'ffae17':'bd1433');
    }
  }else{
    pose(.111,1.741,.004,.28,.081,.322,hair,1.04);
    pose(-.244,1.13,.276,.14,.178,.14,dark);
  }
  if(teacher){
    for(const u of [-1,1]){
      pose(.289*u,1.093,-.31,.108,.118,.066,hair);
      pose(.332*u,1.146,-.288,.053,.117,.084,dark);
      pose(.217*u,1.066,-.319,.08,.074,.065,hair);
      pose(.128*u,1.103,-.321,.041,.112,.057,hair);
      pose(.074*u,1.194,-.33,.12,.043,.049,hair);
      if(id==='emilio'){
        pose(.376*u,1.165,-.07,.053,.071,.069,'c7bac3',1.23);
        pose(.376*u,1.182,-.109,.026,.033,.023,ink);
      }
    }
    pose(0,1.027,-.311,.453,.073,.077,hair);
    pose(0,1.083,-.324,.059,.047,.046,hair);
    pose(0,1.219,-.333,.077,.049,.06,shadow);
    if(!noel&&!plumage[gear]){
      if(id==='angel'){
        for(let i=-2;i<=2;i++)pose(i*.128,1.634,-.345,.12,.159-.019*Math.abs(i),.128,i%2?hair:shine);
      }else{
        pose(.161,1.595,-.311,.407,.195,.212,hair);
        pose(.241,1.729,-.288,.346,.118,.236,shine);
        pose(.33,1.759,-.225,.173,.13,.168,hair);
        pose(-.222,1.707,-.287,.191,.111,.134,shine);
      }
    }
  }
  if(gear!=='stars'&&staff&&(id==='emilio'||id==='alex')){
    const rim=id==='emilio'?'b2a5ab':ink;
    for(const s of [-1,1]){
      pose(s*.144,1.237,-.369,.231,.029,.03,rim);pose(s*.144,1.386,-.369,.231,.027,.03,rim);
      for(const k of [-1,1])pose(s*.144+k*.106,1.247,-.369,.024,.15,.031,rim);
    }
    pose(0,1.325,-.369,.086,.026,.032,rim);
  }
  if(gold&&!plumage[gear]&&!noel){
    pose(0,1.603,.006,.774,.088,.733,'ffc52e',1.24);
    pose(0,1.586,-.367,.133,.149,.044,'fff995',1.28);
    pose(0,1.606,.372,.126,.107,.039,'fff995',1.2);
  }
  pose(0,.476,0,.527,.587,.36,shirt,1.1);
  pose(0,.528,0,.54,.057,.382,column===0?pants:trim,1.03);
  pose(0,.448,0,.538,.092,.368,pants);
  pose(0,.96,-.181,.241,.098,.041,column>=4&&!gold?pants:ivory,1.17);
  if(teacher){
    pose(0,.954,-.186,.269,.1,.045,trim);
    if(id==='angel'){
      for(const u of [-1,1])pose(.089*u,.924,-.193,.113,.072,.059,fabric);
      pose(0,.849,-.197,.06,.117,.042,trim);
      pose(0,.872,-.227,.026,.027,.021,ivory);
    }
  }else if(column===0||staff)pose(0,.635,-.191,.089,.37,.046,bow,1.12);
  else for(let i=0;i<3;i++)pose(0,.726+.082*i,-.195,.031,.031,.034,ivory,1.14);
  if(skirt&&!full){
    pose(0,.42,0,.58,.21,.406,pants,1.14);
    pose(0,.318,0,.634,.153,.433,pants,1.1);
    for(let j=-2;j<=2;j++)pose(j*.119,.314,0,.044,.253,.444,gold?trim:column===3?bow:'253e60');
    if(column===3)for(let j=0;j<3;j++)pose(0,.366+j*.167,0,.65,.045,.448,bow);
  }
  pose(.162,.8,-.189,.095,.108,.037,gold?ivory:'ffca48',1.21);
  // Mochila escolar. Las manos quedan libres durante el impulso y el salto.
  if(!full&&!teacher){
  pose(0,.61,.216,.444,.388,.157,gold?'c17825':'214561');
  pose(0,.638,.28,.355,.284,.079,gold?'ffd448':'226e88',1.14);
  pose(0,.806,.319,.395,.108,.051,fabric,1.15);
  pose(0,.757,.345,.082,.104,.042,'ffd05b',1.23);
  }
  if(noel)nochebuena(pose,gold,girl,t,wind,move);
  else outfit(pose,joint,gear,gold,t,d,wind,move,land);
  if(girl&&plumage[gear]){
    const ribbon=gold?'ffce3c':'f42658';
    pose(-.382,1.134,.546,.264,.539,.25,hair);
    pose(-.412,1.115,.657,.118,.315,.046,shine);
    for(const s of [-1,1])pose(-.489+s*.079,1.641,.326,.119,.207,.537,ribbon,1.13);
    pose(-.484,1.679,.356,.133,.138,.607,'fff8d1',1.21);
  }
  for(const side of [-1,1]){
    const leg=side*(move*.74*(1-wind)+wind*(.49+kick))-.44*land;
    joint(.495,0,leg);
    pose(.135*side,.235,0,.234,.259,.267,pants,1.14);
    if(id==='emilio'&&!full)pose(.245*side,.289,0,.082,.124,.177,gold?trim:'735041');
    // La rodilla sólo deforma la pose. La suela nunca define el contacto.
    const knee=.285-.203*Math.cos(leg)+.203;
    const footZ=-.203*Math.sin(leg);
    joint(knee,footZ,leg+.42*wind+.76*land+.24*Math.abs(move));
    pose(.135*side,knee-.155,footZ,.24,.177,.273,skirt||column>=6?ivory:pants,1.14);
    pose(.135*side,knee-.246,footZ-.041,.246,.127,.346,sole,1.1);
    pose(.135*side,knee-.29,footZ-.043,.252,.056,.352,gold?'a9621c':teacher?ivory:column>=4?'75869b':ink,1.1);
    if(teacher)pose(.135*side,knee-.156,footZ-.175,.153,.026,.067,ivory);
    if(gear==='penguin'||gear==='owl'){
      const skate=gear==='penguin'?land*.14:0;
      pose((.139+skate)*side,knee-.26,footZ-.082,.267,.154,.451,'ff9727',1.12);
      pose((.139+skate)*side,knee-.284,footZ-.122,.263,.056,.435,gold?'ffdf45':'ee6b24',1.13);
      continue;
    }
    const cheer=a.celebrate||a.finish;
    const lift=cheer?2.135+Math.sin(t*4.03+side*.39)*.233:.08+wind*1.37+land*.26;
    joint(.968,0,-side*move*.69*(1-wind)+.11+wind*.32,side*lift,side*.37);
    pose(.37*side,.703,0,.181,.316,.318,sleeve,1.14);
    pose(.37*side,.655,0,.188,.082,.327,noel?gold?'ffdc43':ivory:column>=4&&!gold?pants:gold?trim:sleeve,1.1);
    pose(.37*side,.486,0,.164,.183,.195,skin,skinLight);
  }
}

const plumage={
  frog:['62d776','2e9771','c5ff9e'],owl:['c4784b','763b47','ffd9a7'],
  penguin:['203260','101f46','fff5d5'],axolotl:['ff9cc8','de4383','ffd2dd'],
  dragon:['41c9b6','277b9e','b9ed83']
};
function glasses(pose,x,y,z,k,detail){
  pose(x,y-.128*k,z,.292*k,.274*k,.051*k,ink);
  pose(x,y-.168*k,z,.199*k,.352*k,.053*k,ink);
  pose(x,y-.087*k,z,.364*k,.197*k,.054*k,ink);
  pose(x,y-.092*k,z-.033*k,.248*k,.196*k,.028*k,ivory,1.16);
  pose(x,y-.133*k,z-.034*k,.17*k,.274*k,.026*k,ivory,1.16);
  if(detail){
    pose(x,y-.061*k,z-.05*k,.11*k,.146*k,.04*k,ink);
    pose(x-.023*k,y+.018*k,z-.071*k,.048*k,.055*k,.021*k,ivory,1.25);
  }
}
function outfit(pose,joint,gear,gold,t,d,wind,move,land){
  if(!gear)return;
  if(gear==='stars'){
    for(const sign of [-1,1]){
      const x=sign*.156;
      pose(x,1.221,-.37,.239,.18,.044,'253572');
      for(const [u,v,l] of [[0,3,.065],[-2,1,.075],[2,1,.075],[0,0,.068],[-1,-2,.07],[1,-2,.07]]){
        pose(x+u*.055,1.284+v*.043,-.391,l,.078,.044,'ffce31',1.2);
      }
      pose(sign*.283,1.32,-.18,.047,.041,.46,'ffc930',1.19);
    }
    pose(0,1.298,-.403,.109,.045,.03,'ffbd34');
    return;
  }
  if(gear==='rocket'){
    for(const s of [-1,1]){
      pose(.158*s,.5,.369,.189,.51,.28,'dfeeff',1.12);
      pose(.158*s,.968,.369,.169,.161,.25,'fb4053');
      pose(.158*s,1.116,.369,.097,.071,.11,'fb4053');
      pose(.158*s,.479,.369,.203,.109,.294,'33508a');
      pose(.158*s,.717,.512,.163,.103,.031,'16b9e2',1.21);
      if(wind||Math.abs(move)>.1){
        const len=.095+wind*.21+.061*Math.sin(t*39);
        pose(.158*s,.464-len,.369,.099,len,.181,'ff9b23',1.18);
        pose(.158*s,.464-len*.67,.404,.073,len*.68,.161,'fff17e');
      }
    }
    return;
  }
  if(!plumage[gear])return;
  const [coat,deep,light]=plumage[gear],piping=gold?'ffd544':deep;
  const frog=gear==='frog',owl=gear==='owl',penguin=gear==='penguin';
  // Capucha hueca. Deja descubierta la cara del avatar escolar.
  pose(0,1.553,.008,.972,.421,.943,coat,1.06);
  pose(0,1.955,.008,.784,.102,.765,coat,1.12);
  pose(0,1.025,.446,.885,.615,.205,coat);
  pose(0,1.539,0,.954,.06,.982,piping,1.13);
  for(const s of [-1,1]){
    pose(s*.413,1.064,.026,.156,.542,.792,coat);
    pose(s*.375,1.097,-.373,.074,.443,.112,light,1.12);
    if(frog){
      pose(s*.297,1.879,-.17,.291,.327,.471,coat);
      pose(s*.297,1.934,-.412,.204,.212,.058,ivory,1.15);
      pose(s*.297,1.956,-.446,.114,.153,.043,ink);
    }else if(owl){
      glasses(pose,s*.217,1.812,-.485,1,d<18);
      pose(s*.272,1.956,-.477,.309,.068,.099,deep);
      pose(s*.388,2.008,-.332,.152,.122,.28,deep);
    }else{
      const eye=penguin?ivory:deep;
      pose(s*.25,1.733,-.472,.164,.183,.066,eye);
      pose(s*.245,1.747,-.505,.086,.126,.047,ink);
      pose(s*.244,1.828,-.529,.038,.047,.022,ivory,1.23);
    }
    if(gear==='axolotl'){
      for(let j=-1;j<=1;j++){
        const y=1.512+j*.226+.058*Math.sin(t*7+s*2+j);
        pose(s*.533,y,0,.212,.124,.268,deep,1.12);
        pose(s*.676,y+j*.084,0,.142,.17,.209,'fa548c');
        pose(s*.784,y+j*.144,0,.105,.096,.155,'ffd7ec');
      }
    }
    if(gear==='dragon'){
      pose(s*.367,1.918,.185,.153,.269,.208,'fff2c8');
      pose(s*.367,2.168,.256,.104,.113,.113,'ffbc48');
    }
  }
  if(frog){
    pose(0,1.719,-.478,.26,.037,.054,deep);
    for(const s of [-1,1])pose(s*.326,1.705,-.482,.13,.054,.041,'ff84a1');
    return;
  }
  if(owl||penguin){
    if(owl)pose(0,1.817,-.493,.146,.045,.06,ink);
    pose(0,1.641,-.522,penguin?.32:.175,.105,.171,'ff9427',1.12);
    pose(0,1.592,-.492,penguin?.21:.085,.068,.118,'ff6f30',1.1);
  }
  pose(0,.349,0,.721,.686,.609,coat,1.04);
  pose(0,.406,-.296,.526,.521,.082,light,1.13);
  pose(0,.501,-.298,.61,.321,.088,light,1.09);
  pose(0,.326,.014,.686,.074,.605,piping,1.12);
  pose(0,.944,.015,.857,.111,.773,gold?'ffda41':penguin?'ff505c':deep,1.15);
  if(penguin)pose(.216,.697,-.33,.138,.314,.121,gold?'ffd547':'ff505c');
  if(owl){
    for(const s of [-1,1]){
      pose(s*.093,.646,-.353,.094,.065,.039,'e7a06c');
      pose(s*.158,.726,-.354,.075,.06,.039,'e7a06c');
    }
  }
  if(gear==='dragon'){
    for(let i=0;i<4;i++)pose(0,.423+i*.35,.55,.107,.113,.243,'ffb32f');
  }
  for(const s of [-1,1]){
    const flap=owl?.46+wind*(.97+.55*Math.sin(t*21)):penguin?.38+land*.85+wind*.84:.55+wind*.8;
    joint(.946,.05,.065+move*s*.2,s*flap,.367*s);
    const wing=gear==='dragon';
    pose(.398*s,.49,wing?.297:0,.208,.49,.454,coat,1.1);
    pose(.398*s,.396,wing?.415:.023,.195,.191,.367,piping,1.1);
    if(wing){
      for(let j=1;j<=4;j++)pose((.381+j*.12)*s,.521+j*.049,.367,.139,.69-.117*j,.139,j%2?light:deep,1.14);
    }
  }
  joint(0,0,0);
}
// Los acompañantes son modelos propios. Siguen al alumno sin dejar rastro.
export function companion(box,x,y,z,gear,t,scale=1,yaw=Math.PI){
  const owl=gear==='owl',base=owl?'bf6a47':'223464',wing=owl?'864446':'142144';
  const rot={x,y,z,c:Math.cos(yaw),s:Math.sin(yaw),a:0,b:0,cp:1,sp:0};
  const pose=(x,y,z,w,h,d,c,l=1)=>box((x-w/2)*scale,y*scale,(z-d/2)*scale,w*scale,h*scale,d*scale,c,l,0,rot);
  pose(0,0,0,.84,.78,.66,base,1.08);pose(0,.077,-.306,.701,.563,.106,ivory,1.14);
  for(const s of [-1,1]){
    if(owl){
      pose(s*.316,.754,0,.17,.12,.435,wing);
      glasses(pose,s*.203,.499,-.372,.98,true);
      pose(s*.254,.72,-.32,.298,.078,.139,wing);
    }else{
      pose(s*.172,.423,-.366,.083,.127,.042,ink);
      pose(s*.158,.488,-.392,.041,.051,.027,ivory,1.24);
    }
    pose(s*.179,-.076,-.085,.201,.119,.307,'ffae36');
    pose(s*.295,.254,-.358,.097,.055,.037,'ff9984',1.17);
  }
  pose(0,.295,-.389,.161,.102,.14,'ff982f',1.23);
  for(const s of [-1,1]){
    const a=s*(.66+.61*Math.sin(11*t));
    rot.pivot=s*.418*scale;rot.a=.596*scale;rot.roll=a;rot.sr=Math.sin(a);rot.cr=Math.cos(a);
    pose(s*.446,.145,0,.134,.457,.369,wing);
  }
}
