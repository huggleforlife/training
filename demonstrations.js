// Uses the Canvas model's axes: forward, up, left.
window.TrainingDemonstrations = (() => {
  const P = TrainingPoses;
  const demos = Object.create(null);
  const standing = P.frame('squat',0);
  const back = P.frame('bridge',0);
  const hinge = P.frame('hinge',1);
  const width = .159;
  const sideSign = i => i ? -1 : 1;
  const neutralAxis = [0,0,1];
  const forwardAxis = [1,0,0];
  const supineFeet = [[.059,-.026,0],[.059,-.026,0]];
  const withPose = (frame,options = {}) => ({frame,...options});
  const floor = (frame,options = {}) => withPose(frame,{floor:true,footOffsets:supineFeet,...options});
  const weight = (center,axis=neutralAxis) => ({center,axis});
  const radians = degrees => degrees * Math.PI / 180;
  const ease = t => (1 - Math.cos(Math.PI * Math.max(0,Math.min(1,t)))) / 2;
  const xyz = p => [p[0],p[1],p[2] ?? 0];
  const add = (a,b) => a.map((x,i)=>x+b[i]);
  const sub = (a,b) => a.map((x,i)=>x-b[i]);
  const scale = (a,k) => a.map(x=>x*k);
  const dot = (a,b) => a.reduce((sum,x,i)=>sum+x*b[i],0);
  const unit = a => scale(a,1/Math.hypot(...a));

  function dynamic(id,labels,pose,{seconds=4,turn=.46,hold=0} = {}) {
    const peakTime = (seconds-hold)*turn;
    demos[id] = {
      kind:'motion',labels,pose,seconds,hold,peakTime,
      sample(time) {
        const timeInCycle = ((time % seconds) + seconds) % seconds;
        const progress = timeInCycle <= peakTime ? ease(timeInCycle / peakTime) :
          ease((seconds - timeInCycle) / (seconds - peakTime - hold));
        return pose(progress);
      },
    };
  }
  function frames(id,poseId,labels,{hold=false,note='Эскиз техники'} = {}) {
    demos[id] = {kind:hold ? 'hold' : 'frames',poseId,labels,note};
  }
  function hold(id,pose) {
    demos[id] = {kind:'hold',labels:['Удержание'],pose};
  }

  // Two-link leg in the sagittal plane with a fixed hip and the requested ankle.
  // The chosen intersection keeps the knee on the raised/forward side.
  function leg(hip,ankle,thigh,shin) {
    const dx = ankle[0] - hip[0], dy = ankle[1] - hip[1];
    const distance = Math.hypot(dx,dy);
    const along = (thigh**2 - shin**2 + distance**2) / (2 * distance);
    const offset = Math.sqrt(thigh**2 - along**2);
    const knee = [hip[0] + (along * dx - offset * dy) / distance,
      hip[1] + (along * dy + offset * dx) / distance,ankle[2]];
    return [knee,ankle];
  }
  function arm(shoulder,hand,bend,upper=.255,forearm=.25) {
    const delta = sub(hand,shoulder), distance = Math.hypot(...delta);
    const axis = unit(delta);
    const side = unit(sub(bend,scale(axis,dot(bend,axis))));
    const along = (upper**2 - forearm**2 + distance**2) / (2 * distance);
    const elbow = add(add(shoulder,scale(axis,along)),scale(side,Math.sqrt(upper**2-along**2)));
    return [elbow,hand];
  }

  function crunch(t,loaded) {
    const angle = radians(28) * t;
    const rotate = (x,y,z=0) => [
      .02 + x*Math.cos(angle) + y*Math.sin(angle),
      .12 - x*Math.sin(angle) + y*Math.cos(angle),z,
    ];
    const a = rotate(-.21,.16,.062), b = rotate(-.21,.16,-.062);
    const frame = {...back,0:rotate(-.62,0),1:rotate(-.46,0),
      3:[rotate(-.24,.07,.29),a],4:[rotate(-.24,.07,-.29),b]};
    return floor(frame,{weights:loaded ? [weight(rotate(-.245,.19),neutralAxis)] : []});
  }

  function reverseCrunch(t) {
    const angle = radians(18) * t;
    const pivot = [-.30,.12];
    const rotate = (x,y,z=0) => [pivot[0]+x*Math.cos(angle)-y*Math.sin(angle),
      pivot[1]+x*Math.sin(angle)+y*Math.cos(angle),z];
    return floor({...back,2:rotate(.32,0),
      3:[[-.19,.068,.23],[.025,.055,.23]],4:[[-.19,.068,-.23],[.025,.055,-.23]],
      5:[rotate(.32,.39,.11),rotate(.68,.39,.11)],6:[rotate(.32,.39,-.11),rotate(.68,.39,-.11)]});
  }

  function heelSlide(t) {
    const ankle = [.50 + .245*t,.064,.11];
    const other = [.50,.064,-.11];
    return floor({...back,
      3:[[-.20,.068,.23],[.025,.055,.23]],4:[[-.20,.068,-.23],[.025,.055,-.23]],
      5:leg([.02,.12,.11],ankle,.385,.388),6:leg([.02,.12,-.11],other,.385,.388)});
  }
  function heelTap(t) {
    const angle = radians(50.83) * t;
    const knee = [.02+.39*Math.sin(angle),.12+.39*Math.cos(angle),.11];
    const heel = [knee[0]+.39*Math.cos(angle),knee[1]-.39*Math.sin(angle),.11];
    return floor({...P.frame('bug',0),5:[knee,heel]});
  }

  function bridge(t,variant) {
    const single = variant==='single';
    const angle = radians(31) * t;
    const hip = [-.44 + .46*Math.cos(angle),.12 + .46*Math.sin(angle),0];
    const reach = variant==='heels' ? .655 : .53;
    const left = [reach,.064,.11], right = [reach,.064,-.11];
    const bar = [hip[0]-.076,hip[1]+.115,0];
    const arms = variant==='load' ? {
      3:arm([-.44,.105,width],add(bar,[0,0,.086]),[0,-.4,1]),
      4:arm([-.44,.105,-width],add(bar,[0,0,-.086]),[0,-.4,-1]),
    } : {3:[[-.2,.068,.23],[.025,.055,.23]],4:[[-.2,.068,-.23],[.025,.055,-.23]]};
    return floor({...back,2:hip,...arms,
      5:leg([hip[0],hip[1],.11],left,.39,.39),
      6:single ? [[hip[0],hip[1]+.39,-.11],[hip[0]+.39,hip[1]+.39,-.11]] :
        leg([hip[0],hip[1],-.11],right,.39,.39)},
    {weights:variant==='load' ? [weight(bar)] : [],footAngles:variant==='heels' ? [.21,.21] : null,
      footOffsets:variant==='heels' ? [[.057,-.019,0],[.057,-.019,0]] : supineFeet});
  }

  function split(t,loaded) {
    const hip = [-.055-.02*t,.821-.245*t,0], shoulder = [hip[0]+.055+.06*t,hip[1]+.438,0];
    const left = [.32,.064,.115], right = [-.44,.15,-.115];
    const frame = [[shoulder[0]+.03,shoulder[1]+.18],shoulder,hip,
      ...[1,-1].map(s => loaded ?
        [[shoulder[0]+.075,shoulder[1]-.23,s*.235],[shoulder[0]+.155,shoulder[1]-.065,s*.075]] :
        [[shoulder[0],shoulder[1]-.245,s*.19],[shoulder[0]+.035,shoulder[1]-.485,s*.19]]),
      leg([hip[0],hip[1],.115],left,.435,.42),
      leg([hip[0],hip[1],-.115],right,.435,.42)];
    return withPose(frame,{view:loaded ? .72 : undefined,footOffsets:[supineFeet[0],[.065,-.06,0]],footAngles:[0,-.70],
      weights:loaded ? [weight([shoulder[0]+.155,shoulder[1]-.065,0])] : []});
  }
  function supportedSplit(t) {
    const model = split(t,false);
    const shoulder = xyz(model.frame[1]), hand = [.13,1.02,.472];
    model.frame[3] = arm(add(shoulder,[0,0,width]),hand,[0,-1,.3]);
    return {...model,equipment:'rail',view:.60};
  }

  function kickstand(t) {
    const angle = radians(52*t);
    const hip = [-.166*t,.849-.03*t,0], axis = [Math.sin(angle),Math.cos(angle),0];
    const shoulder = add(hip,scale(axis,.44)), head = add(shoulder,scale(axis,.18));
    const bar = [shoulder[0]+.034,shoulder[1]-.478,0];
    const arms = [1,-1].map(s=>arm(add(shoulder,[0,0,s*width]),add(bar,[0,0,s*.088]),[-1,0,s]));
    return withPose([head,shoulder,hip,...arms,
      leg(add(hip,[0,0,.11]),[.082,.064,.11],.412,.412),
      leg(add(hip,[0,0,-.11]),[-.286,.15,-.11],.412,.412)],
    {view:.52,footOffsets:[supineFeet[0],[.065,-.06,0]],footAngles:[0,-.70],weights:[weight(bar)]});
  }

  function calfRaise(t,single) {
    const angle = radians(43*t), cos = Math.cos(angle), sin = Math.sin(angle);
    const bodyX = single ? .19 : 0;
    const centerX = bodyX + .16-.11*cos;
    const centerY = Math.hypot(.116*sin,.037*cos);
    const ankle = [centerX-.054*cos,centerY+.054*sin+.027,.11];
    const delta = [ankle[0]+.004,ankle[1]-.064,0];
    const move = p => add(xyz(p),delta);
    const frame = [move(standing[0]),move(standing[1]),move(standing[2]),
      standing[3].map(move),standing[4].map(move),
      [move(standing[5][0]),ankle],[move(standing[6][0]),[ankle[0],ankle[1],-.11]]];
    if (single) {
      frame[4] = arm(add(frame[1],[0,0,-width]),[.652,1.22,-.18],[0,-1,0]);
      frame[6] = [move([.018,.485,-.11]),move([-.234,.212,-.11])];
    }
    return withPose(frame,{equipment:single ? 'wall' : undefined,view:single ? -.18 : -.38,
      footAngles:[-angle,single ? -.23 : -angle],
      footOffsets:[[centerX-ankle[0],centerY-ankle[1],0],single ?
        [.054,-.026,0] : [centerX-ankle[0],centerY-ankle[1],0]],
      center:single ? [.27,.84,0] : undefined});
  }

  function curl(t,neutral) {
    const bend = radians(11 + 127*t);
    const arms = [1,-1].map(s => [[0,1.04,s*.205],[.25*Math.sin(bend),1.04-.25*Math.cos(bend),s*.205]]);
    const axis = neutral ? [Math.cos(bend),Math.sin(bend),0] : neutralAxis;
    return withPose({...standing,3:arms[0],4:arms[1]},{weights:arms.map(([,hand])=>weight(hand,axis))});
  }

  function overhead(t,single) {
    const elevation = radians(-29 + 114*t);
    const arms = [1,-1].map((s,i) => {
      if (single && i===1) return standing[4];
      const reach = .26*Math.cos(elevation);
      const elbow = [reach*.43,1.29+.26*Math.sin(elevation),s*(width+reach*.903)];
      return [elbow,[elbow[0],elbow[1]+.25,elbow[2]]];
    });
    return withPose({...standing,3:arms[0],4:arms[1]},
      {weights:arms.slice(0,single ? 1 : 2).map(([,hand])=>weight(hand)),center:[0,.95,0]});
  }

  function press(t,narrow) {
    const angle = radians(94 - 94*t);
    const arms = [1,-1].map(s => {
      const reach = .25*Math.sin(angle);
      const elbow = [-.44+reach*(narrow ? .94 : .70),.111+.25*Math.cos(angle),s*(width+reach*(narrow ? .342 : .714))];
      return [elbow,[elbow[0],elbow[1]+.246,elbow[2]]];
    });
    return floor({...back,3:arms[0],4:arms[1]},{view:.72,weights:arms.map(([,hand])=>weight(hand,forwardAxis))});
  }

  function row(t,variant) {
    const braced = variant !== 'pair';
    const shoulder = braced ? [.18,.872,0] : xyz(hinge[1]);
    const angle = radians(5+79*t);
    const arms = [1,-1].map(s => {
      const elbow = [shoulder[0]-.246*Math.sin(angle),shoulder[1]-.246*Math.cos(angle),s*.176];
      return [elbow,[elbow[0]+.032,elbow[1]-.243,elbow[2]]];
    });
    const frame = {...hinge,1:shoulder,3:arms[0],4:arms[1]};
    if (braced) {
      frame[0]=[.342,.956];
      frame[2]=[-.21,.690];
      frame[5]=leg([-.21,.690,.115],[-.44,.14,.115],.44,.42);
      frame[6]=leg([-.21,.690,-.115],[.34,.064,-.115],.44,.42);
      const knee = frame[6][0];
      const support = [knee[0]-.045,knee[1]+.07,-.115];
      frame[4] = variant === 'forearm' ?
        [[support[0]-.095,support[1],-.163],[support[0]+.145,support[1],-.063]] :
        [[support[0]-.16,support[1]+.156,-.177],support];
    }
    return withPose(frame,{view:braced ? 2.48 : -.85,footOffsets:braced ? [[.063,-.075,0],supineFeet[1]] : null,
      weights:arms.slice(0,braced ? 1 : 2).map(([,hand])=>weight(hand,forwardAxis))});
  }

  function selfRow(t) {
    const shoulder = [0,1.29,width];
    const angle = radians(35-70*t), forearmAngle = radians(45+30*t);
    const elbow = add(shoulder,[.25*Math.sin(angle),-.25*Math.cos(angle),0]);
    const forearm = [.245*Math.sin(forearmAngle),-.245*Math.cos(forearmAngle),0];
    const hand = add(elbow,forearm), contact = add(elbow,scale(forearm,.58));
    return withPose({...standing,3:[elbow,hand],4:arm([0,1.29,-width],contact,[0,-1,0])});
  }

  function selfCurl(t) {
    const elbow = [0,1.05,.184], bend = radians(12+123*t);
    const forearm = [.25*Math.sin(bend),-.25*Math.cos(bend),0];
    const hand = add(elbow,forearm), contact = add(elbow,scale(forearm,.45));
    return withPose({...standing,3:[elbow,hand],4:arm([0,1.29,-width],contact,[0,-1,0])});
  }

  function closePush(t,kneeling) {
    const angle = radians(kneeling ? 29-22*t : 22-16*t);
    const base = kneeling ? [-.16,.071] : [-.62,.078];
    const at = (length,z=0) => [base[0]+length*Math.cos(angle),base[1]+length*Math.sin(angle),z];
    const hipAt = kneeling ? .405 : .775, shoulderAt = hipAt+.438;
    const hip = at(hipAt), shoulder = at(shoulderAt);
    const arms = [1,-1].map(s => arm(add(shoulder,[0,0,s*width]),[kneeling ? .59 : .515,.063,s*.126],[-1,0,0]));
    const legs = [1,-1].map(s => kneeling ? [at(0,s*.11),[-.50,.074,s*.11]] : [at(.386,s*.11),at(0,s*.11)]);
    return floor([at(shoulderAt+.18),shoulder,hip,...arms,...legs],
      {view:-.24,tilt:.29,footOffsets:[[-.050,-.015,0],[-.050,-.015,0]]});
  }

  function pike(t,kneeling) {
    const angle = radians(kneeling ? 96-23*t : 0);
    const hip = kneeling ? [-.15+.42*Math.cos(angle),.068+.42*Math.sin(angle),0] :
      [-.18+.155*t,.665-.10*t,0];
    const tilt = radians(kneeling ? -3-24*t : -27-13*t);
    const axis = [Math.cos(tilt),Math.sin(tilt),0];
    const shoulder = add(hip,scale(axis,.445)), head = add(shoulder,scale(axis,.172));
    const arms = [1,-1].map(s=>arm(add(shoulder,[0,0,s*width]),[kneeling ? .53 : .47,.065,s*.21],[-.65,0,s*.75]));
    const legs = [1,-1].map(s=>kneeling ? [[-.15,.068,s*.11],[-.52,.066,s*.11]] :
      leg(add(hip,[0,0,s*.11]),[-.64,.073,s*.11],.405,.402));
    return floor([head,shoulder,hip,...arms,...legs],{view:-.32,tilt:.29,
      footOffsets:[[-.032,-.012,0],[-.032,-.012,0]]});
  }

  function kneeSide() {
    const frame = [[.625,.584],[.45,.475,0,0,90],[.02,.326],
      [[.502,.066,0],[.502,.06,-.235]],[[.28,.53,-.075],[.075,.445,-.022]],
      [[-.34,.074,0],[-.353,.072,.35]],[[-.34,.173,0],[-.353,.165,.35]]];
    return floor(frame,{view:-.58,footOffsets:[[0,-.015,.045],[0,-.015,.045]]});
  }

  function hollow() {
    const frame = {...crunch(.76,false).frame,3:[[-.17,.19,.205],[.055,.16,.205]],
      4:[[-.17,.19,-.205],[.055,.16,-.205]],
      5:[[.365,.298,.11],[.728,.156,.11]],6:[[.365,.298,-.11],[.728,.156,-.11]]};
    return floor(frame,{view:-.33});
  }

  dynamic('crunch',['Лопатки на полу','Скручивание'],t=>crunch(t,false));
  dynamic('db-crunch',['Гантель у груди','Скручивание'],t=>crunch(t,true));
  dynamic('reverse-crunch',['Колени над тазом','Таз приподнят'],reverseCrunch);
  dynamic('heel-slide',['Стопы на полу','Пятка скользит вперёд'],heelSlide);
  dynamic('heel-tap',['Колени над тазом','Пятка у пола'],heelTap);
  dynamic('bridge-db',['Гантель на тазу','Таз поднят'],t=>bridge(t,'load'),{hold:.7});
  dynamic('single-bridge',['Одна стопа на полу','Таз поднят'],t=>bridge(t,'single'));
  dynamic('long-bridge',['Пятки дальше от таза','Таз поднят'],t=>bridge(t,'heels'));
  dynamic('split',['Исходная разножка','Нижняя точка'],t=>split(t,false));
  dynamic('split-db',['Гантель у груди','Нижняя точка'],t=>split(t,true));
  dynamic('supported-split',['Рука на опоре','Нижняя точка'],supportedSplit);
  dynamic('kickstand-rdl',['Задняя стопа на носке','Таз отведён назад'],kickstand);
  dynamic('calf',['Стопы на полу','Пятки подняты'],t=>calfRaise(t,false),{hold:1});
  dynamic('single-calf',['Одна стопа на полу','Пятка поднята'],t=>calfRaise(t,true),{hold:1});
  dynamic('curl',['Руки внизу','Сгибание'],t=>curl(t,false));
  dynamic('hammer',['Ладони друг к другу','Сгибание'],t=>curl(t,true));
  dynamic('db-press',['Гантели у плеч','Жим вверх'],t=>overhead(t,false));
  dynamic('single-press',['Гантель у плеча','Жим вверх'],t=>overhead(t,true));
  dynamic('close-press',['Гантели над грудью','Локти у корпуса'],t=>press(1-t,true));
  dynamic('pause-floor-press',['Гантели над плечами','Пауза у пола'],t=>press(1-t,false),
    {seconds:5,turn:.65,hold:1});
  dynamic('db-row-two',['Гантели под плечами','Локти к поясу'],t=>row(t,'pair'));
  dynamic('braced-row',['Предплечье на бедре','Гантель у пояса'],t=>row(t,'forearm'));
  dynamic('db-row',['Ладонь на бедре','Гантель у пояса'],t=>row(t,'palm'));
  dynamic('self-row',['Обхват предплечья','Локоть у корпуса'],selfRow);
  dynamic('self-curl',['Рука у бока','Хват на предплечье'],selfCurl);
  dynamic('close-push',['Узкий упор','Локти вдоль корпуса'],t=>closePush(t,false));
  dynamic('close-knee',['Упор на коленях','Локти вдоль корпуса'],t=>closePush(t,true));
  dynamic('pike',['Таз поднят','Макушка над полом'],t=>pike(t,false));
  dynamic('pike-knee',['Колени на полу','Макушка над полом'],t=>pike(t,true));
  hold('knee-side',kneeSide);
  hold('hollow',hollow);
  hold('suitcase',()=>withPose(standing,{view:1.04,weights:[weight(standing[3][1],forwardAxis)]}));
  frames('hinge','hinge',['Стойка','Таз назад']);
  frames('band-row','band-row',['Руки внизу','Локти к поясу']);
  frames('prone-w','prone-w',['Руки у пола','Подъём рук']);
  frames('bird-dog','bird',['Опора на руки и колени','Противоположные рука и нога']);
  frames('reverse-plank','reverse-plank',['Подготовка','Удержание'],{hold:true});

  // 6.2 - Timelines with named stops. Manual frames and playback share a single pose function.
  const originalIds = new Set(Object.keys(demos));
  const pair = fn => [1,-1].map(fn);
  const mix = (a,b,t) => add(a,scale(sub(b,a),t));
  const wave = t => Math.sin(Math.PI*t);
  const shift = (p,x=0,y=0,z=0) => add(xyz(p),[x,y,z]);
  const shoulderAt = (p,s) => shift(p,0,0,s*width);
  const chain = (a,b,c,r,color) => [[a,b,r,color],[b,c,r,color]];
  function timeline(id,labels,times,seconds,at,note) {
    demos[id]={kind:'motion',labels,times,seconds,peakTime:times[1],note,
      pose:i=>at(times[i]),sample:time=>at(time%seconds)};
  }
  function alternate(id,labels,pose,period=4) {
    timeline(id,labels,[0,period/2,1.5*period],period*2,
      time=>pose(ease(2*Math.min(time%period,period-time%period)/period),time<period ? 1 : -1));
  }

  // Hands supported on the thigh. The second hand is blue.
  function fingers(mode,t,contact=-1) {
    const self=mode==='self', towel=mode==='towel', device=mode==='device';
    const rods=[[[-.82,.48,0],[-.26,.48,0],.092,'joint']];
    const ovals=[[[-.56,.226,0],[.39,.172,.31],'dark'],[[-.11,.48,0],[.191,.068,.186],'metal']];
    rods.push([[-.31,.24,0],[-.31,-.34,0],.139,'dark']);
    const frame=[];
    for (let i=0;i<4;i++) {
      const z=(1.5-i)*.084, root=[.015,.48,z];
      const curl=contact===i ? .84 : t;
      const angles=self ? [13+40*t,36+62*t,62+74*t] :
        towel || device ? [25+29*t,82+34*t,125+42*t] : [62*curl,145*curl,202*curl];
      const digit=[root];
      angles.forEach((angle,j)=>{
        const length=[.156,.109,.081][j]*[.96,1,.94,.8][i];
        digit.push(shift(digit[j],length*Math.cos(radians(angle)),length*Math.sin(radians(angle)),0));
      });
      frame.push(digit);
      if (self) {
        const pad=shift(digit[3],0,.055), knuckle=shift(pad,.127,.053);
        rods.push(...chain(pad,knuckle,[.417+digit[3][0]-.20,digit[3][1]+.172,z],.034,'blue'));
        ovals.push([pad,[.038,.029,.03],'blue']);
      }
    }
    const thumbBase=[-.215,.50,.092], thumbEnd=contact>=0 ? shift(frame[contact][3],-.044,.01,.012) :
      [-.037,.542+.107*t,.234-.106*t];
    rods.push(...chain(thumbBase,shift(mix(thumbBase,thumbEnd,.5),-.025,.01,.056),thumbEnd,.046,'metal'));
    if(self) {
      const p=shift(frame[1][3],.278,.18,-.042);
      ovals.push([p,[.16,.077,.179],'blue']);
      rods.push([shift(p,.114,.028),shift(p,.36,.19),.084,'blue'],
        ...chain(shift(p,0,0,.098),shift(p,-.04,-.075,.193),shift(p,-.14,-.111,.20),.042,'blue'));
      // Opposing force indicators beside the contact, outside the silhouette.
      for (const s of [1,-1]) {
        const end=[-.27,.825-s*.045,.255];
        rods.push([shift(end,0,-s*.121),end,.011,'lime']);
        for(const x of [-.035,.035]) rods.push([shift(end,x,-s*.044),end,.011,'lime']);
      }
    }
    if(towel) {
      const r=.092-.026*t;
      for(let j=-1;j<=1;j++) rods.push([[.019+j*r*.46,.576,-.242],[.019+j*r*.46,.576,.242],r,'cloth']);
    }
    if(device) {
      const pivot=[.025,.58,-.235];
      rods.push([pivot,[-.135,.569,.246],.031,'black'],[pivot,[.218-.141*t,.592,.246],.032,'lime']);
      for(let j=0;j<4;j++) ovals.push([shift(pivot,0,.016*j),[.048,.013,.046],'joint']);
    }
    return {detail:true,frame,rods,ovals,center:[0,self?.58:.48,0],zoom:self?.78:.97,view:self?-.32:mode==='touch'?.58:-.68,
      equipment:device?'gripper':towel?'towel':null,contact};
  }
  dynamic('self-grip',['Исходное положение','Сгибание с сопротивлением'],t=>fingers('self',t),{turn:.4});
  demos['self-grip'].note='Предплечье лежит на бедре. Синей кистью мягко сопротивляйся сгибанию пальцев. Медленно разожми пальцы и поменяй руки.';
  dynamic('grip-close',['Хват за рукоятки','Сжатие эспандера'],t=>fingers('device',t),{seconds:5,turn:.4});
  dynamic('finger-open',['Свободный кулак','Открытая ладонь'],t=>fingers('open',1-t));
  dynamic('towel-grip',['Полотенце в ладони','Мягкое сжатие'],t=>fingers('towel',t));
  // The last stop is the loop boundary, including the three-second gripper release.
  for (const [id,label] of Object.entries({
    'self-grip':'Возврат в исходное положение','grip-close':'Разжатие за 3 с',
    'finger-open':'Возврат в свободный кулак','towel-grip':'Ослабление хвата'
  })) {
    const d=demos[id];
    d.labels.push(label);
    d.times=[0,d.peakTime,d.seconds];
    d.pose=i=>d.sample(d.times[i]);
  }
  demos['grip-close'].note='Держи кисть прямо. Плавно сведи рукоятки и разожми кисть за три секунды.';
  demos['finger-open'].note='Выпрями пальцы, расслабь кисть и поменяй руку.';
  demos['towel-grip'].note='Легко сожми свёрнутое полотенце всей ладонью. Плавно ослабь хват.';
  // Discrete contacts avoid sweeping the thumb through the intermediate fingers.
  demos['thumb-touch']={kind:'frames',labels:['Ладонь раскрыта','Указательный','Средний','Безымянный','Мизинец','Раскрытие ладони'],
    pose:i=>fingers('touch',i>0&&i<5?.31:0,i>0&&i<5?i-1:-1)};

  demos['thumb-touch'].note='Касайся большим пальцем остальных по очереди, от указательного к мизинцу.';

  const restArms=pair(s=>[[-.20,.068,s*.23],[.025,.055,s*.23]]);
  const straight = (a,b) => [mix(a,b,.505),b];
  const box = (c,size,color='dark') => [c,size,color];
  const wallAt = x => box([x,.8,0],[.024,.8,.55]);
  const platform = (x,h,w=.43) => [box([x,h-.026,0],[.17,.026,w],'joint'),
    ...pair(s=>box([x,h/2-.026,s*(w-.06)],[.081,h/2-.026,.043]))];
  const downFeet = {footOffsets:pair(()=>[-.025,-.04,0]),footAngles:[-.47,-.47]};
  dynamic('incline-push',['Ладони на опоре','Грудь к опоре'],t=>{
    const a=radians(55-17*t);
    const at=(d,z=0)=>[-.52+d*Math.cos(a),.105+d*Math.sin(a),z];
    const sh=at(1.22);
    return withPose([at(1.4),sh,at(.78),
      ...pair(s=>arm(shoulderAt(sh,s),[.478,.716,.227*s],[-1,-.4,.52*s])),
      ...pair(s=>[at(.39,.11*s),at(0,.11*s)])],
      {...downFeet,equipment:'support',boxes:platform(.571,.675),view:-.38});
  });
  function high(t,side=0) {
    const sh=[.505,.545,0], hip=[.104,.391,0], wide=side!==0;
    const offsets=pair(s=>shoulderAt(sh,s));
    const arms=pair((s,i)=>{
      const hand=[.505,.042,.193*s];
      if(side!==s) return straight(offsets[i],hand);
      const target=mix(hand,[.54,.547,-.125*s],t);
      target[0]+=.144*wave(t);
      return arm(offsets[i],target,[-.5,-1,s*.48],.2546,.2496);
    });
    const delta=wide?0:.046*t;
    return floor([shift(sh,.17,.061+delta),shift(sh,0,delta),hip,...arms,
      ...pair(s=>[[-.26,.248,s*(wide?.174:.11)],[-.625,.105,s*(wide?.252:.11)]])],
      {...downFeet,shoulders:pair(s=>shoulderAt(sh,s)),view:wide?.94:-.48,tilt:wide?.31:.19,zoom:.65});
  }
  dynamic('push-plus',['Прямые локти','Лопатки врозь'],t=>high(t));
  alternate('taps',['Высокая планка','Касание левого плеча','Касание правого плеча'],(t,s)=>high(t,-s));
  alternate('wall-scap',['Упор в стену','Грудь к стене','Отталкивание ладонями'],(t,s)=>{
    const sh=[.098,1.26,0], travel=.046*t*s;
    return withPose({...standing,0:[.112+travel,1.44],1:shift(sh,travel),2:[.028,.837],
      ...limbs(3,pair(k=>straight(shoulderAt(sh,k),[.594,1.20,.168*k])))},
      {shoulders:pair(k=>shoulderAt(sh,k)),equipment:'wall',view:-.29});
  },3);
  function limbs(i,values) {return {[i]:values[0],[i+1]:values[1]};}
  hold('tuck',()=>floor({...hollow().frame,5:[[.106,.503,.11],[.481,.392,.11]],
    6:[[.106,.503,-.11],[.481,.392,-.11]]},{view:-.32}));
  dynamic('knee-raise',['Колени над тазом','Ноги ниже'],t=>{
    const a=radians(49*t);
    return floor({...back,3:restArms[0],4:restArms[1],...limbs(5,pair(s=>{
      const knee=[.02+.39*Math.sin(a),.12+.39*Math.cos(a),.11*s];
      return [knee,shift(knee,.39*Math.cos(a),-.39*Math.sin(a))];
    }))},{view:-.33});
  });
  timeline('bridge-march',['Таз на полу','Мост','Подъём левой стопы','Подъём правой стопы'],[0,1.5,2.75,5.25],8,time=>{
    const m=bridge(ease(Math.min(time,8-time)/1.5),'march');
    pair((s,i)=>{
      const lift=.085*ease(1-Math.abs(time-(i?5.25:2.75))/1.25);
      m.frame[5+i]=leg(shift(m.frame[2],0,0,.11*s),[.53,.064+lift,.11*s],.39,.39);
    });
    return {...m,view:.34,tilt:.23,zoom:.67};
  });

  function upright(p,angle=0) {
    const axis=[Math.sin(angle),Math.cos(angle),0], sh=add(p,scale(axis,.44));
    return [add(sh,scale(axis,.18)),sh,p];
  }
  const relaxed=sh=>pair(s=>[shift(sh,.012,-.248,s*.195),shift(sh,.026,-.49,s*.203)]);
  const folded=sh=>pair(s=>arm(shoulderAt(sh,s),shift(sh,.216,-.075,s*.048),[0,-1,s*.25]));
  const soles={footOffsets:supineFeet};
  alternate('reverse-lunge',['Стойка','Левая нога назад','Правая нога назад'],(t,side)=>{
    const step=ease(t/.54), sink=ease((t-.54)/.46);
    const body=upright([.167-.252*step,.87-.065*step-.274*sink,0],.13*sink);
    const legs=pair(s=>leg(body[2],[.18-(s===side?.704*step:0),
      .064+(s===side?.085*step+.086*wave(step):0),s*.114],.427,.418));
    return withPose([...body,...folded(body[1]),...legs],{view:-.44,
      footOffsets:pair(s=>s===side?[.059,-.026-.045*step,0]:supineFeet[0]),
      footAngles:pair(s=>s===side?-.69*step:0)});
  },5);
  function squatAt(t,chair=false) {
    const p=[-.012-(chair?.358:.218)*t,.847-(chair?.368:.322)*t,0];
    const body=upright(p,(chair?.76:.44)*t), sh=body[1];
    const bar=shift(sh,.195,-.083);
    const hands=pair(s=>arm(shoulderAt(sh,s),shift(bar,0,0,s*.061),[0,-1,s*.42]));
    return withPose([...body,...hands,...pair(s=>leg(p,[0,.064,s*(chair?.124:.176)],.403,.398))],
      {...soles,weights:[weight(bar)],view:.85});
  }
  dynamic('goblet',['Гантель у груди','Присед между стопами'],t=>squatAt(t));
  function againstWall(t) {
    const body=upright([-.178,.813-.065*t,0]);
    return withPose([...body,...relaxed(body[1]),...pair(s=>leg(body[2],[.096,.064,s*.12],.41,.4))],
      {...soles,equipment:'wall',boxes:[wallAt(-.32)],view:.47,center:[0,.8,0]});
  }
  hold('wall-seat',()=>againstWall(1));
  for(const id of ['db-single-rdl','staggered-hinge']) {
    const loaded=id==='db-single-rdl';
    dynamic(id,[loaded?'Гантель перед бедром':'Опора на переднюю ногу','Таз назад'],t=>{
      const m=kickstand(t), sh=m.frame[1], hand=shift(sh,.108-.085*t,-.483,.136);
      m.frame[3]=arm(shoulderAt(sh,1),hand,[-1,0,.4]);
      m.frame[4]=relaxed(sh)[1];
      if(!loaded) m.frame[3]=relaxed(sh)[0];
      return {...m,weights:loaded?[weight(hand)]:[],view:-.48};
    });
  }

  const chairBoxes=[...platform(-.478,.367,.326),box([-.63,.67,0],[.02,.31,.324]),wallAt(-.68)];
  dynamic('sit-stand',['На краю стула','Подъём со стула'],t=>{
    const stand=ease((t-.32)/.68), lean=ease(t/.32);
    const m=squatAt(1-stand,true), body=upright(m.frame[2],.76*lean*(1-stand));
    return withPose([...body,...folded(body[1]),m.frame[5],m.frame[6]],{...soles,boxes:chairBoxes,equipment:'support',view:.49});
  },{seconds:5});
  const kneeTo=(p,foot,bend=[1,0,0],l=.41)=>arm(p,foot,bend,l,l);
  function spread(t,side) {
    const body=upright([-.035-.15*t,.78-.162*t,.195*side*t],.36*t);
    const legs=pair(s=>kneeTo(shift(body[2],0,0,s*.097),[0,.064,s*.46],[1,0,.39*s],.425));
    return withPose([...body,...folded(body[1]),...legs],{...soles,view:1.28});
  }
  alternate('side-lunge',['Широкая стойка','Выпад вправо','Выпад влево'],(t,s)=>spread(t,-s));
  hold('middle-split-prep',()=>{
    const m=spread(.76,0), sh=m.frame[1];
    return {...m,frame:[...m.frame.slice(0,3),...pair(s=>arm(shoulderAt(sh,s),[.34,.916,.194*s],[0,-1,s*.5])),
      ...m.frame.slice(5)],equipment:'support',boxes:platform(.42,.875),view:-.78};
  });
  dynamic('toe-up',['Пятки на полу','Носки вверх'],t=>{
    const m=againstWall(0), a=.51*t;
    const center=[.039 + .116*Math.cos(a),Math.hypot(.116*Math.sin(a),.037*Math.cos(a)),0];
    return {...m,footAngles:[a,a],footOffsets:pair(()=>sub(center,[.096,.064,0]))};
  });
  dynamic('bent-calf',['Колени согнуты','Обе пятки вверх'],t=>{
    const m=calfRaise(t,false), foot=m.frame[5][1];
    const p=shift(foot,.003,.692,-.11), body=upright(p,.093), sh=body[1];
    const legs=pair(s=>leg(p,[foot[0],foot[1],s*.11],.407,.4));
    return {...m,frame:[...body,relaxed(sh)[0],arm(shoulderAt(sh,-1),[.486,1.14,-.24],[0,-1,0]),...legs],
      equipment:'wall',boxes:[wallAt(.566)],view:-.13};
  });
  function wallStride(t,stretch) {
    const body=upright([-.082+.108*t,.798-.061*t,0],.09+.078*t);
    const sh=body[1];
    const legs=pair(s=>leg(body[2],[s===1?.203:-.378,.064,.115*s],.429,.416));
    const arms=pair(s=>arm(shoulderAt(sh,s),[.466,1.185,s*.185],[0,-1,s*.36],.26,.256));
    return withPose([...body,...arms,...legs],{...soles,boxes:[wallAt(.55)],equipment:'wall',view:stretch?-.49:-.21});
  }
  dynamic('ankle-rock',['Пятка на полу','Колено к стене'],t=>wallStride(t,false));
  hold('leg-stretch',()=>{
    const m=wallStride(.85,true);
    m.frame[6]=leg(m.frame[2],[-.482,.064,-.115],.429,.416);
    return m;
  });
  dynamic('hip-active',['Руки на тазу','Прямая нога назад'],t=>{
    const a=.36*t, p=[-.01,.827,0], body=upright(p);
    const foot=[p[0]-.763*Math.sin(a),p[1]-.763*Math.cos(a),.11];
    return withPose([...body,...pair(s=>arm(shoulderAt(body[1],s),shift(p,0,.046,s*.15),[-1,0,s*.46])),
      straight(shift(p,0,0,.11),foot),leg(p,[0,.064,-.11],.39,.39)],{...soles,view:.48});
  });

  dynamic('db-shrug',['Гантели по бокам','Плечи вверх'],t=>{
    const sh=[0,1.29+.074*t,0], arms=relaxed(sh);
    return withPose({...standing,1:sh,...limbs(3,arms)},{view:1.09,weights:arms.map(a=>weight(a[1],forwardAxis))});
  });
  dynamic('band-curl',['Лента под стопами','Кисти к плечам'],t=>{
    const m=curl(t,false), feet=pair(s=>[.038,.012,s*.11]);
    return {...m,weights:[],equipment:'band',view:.77,rods:[[...feet,.011,'lime'],
      ...feet.map((f,i)=>[f,m.frame[i+3][1],.012,'lime'])]};
  });
  dynamic('kickback',['Локоть у бока','Разгибание назад'],t=>{
    const m=row(1,'palm'), elbow=m.frame[3][0], angle=1.46*t;
    const hand=shift(elbow,-.246*Math.sin(angle),-.246*Math.cos(angle));
    m.frame[3]=[elbow,hand];
    return {...m,view:.45,weights:[weight(hand)]};
  });
  for (const id of ['band-open','raise','reverse-fly','prone-t','prone-y']) {
    const prone=id.startsWith('prone'), bent=id==='reverse-fly', band=id==='band-open';
    const names={'band-open':['Лента перед грудью','Руки в стороны'],raise:['Руки вдоль тела','До уровня плеч'],
      'reverse-fly':['Наклон с гантелями','Руки в стороны'], 'prone-t':['Руки буквой Т','Подъём рук'],
      'prone-y':['Руки по диагонали','Подъём рук буквой Y']};
    dynamic(id,names[id],t=>{
      const base=prone?P.frame('prone-w',0):bent?hinge:standing;
      const arms=pair(s=>{
        const sh=shoulderAt(base[1],s), a=prone?-.13+.31*t:.075+1.414*t;
        const axis=prone?(id==='prone-y'?.72:0):band?Math.PI/2:bent?.24:0;
        function offset(angle,len) {
          const side=prone?Math.cos(axis)*Math.cos(angle):Math.sin(angle);
          return [len*Math.sin(axis)*Math.cos(angle),len*(prone?Math.sin(angle):-Math.cos(axis)*Math.cos(angle)),s*len*side];
        }
        const elbow=add(sh,offset(a,.25));
        return [elbow,add(elbow,offset(prone?a:a-.11,.244))];
      });
      const extras={view:prone?-.84:1.28,tilt:prone?.89:.22,
        weights:bent?arms.map(a=>weight(a[1],forwardAxis)):[],
        rods:band?[[arms[0][1],arms[1][1],.014,'lime']]:[],equipment:band?'band':null};
      return (prone?floor:withPose)({...base,...limbs(3,arms)},extras);
    });
  }
  hold('arch',()=>floor({...P.frame('prone-w',0),0:[.595,.251],1:[.429,.221],
    ...limbs(3,pair(s=>[[.20,.135,s*.208],[-.037,.091,s*.205]]))},{view:.22,tilt:.18,zoom:.67}));
  dynamic('wall-slide',['Спина у стены','Руки скользят вверх'],t=>{
    const m=againstWall(.21);
    // Keep the forearms against the wall throughout the slide.
    pair((s,i)=>{
      const a=-.28+.86*t, elbow=shift(m.frame[1],-.077,.244*Math.sin(a),s*(width+.244*Math.cos(a)));
      m.frame[3+i]=[elbow,shift(elbow,-.012,.245,-.044*s)];
    });
    return {...m,view:1.18,center:[0,.90,0],zoom:.47};
  });

  const parallettes=pair(s=>[
    box([0,.146,s*.231],[.212,.017,.021],'joint'),
    ...[-.166,.166].map(x=>box([x,.071,s*.231],[.028,.071,.085]))
  ]).flat();
  function seated(t,tuck=false) {
    const p=[0,.119+.094*t,0], sh=shift(p,0,.427+.032*t);
    const arms=pair(s=>arm(shoulderAt(sh,s),[0,.175,s*.231],[-1,0,s*.41]));
    const legs=pair(s=>leg(p,[tuck?.395:.506,.064+(tuck?.061:0),s*.109],.39,.385));
    return floor([shift(sh,0,.18),sh,p,...arms,...legs],{boxes:parallettes,equipment:'parallettes',view:.68,zoom:.73,center:[.20,.46,0]});
  }
  dynamic('parallette-shift',['Хват за ручки','Таз приподнят'],t=>seated(t));
  hold('tuck-support',()=>seated(1,true));
  alternate('seated-compression',['Пятки на полу','Левая пятка вверх','Правая пятка вверх'],(t,side)=>{
    const p=[0,.12,0], body=upright(p);
    return floor([...body,...pair(s=>arm(shoulderAt(body[1],s),[.095,.06,s*.213],[-1,0,0],.264,.26)),
      ...pair(s=>straight(shift(p,0,0,s*.11),[.775,.064+(s===side?.069*t:0),s*.11]))],
      {view:.52,zoom:.7,center:[.26,.42,0]});
  });
  dynamic('sock-row',['Полотенце на стопах','Тяга к поясу'],t=>{
    const p=[-.386,.126,0], body=upright(p,.148), sh=body[1];
    const arms=pair(s=>arm(shoulderAt(sh,s),shift(sh,.354-.224*t,-.313,.184*s),[-1,0,s*.24]));
    const legs=pair(s=>leg(p,[.36-.203*t,.089,.111*s],.39,.39));
    const wrap=legs.map(([,a])=>shift(a,.065,.044));
    return floor([...body,...arms,...legs],{view:.64,equipment:'towel',footOffsets:pair(()=>[.022,.052,0]),
      footAngles:[1.28,1.28],rods:[[...wrap,.026,'cloth'],...wrap.map((a,i)=>[a,arms[i][1],.022,'cloth'])],
      center:[0,.413,0],zoom:.72});
  });
  function hanging(t,assist) {
    const bar=assist?1.713:1.817, sh=[0,bar-.484+.383*t,0], p=shift(sh,0,-.441);
    const arms=pair(s=>arm(shoulderAt(sh,s),[.038,bar,s*.216],[0,-1,s*.92]));
    const legs=pair(s=>assist?leg(p,[.049,.064,s*.11],.399,.398):
      [shift(p,.034,-.389,.11*s),shift(p,-.164,-.713,.11*s)]);
    return withPose([shift(sh,-.061,.177),sh,p,...arms,...legs],
      {...soles,equipment:'bar',rods:[[[.038,bar,-.59],[.038,bar,.59],.024,'joint']],
        center:[0,.966,0],zoom:.446,view:1.05});
  }
  hold('bar-assist',()=>hanging(0,true));
  dynamic('pullup',['Хват сверху','Подтягивание'],t=>hanging(t,false),{seconds:5});
  dynamic('pike-lean',['Таз поднят','Грудь вперёд'],t=>{
    const angle=.83+.30*t, sh=[.505-.5*Math.cos(angle),.041+.5*Math.sin(angle),0];
    const foot=[-.596,.105,0];
    // Solve the hip between rigid torso and the effective length of both bent legs.
    const hip=arm(sh,foot,[0,1,0],.444,.76)[0];
    return floor([add(sh,scale(unit(sub(sh,hip)),.176)),sh,hip,
      ...pair(s=>straight(shoulderAt(sh,s),[.505,.041,.159*s])),
      ...pair(s=>leg(hip,shift(foot,0,0,.11*s),.401,.393))],{...downFeet,view:-.32,zoom:.62});
  });

  for(const [id,delta] of [['neck-front',[.148,.04,0]],['neck-back',[-.146,.036,0]],['neck-side',[0,.024,.126]]]) {
    hold(id,()=>{
      const body=upright([-.338,.479,0]), sh=body[1];
      const hand=add(body[0],delta);
      return withPose([...body,arm(shoulderAt(sh,1),hand,[.44,-.54,1]),
        arm(shoulderAt(sh,-1),[-.047,.526,-.144],[0,-1,-.3]),
        ...pair(s=>leg(body[2],[.042,.064,s*.126],.394,.407))],
        {...soles,boxes:chairBoxes,center:[-.27,.737,0],zoom:.62,view:id==='neck-side'?.81:.31});
    });
  }
  function raisedThigh(t,stretch) {
    const a=stretch?1.87:1.54, b=stretch?1.38:1.224*t;
    const knee=[.02+.39*Math.cos(a),.12+.39*Math.sin(a),.11];
    const grip=mix([.02,.12,.11],knee,.7);
    const arms=pair(s=>arm([-.44,.105,s*width],shift(grip,-.061,-.03,s*.06),[0,-1,s*.41],.271,.266));
    return floor({...back,...limbs(3,arms),5:[knee,shift(knee,.386*Math.cos(b),.386*Math.sin(b))]},
      {view:.41,tilt:.24,zoom:.64,center:[0,.421,0]});
  }
  dynamic('ham-active',['Бедро на весу','Разгибание колена'],t=>raisedThigh(t,false));
  hold('ham-stretch',()=>raisedThigh(1,true));
  function halfKneel(long) {
    const p=[-.052,.446,0], body=upright(p,long?.36:0), sh=body[1];
    const arms=long?pair(s=>arm(shoulderAt(sh,s),[.38,.627,s*.238],[0,-1,s*.25])):relaxed(sh);
    return floor([...body,...arms,leg(p,[long?.626:.338,.064,.11],.406,.402),
      [[-.202,.069,-.11],[-.602,.066,-.11]]],
      {view:long?-.28:.37,zoom:.66,center:[0,.536,0],footOffsets:[supineFeet[0],[-.039,-.026,0]],
        footAngles:[long?.29:0,0],...(long?{footOffsets:[[.059,-.015,0],[-.039,-.026,0]]}:{}),boxes:long?platform(.441,.586):[],equipment:long?'support':null});
  }
  hold('hip-flexor',()=>halfKneel(false));
  hold('front-split-prep',()=>halfKneel(true));
  hold('adductor-stretch',()=>{
    const p=[-.16,.122,0], body=upright(p,.255);
    return floor([...body,...pair(s=>arm(shoulderAt(body[1],s),[.31,.155,.069*s],[0,-1,s*.58],.29,.274)),
      ...pair(s=>[[.057,.172,s*.414],[.343,.086,s*.056]])],
      {view:1.27,tilt:.63,zoom:.81,footOffsets:pair(()=>[.041,-.015,0])});
  });
  alternate('hip-switch',['Колени в центре','Колени вправо','Колени влево'],(t,side)=>{
    const body=upright([-.23,.124,0],-.38);
    return floor([...body,...pair(s=>arm(shoulderAt(body[1],s),[-.591,.048,.247*s],[-1,0,s*.36],.273,.266)),
      ...pair(s=>kneeTo(shift(body[2],0,0,s*.097),[.269,.064,.305*s],[0,Math.cos(t*.98),-side*Math.sin(t*.98)],.39))],
      {view:1.15,tilt:.57,zoom:.78});
  });

  for (const [id,label] of [['cat','Округление на выдохе'],['wrist-rock','Плечи вперёд'],['adductor-active','Таз назад']]) {
    const wide=id==='adductor-active', cat=id==='cat';
    dynamic(id,[wide?'Одна нога в сторону':'Ладони под плечами',label],t=>{
      const dx=(cat?0:wide?-.156:.087)*t;
      const sh=[.447+dx,.531+Math.sqrt(.49**2-dx**2)-.49,0];
      const p=[dx,.07+Math.sqrt(.412**2-dx**2),0];
      const head=shift(sh,.17-(cat?.08*t:0),cat?-.14*t:.017);
      const arms=pair(s=>straight(shoulderAt(sh,s),[.447,.041,.159*s]));
      const legs=pair(s=>wide&&s===1?kneeTo(shift(p,0,0,.097),[0,.064,.747],[1,0,0],.4):
        [[0,.07,s*.11],[-.387,.064,s*.11]]);
      return floor([head,sh,p,...arms,...legs],{view:wide?.79:.33,zoom:.68,curve:[0,cat?.101*t:0,0],
        footOffsets:pair(s=>[wide&&s===1?.052:-.048,-.026,0])});
    });
  }
  dynamic('thoracic',['Ладони вместе','Верхняя рука назад'],t=>{
    const a=2.76*t, sh=[-.438,.215,0], p=[0,.18,0];
    const low=shift(sh,0,-.157), top=shift(low,0,.314*Math.cos(a*.5),.314*Math.sin(a*.5));
    const chest=mix(low,top,.5);
    // Lower the upper arm toward the resting palm before opening the chest.
    // Ease the sweep through the midpoint as the shoulder also travels.
    const reach=a-.5*(1-t)+.06*Math.sin(2*Math.PI*t);
    const direction=[0,Math.sin(reach),-Math.cos(reach)];
    const hips=pair(s=>shift(p,0,s*.081));
    return floor([[-.611,.147,0],[...chest,0,90-a*90/Math.PI],p,straight(top,add(top,scale(direction,.494))),arm(low,shift(low,0,.033,-.44),[1,0,0]),
      ...hips.map(h=>[shift(h,.247,0,-.3),shift(h,.554,0,-.065)])],
      {hips,shoulders:[top,low],view:.57,tilt:.97,zoom:.59,footOffsets:pair(()=>[0,0,-.046])});
  },{seconds:6});

  timeline('shoulder-roll',['Стойка','Пять кругов назад','Пять кругов вперёд','Круги руками'],[0,.4,8.4,17],20,time=>{
    const circle=time>=16, angle=(circle?time-16:time<8?time:8-time)*(circle?Math.PI:Math.PI*1.25);
    const sh=circle?[0,1.29,0]:[.051*Math.sin(angle),1.29+.037*(1-Math.cos(angle)),0];
    const arms=circle?pair(s=>straight(shoulderAt(sh,s),shift(sh,.137*Math.sin(angle),-.49+.046*(1-Math.cos(angle)),s*(.19+.112*(1-Math.cos(angle)))))):relaxed(sh);
    return withPose({...standing,1:sh,...limbs(3,arms)},{view:.72,zoom:.54});
  });
  timeline('wrist-roll',['Локти согнуты','Круги кистями','В обратную сторону','Сгибание локтей'],[0,.5,4.5,9],12,time=>{
    const a=Math.PI*(time<4?time:time<8?8-time:0), b=time<8?0:Math.sin((time-8)*Math.PI/2);
    const rods=[], arms=pair(s=>{
      const elbow=[.102,1.059,s*.166], angle=.578+.956*b*s;
      const wrist=shift(elbow,.201*Math.cos(angle),.201*Math.sin(angle));
      const hand=shift(wrist,.068,.058*Math.cos(a),s*.058*Math.sin(a));
      rods.push([wrist,hand,.031,'joint']);
      return [elbow,wrist];
    });
    return withPose({...standing,...limbs(3,arms)},{rods,ovals:rods.map(r=>[r[1],[.051,.032,.04],'metal']),
      center:[.148,1.17,0],view:.81,zoom:1.04});
  });
  alternate('standing-turn',['Центр','Поворот вправо','Поворот влево'],(t,s)=>{
    const a=s*.64*t, sh=[0,1.268,0];
    const rotate=([x,y,z])=>[x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a)];
    return withPose({...standing,1:[...sh,a*180/Math.PI],...limbs(3,folded(sh).map(l=>l.map(rotate))),
      ...limbs(5,pair(k=>leg(standing[2],[0,.064,.18*k],.411,.398)))},{view:1.16,tilt:.4});
  });
  alternate('side-bend',['Стойка','Наклон вправо','Наклон влево'],(t,s)=>{
    const a=-s*.374*t;
    const axis=[0,Math.cos(a),Math.sin(a)], flat=[0,-Math.sin(a),Math.cos(a)];
    const sh=add(xyz(standing[2]),scale(axis,.43));
    const shoulders=pair(k=>add(sh,scale(flat,width*k)));
    const arms=pair((k,i)=>arm(shoulders[i],[.035,.79+s*k*.08*t,k*.214],[0,0,k],.27,.268));
    return withPose({...standing,0:add(sh,scale(axis,.18)),1:sh,...limbs(3,arms)},{shoulders,view:1.49});
  });
  dynamic('breathing',['Мягкий выдох','Вдох носом'],t=>{
    const ribs=.161+.04*t;
    return withPose({...standing,...limbs(3,pair(s=>arm([0,1.29,s*width],[.105,1.103,.86*ribs*s],[0,-1,s*.31])))},
      {ribs,view:1.29,center:[0,1.158,0],zoom:1.06});
  },{seconds:7,turn:.42});
  function shoulderStretch(chest) {
    const arms=chest?pair(s=>straight([0,1.29,s*width],[-.202,.86,s*.292])):
      [[[.154,1.237,-.043],[.192,1.238,-.284]],[[.184,1.095,-.175],[.193,1.226,.022]]];
    return withPose({...standing,...limbs(3,arms)},{view:chest?.69:1.22});
  }
  demos['shoulder-stretch']={kind:'hold',labels:['Руки за спиной','Рука поперёк груди'],pose:i=>shoulderStretch(!i)};
  function quietWalk(a) {
    const body=upright([0,.854,0]), sine=Math.sin(a);
    const legs=pair(s=>{
      const lift=Math.max(0,sine*s);
      return leg(body[2],[.042*lift,.064+.089*lift,s*.11],.405,.4);
    });
    const arms=pair(s=>straight(shoulderAt(body[1],s),[-.147*sine*s, .80+.026*sine**2,.216*s]));
    return withPose([...body,...arms,...legs],{...soles,view:.72});
  }
  const pace=[0,1.22,2.7,4.5,6.65,9.25];
  timeline('cool-walk',['Шаг на месте','Смена ноги','Замедление'],[0,.915,7.3],pace.at(-1),time=>{
    const i=pace.findIndex(x=>x>time)-1;
    return quietWalk(2*Math.PI*(time-pace[i])/(pace[i+1]-pace[i]));
  });
  // Manual sequence avoids interpolating between unrelated stretches or changing the workout clock.
  demos.cool={kind:'frames',labels:['Ходьба одну минуту','Смена ноги','Плечо','Грудь','Икра у стены'],
    pose:i=>[()=>quietWalk(Math.PI/2),()=>quietWalk(-Math.PI/2),()=>shoulderStretch(false),
      ()=>shoulderStretch(true),()=>wallStride(.85,true)][i]()};

  function boxer(action,t,x,z) {
    const travel={forward:[.149,0],back:[-.149,0],left:[0,.168],right:[0,-.168]}[action];
    const [dx,dz]=travel??[0,0], u=ease(t*2), v=ease(2*t-1);
    const pulse=travel?0:ease(1-Math.abs(2*t-1));
    const slip=(action==='slipR'?-1:action==='slipL'?1:0)*pulse;
    const shiftX=(action==='front'?.076:action==='rear'?-.076:0)*pulse;
    const cross=action==='cross'?pulse:0, jab=action==='jab'?pulse:0;
    const p=[x-.042+(u+v)*dx/2+shiftX+.036*cross,.801-.044*Math.abs(slip),z+(u+v)*dz/2];
    const rot=.294-.71*cross+.167*jab+.245*slip;
    const flat=[Math.sin(rot),0,Math.cos(rot)];
    const sh=shift(p,.042+.032*(jab+cross),.43-.014*Math.abs(slip),.082*slip);
    const head=shift(sh,.036,.171,.025*slip);
    const arms=pair(s=>{
      const shoulder=add(sh,scale(flat,s*width));
      const hit=s===1?jab:cross;
      const half=(action===(s===1?'lead':'trail'))?pulse:0;
      const guard=shift(head,.104,-.055,s*.127);
      const hand=mix(guard,shift(shoulder,.486,.057,-s*.051),hit+.48*half);
      return arm(shoulder,hand,[0,-1,s*.31],.26,.251);
    });
    const legs=pair(s=>{
      const f=s===(dx+dz>0?1:-1)?u:v;
      const foot=[x+(s>0?.208:-.272)+f*dx,.064+(travel?.048*wave(f):0),z+s*.135+f*dz];
      return kneeTo(shift(p,0,0,s*.097),foot,[1,0,s*.23],.413);
    });
    const hips=pair(s=>shift(p,.025*s*(1-2*cross),0,s*.097));
    return withPose([head,[...sh,rot*180/Math.PI],p,...arms,...legs],
      {...soles,hips,view:dz||slip?1.06:.71});
  }
  function round(id,actions,stops,view=-.46) {
    let x=0,z=0,seconds=0;
    const parts=actions.map(name=>{
      const duration=name==='pause'?.85:name==='quiet'?2:1.55;
      const part={name,x,z,start:seconds,duration};
      seconds+=duration;
      if(name==='forward') x+=.149;
      if(name==='back') x-=.149;
      if(name==='left') z+=.168;
      if(name==='right') z-=.168;
      return part;
    });
    const times=stops.map(([index,f])=>parts[index].start+parts[index].duration*f);
    timeline(id,stops.map(stop=>stop[2]),times,seconds,time=>{
      const part=parts.find(p=>p.start+p.duration>time);
      let t=(time-part.start)/part.duration, name=part.name;
      if(name==='quiet') {name=t<.5?'left':'right';t=t*2%1;}
      return {...boxer(name,t,part.x,part.z+(part.name==='quiet'&&name==='right'?.168:0)),view};
    });
  }
  const guardStart=[0,0,'Защитная стойка'];
  round('combo',['jab','cross'],[guardStart,[0,.5,'Джеб'],[1,0,'Возврат в защиту'],[1,.5,'Кросс']]);
  round('slip',['slipR','slipL'],[guardStart,[0,.5,'Уклон вправо'],[1,.5,'Уклон влево']],1.26);
  round('shift',['front','rear'],[guardStart,[0,.5,'Вес вперёд'],[1,.5,'Вес назад']],-.36);
  round('compact-guard',['front','rear','slipL'],[guardStart,[0,.5,'Вес вперёд'],[1,.5,'Вес назад'],[2,.5,'Уход влево']],.88);
  round('guard-return',['lead','trail'],[guardStart,[0,.5,'Передняя рука на полпути'],[1,.5,'Задняя рука на полпути']]);
  round('side-step',['left','right'],[guardStart,[0,.5,'Шаг влево'],[1,0,'Стойка восстановлена'],[1,.5,'Шаг обратно']],1.24);
  round('step-jab',['forward','jab','back'],[guardStart,[0,.5,'Шаг вперёд'],[1,.5,'Джеб'],[2,.5,'Шаг назад']]);
  round('double-jab',['jab','jab','pause'],[guardStart,[0,.5,'Первый джеб'],[1,0,'Кулак к лицу'],[1,.5,'Второй джеб'],[2,.5,'Пауза']]);
  round('jab-exit',['jab','back','forward'],[guardStart,[0,.5,'Джеб'],[1,.5,'Шаг назад'],[2,0,'Стойка после шага']]);
  round('combo-exit',['jab','cross','back','forward'],[guardStart,[0,.5,'Джеб'],[1,.5,'Кросс'],[2,.5,'Шаг назад']]);
  round('slip-jab',['slipR','jab','slipL','jab'],[guardStart,[0,.5,'Уклон вправо'],[1,.5,'Джеб'],[2,.5,'Уклон влево'],[3,.5,'Повторный джеб']],1.04);
  round('step-guard',['forward','jab','back','left','jab','cross','right'],
    [guardStart,[0,.5,'Шаг вперёд'],[1,.5,'Джеб'],[2,.5,'Шаг назад'],[3,.5,'Шаг вбок'],[4,.5,'Джеб в связке'],[5,.5,'Кросс']],.92);
  round('shadow',[...Array(10).fill('quiet'),'jab','jab','cross','back','forward'],
    [guardStart,[0,.25,'Тихие шаги 20 с'],[10,.5,'Первый джеб'],[11,.5,'Второй джеб'],[12,.5,'Кросс'],[13,.5,'Шаг назад']],.97);

  demos['wall-seat'].note='Сохраняй опору на всю стопу и прижимай спину к стене.';
  demos['knee-raise'].note='Медленно опускай согнутые ноги, пока поясница остаётся стабильной.';
  demos.breathing.note='На вдохе почувствуй, как расходятся рёбра. Мягко выдохни.';
  demos['bridge-march'].note='Держи таз поднятым. Поочерёдно отрывай стопы на несколько сантиметров.';
  demos['shoulder-stretch'].note='Придержи руку поперёк груди, затем поменяй сторону. Для растяжки груди слегка отведи руки назад.';
  // Match the cue beside each new diagram to its own catalog card.
  for (const [id,demo] of Object.entries(demos)) {
    if (!originalIds.has(id) && !demo.note) {
      demo.note = window.TrainingCatalog?.items[id]?.steps[0];
    }
  }

  return {get:id=>demos[id],ids:()=>Object.keys(demos)};
})();
