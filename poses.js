/* Original procedural model. Coordinates are in body-height units: forward, up, left. */
window.TrainingPoses = (() => {
  const standing = [
    [0,1.47],[0,1.29],[-.02,.86],
    [[.01,1.03,.19],[.02,.78,.2]],[[.01,1.03,-.19],[.02,.78,-.2]],
    [[.01,.48,.11],[0,.075,.11]],[[.01,.48,-.11],[0,.075,-.11]],
  ];
  const raised = {...standing,3:[[.1,1.22,.33],[.2,1.16,.51]],4:[[.1,1.22,-.33],[.2,1.16,-.51]]};
  const squat = {...standing,0:[.03,1.15],1:[-.05,1.0],2:[-.26,.63],
    3:[[.18,.96,.19],[.41,1.02,.18]],4:[[.18,.96,-.19],[.41,1.02,-.18]],
    5:[[.17,.56,.14],[0,.075,.14]],6:[[.17,.56,-.14],[0,.075,-.14]]};
  const loadedSquat = {...squat,3:[[.02,.79,.21],[.08,.56,.22]],4:[[.02,.79,-.21],[.08,.56,-.22]]};
  const hinge = {...standing,0:[.37,1.08],1:[.18,1.0],2:[-.26,.83],
    3:[[.16,.79,.2],[.13,.55,.19]],4:[[.16,.79,-.2],[.13,.55,-.19]],
    5:[[.01,.47,.11],[0,.075,.11]],6:[[.01,.47,-.11],[0,.075,-.11]]};
  const splitTop = {...standing,2:[-.05,.86],5:[[.25,.48,.12],[.34,.075,.12]],6:[[-.31,.48,-.11],[-.46,.13,-.11]]};
  const split = {...splitTop,0:[.01,1.19],1:[-.01,1.01],2:[-.05,.58],
    3:[[.1,.82,.19],[.12,.59,.2]],4:[[.03,.77,-.19],[.05,.54,-.2]],
    5:[[.34,.48,.12],[.34,.075,.12]],6:[[-.32,.22,-.11],[-.46,.13,-.11]]};
  const step = {...standing,0:[0,1.44],1:[0,1.26],2:[0,.83],
    3:[[.12,1.06,.19],[.21,1.25,.19]],4:[[-.16,1.05,-.19],[-.25,.83,-.19]],
    5:[[-.12,.48,.11],[-.14,.075,.11]],6:[[.27,.60,-.11],[.16,.25,-.11]]};
  const quadruped = [[.6,.59],[.46,.52],[.01,.53],
    [[.47,.28,.18],[.48,.06,.18]],[[.47,.28,-.18],[.48,.06,-.18]],
    [[.02,.075,.12],[-.4,.055,.12]],[[.02,.075,-.12],[-.4,.055,-.12]]];
  const push = [[.74,.62],[.56,.56],[.14,.38],
    [[.58,.3,.20],[.59,.055,.22]],[[.58,.3,-.20],[.59,.055,-.22]],
    [[-.26,.24,.11],[-.62,.09,.11]],[[-.26,.24,-.11],[-.62,.09,-.11]]];
  const lowPush = {...push,0:[.76,.25],1:[.59,.20],2:[.13,.15],
    3:[[.34,.19,.25],[.59,.055,.22]],4:[[.34,.19,-.25],[.59,.055,-.22]],
    5:[[-.26,.13,.11],[-.62,.09,.11]],6:[[-.26,.13,-.11],[-.62,.09,-.11]]};
  const kneePush = {...push,2:[.2,.38],5:[[-.12,.07,.11],[-.46,.05,.11]],6:[[-.12,.07,-.11],[-.46,.05,-.11]]};
  const lowKnee = {...lowPush,2:[.15,.14],5:kneePush[5],6:kneePush[6]};
  const plank = {...push,0:[.70,.39],1:[.54,.35],2:[.11,.27],
    3:[[.54,.065,.18],[.77,.06,.18]],4:[[.54,.065,-.18],[.77,.06,-.18]],
    5:[[-.28,.18,.11],[-.65,.09,.11]],6:[[-.28,.18,-.11],[-.65,.09,-.11]]};
  const back = [[-.60,.115],[-.44,.105],[.02,.12],
    [[-.23,.12,.19],[-.04,.17,.13]],[[-.23,.12,-.19],[-.04,.17,-.13]],
    [[.34,.40,.115],[.56,.065,.115]],[[.34,.40,-.115],[.56,.065,-.115]]];
  const bug = {...back,3:[[-.44,.36,.18],[-.44,.60,.18]],4:[[-.44,.36,-.18],[-.44,.60,-.18]],
    5:[[.03,.54,.11],[.40,.54,.11]],6:[[.03,.54,-.11],[.40,.54,-.11]]};
  const tuckExtension = {...back,5:bug[5],6:bug[6]};
  const frontLeg = [[.38,.29,.11],[.73,.40,.11]];
  const rearLeg = frontLeg.map(([x,y,z])=>[x,y,-z]);
  const prone = [[.62,.13],[.45,.125],[-.02,.117],[[.29,.085,.32],[.49,.055,.39]],[[.29,.085,-.32],[.49,.055,-.39]],
    [[-.41,.075,.11],[-.73,.065,.11]],[[-.41,.075,-.11],[-.73,.065,-.11]]];
  const stance = [[.045,1.45],[0,1.28],[-.04,.84],
    [[.04,1.04,.17],[.30,1.32,.16]],[[-.02,1.04,-.17],[.13,1.37,-.13]],
    [[.27,.49,.13],[.29,.075,.13]],[[-.34,.47,-.14],[-.47,.105,-.14]]];
  const jab = {...stance,0:[.07,1.43],1:[.055,1.265],
    3:[[.30,1.26,.14],[.55,1.33,.10]]};
  const cross = {...stance,0:[.09,1.42],1:[.07,1.26],2:[.01,.83,.01],4:[[.32,1.24,-.13],[.58,1.32,-.02]],
    6:[[-.31,.47,-.11],[-.47,.15,-.14]]};
  const incl = {...standing,0:[.43,1.37],1:[.39,1.19],2:[.15,.78],
    3:[[.61,1.02,.2],[.78,.85,.22]],4:[[.61,1.02,-.2],[.78,.85,-.22]],
    5:[[-.04,.42,.11],[-.21,.075,.11]],6:[[-.04,.42,-.11],[-.21,.075,-.11]]};
  const wall = {...incl,0:[.2,1.45],1:[.16,1.27],2:[.02,.85],
    3:[[.40,1.18,.18],[.64,1.17,.21]],4:[[.40,1.18,-.18],[.64,1.17,-.21]]};
  const reversePlank = {...back,0:[-.56,.59],1:[-.42,.49],2:[0,.33],
    3:[[-.37,.29,.18],[-.33,.055,.19]],4:[[-.37,.29,-.18],[-.33,.055,-.19]],
    5:[[.39,.17,.11],[.72,.06,.11]],6:[[.39,.17,-.11],[.72,.06,-.11]]};
  const side = {...plank,0:[.68,.44,0],1:[.5,.36,0,0,80],2:[.08,.24,0],
    3:[[.5,.11,.12],[.72,.07,.12]],4:[[.31,.46,-.09],[.15,.35,-.03]],
    5:[[-.28,.10,.02],[-.61,.065,.02]],6:[[-.29,.20,.01],[-.62,.17,.01]]};
  const frames = {
    'tuck-extension':[tuckExtension,{...tuckExtension,5:frontLeg},tuckExtension,{...tuckExtension,6:rearLeg}],
    march:[standing,step], walk:[step,standing],
    shoulder:[standing,{...standing,1:[0,1.33],3:[[.01,1.07,.19],[.02,.82,.2]],4:[[.01,1.07,-.19],[.02,.82,-.2]]}],
    wrist:[{...standing,3:[[.08,1.02,.16],[.31,1.05,.15]],4:[[.08,1.02,-.16],[.31,1.05,-.15]]},
      {...standing,3:[[.08,1.02,.16],[.32,1.00,.12]],4:[[.08,1.02,-.16],[.32,1.00,-.12]]}],
    breath:[{...standing,3:[[.05,1.01,.25],[.12,1.08,.07]],4:[[.05,1.01,-.25],[.12,1.08,-.07]]},
      {...standing,1:[.01,1.305],3:[[.05,1.02,.27],[.14,1.09,.08]],4:[[.05,1.02,-.27],[.14,1.09,-.08]]}],
    turn:[raised,{...raised,1:[0,1.29,0,35],3:[[.25,1.22,.25],[.41,1.18,.39]],4:[[-.12,1.22,-.33],[-.15,1.18,-.52]]}],
    bend:[standing,{...standing,0:[0,1.39,.29],1:[0,1.23,.21],3:[[.03,.97,.36],[.02,.73,.33]],4:[[.05,1,-.05],[.07,.81,-.1]]}],
    squat:[standing,squat], 'pause-squat':[standing,squat,standing], loadedSquat:[standing,loadedSquat],
    split:[splitTop,split], lunge:[standing,splitTop,split], hinge:[standing,hinge], rdl:[standing,hinge],
    bridge:[back,{...back,1:[-.44,.126],2:[-.02,.39],5:back[5],6:back[6]}],
    calf:[standing,{...standing,0:[.02,1.53],1:[.02,1.35],2:[.01,.92],
      3:[[.01,1.09,.19],[.02,.84,.2]],4:[[.01,1.09,-.19],[.02,.84,-.2]],
      5:[[.02,.54,.11],[0,.135,.11]],6:[[.02,.54,-.11],[0,.135,-.11]]}],
    'knee-push':[kneePush,lowKnee], push:[push,lowPush], 'pause-push':[push,lowPush,push],
    'wall-push':[wall,{...wall,0:[.48,1.43],1:[.43,1.25],2:[.17,.83],
      3:[[.22,1.13,.27],[.64,1.17,.21]],4:[[.22,1.13,-.27],[.64,1.17,-.21]]}],
    incline:[incl,{...incl,0:[.67,1.08],1:[.55,.96],2:[.28,.67],
      3:[[.55,.85,.26],[.78,.85,.22]],4:[[.55,.85,-.26],[.78,.85,-.22]]}],
    'floor-press':[{...back,3:[[-.37,.09,.39],[-.30,.32,.39]],4:[[-.37,.09,-.39],[-.30,.32,-.39]]},
      {...back,3:[[-.41,.35,.19],[-.38,.59,.19]],4:[[-.41,.35,-.19],[-.38,.59,-.19]]}],
    'db-row':[{...hinge,3:[[.16,.78,.18],[.13,.54,.18]],4:[[.09,.80,-.20],[.15,.57,-.13]]},
      {...hinge,3:[[-.10,.94,.18],[-.02,.72,.18]],4:[[.09,.80,-.20],[.15,.57,-.13]]}],
    'band-row':[hinge,{...hinge,3:[[-.09,.94,.18],[-.02,.72,.18]],4:[[-.09,.94,-.18],[-.02,.72,-.18]]}],
    'prone-w':[prone,{...prone,3:[[.27,.19,.32],[.46,.19,.42]],4:[[.27,.19,-.32],[.46,.19,-.42]]}],
    crunch:[back,{...back,0:[-.53,.35],1:[-.37,.25]}],
    bug:[bug,{...bug,3:[[-.64,.25,.18],[-.83,.16,.18]],6:[[.36,.27,-.11],[.72,.16,-.11]]}],
    bird:[quadruped,{...quadruped,3:[[.70,.49,.18],[.94,.49,.18]],6:[[-.39,.53,-.11],[-.76,.51,-.11]]}],
    plank:[lowPush,plank], side:[{...side,2:[.07,.10,0]},side],
    tuck:[bug,{...bug,0:[-.53,.30],1:[-.41,.21],3:[[-.22,.18,.18],[.02,.19,.18]],4:[[-.22,.18,-.18],[.02,.19,-.18]]}],
    scapular:[{...quadruped,1:[.46,.47]}, {...quadruped,1:[.46,.54]}],
    bear:[quadruped,{...quadruped,2:[.01,.57],5:[[.02,.13,.12],[-.4,.055,.12]],6:[[.02,.13,-.12],[-.4,.055,-.12]]}],
    cat:[quadruped,{...quadruped,0:[.50,.45],1:[.46,.53],2:[.01,.58]}],
    balance:[standing,{...standing,3:[[.07,1.07,.36],[.15,.98,.55]],4:[[.07,1.07,-.36],[.15,.98,-.55]],
      5:[[.15,.51,.12],[.03,.19,.12]]}],
    stretch:[standing,{...standing,3:[[.23,1.25,.02],[.38,1.20,-.19]],4:[[.23,1.06,-.23],[.23,1.23,.01]]}],
    'leg-stretch':[splitTop,{...splitTop,0:[.15,1.44],1:[.12,1.26],
      3:[[.38,1.22,.18],[.63,1.2,.18]],4:[[.38,1.22,-.18],[.63,1.2,-.18]],6:[[-.30,.47,-.11],[-.49,.08,-.11]]}],
    stance:[standing,stance], jab:[stance,jab,stance], cross:[stance,cross,stance], combo:[stance,jab,cross],
    shadow:[stance,jab,cross],
    steps:[stance,{...stance,5:[[.43,.48,.13],[.48,.08,.13]]},
      {...stance,0:[.18,1.45],1:[.15,1.28],2:[.12,.84],3:[[.20,1.04,.17],[.46,1.32,.16]],
      4:[[.14,1.04,-.17],[.29,1.37,-.13]],5:[[.43,.49,.13],[.48,.075,.13]],6:[[-.18,.47,-.14],[-.31,.105,-.14]]}],
    shift:[stance,{...stance,0:[.16,1.43],1:[.10,1.27],2:[.08,.83],3:[[.16,1.03,.17],[.40,1.31,.16]],
      4:[[.08,1.03,-.17],[.23,1.36,-.13]]}],
    slip:[stance,{...stance,0:[.08,1.37,.18],1:[0,1.21,.13],2:[-.04,.79,.025],
      3:[[.04,.99,.26],[.29,1.25,.26]],4:[[-.02,.99,-.11],[.13,1.28,.03]]}],
    'reverse-plank':[back,reversePlank],
  };
  const equipment = {
    loadedSquat:'pair', rdl:'pair', 'db-row':'single', 'floor-press':'pair',
    'band-row':'band', 'wall-push':'wall', incline:'bench', 'leg-stretch':'wall',
  };
  const floorNames = new Set(['bridge','crunch','bug','tuck','side','plank','push','pause-push','knee-push','bear',
    'bird','cat','scapular','prone-w','floor-press','reverse-plank','tuck-extension']);
  const sub = (a,b) => a.map((x,i) => x-b[i]);
  const plus = (a,b) => a.map((x,i) => x+b[i]);
  const scale = (a,s) => a.map(x => x*s);
  const dot = (a,b) => a.reduce((sum,x,i) => sum+x*b[i],0);
  const cross3 = ([a,b,c],[d,e,f]) => [b*f-c*e,c*d-a*f,a*e-b*d];
  const norm = a => scale(a,1/(Math.hypot(...a) || 1));
  const mix = (a,b,t) => plus(a,scale(sub(b,a),t));
  const xyz = p => [p[0],p[1],p[2] || 0];
  const metal = [192,218,224], dark = [66,106,121], joint = [117,154,168], lime = [198,235,113], black = [74,88,98];

  function render(canvas,id,step = 0,view = 0,mirror = false, demonstration = null) {
    id = id === 'db-squat' ? 'loadedSquat' : id;
    const detail = demonstration?.detail;
    const grip = !demonstration && (id === 'grip' || id === 'finger');
    if (!demonstration && !grip && !frames[id]) return false;
    const onFloor = demonstration?.floor ?? floorNames.has(id);
    const props = demonstration ? demonstration.equipment : equipment[id];
    let ctx;
    try { ctx=canvas.getContext?.('2d'); } catch { /* Use the vector fallback. */ }
    const width = canvas.width, height = canvas.height;
    const az = demonstration ? [demonstration.view ?? -.68, 0, detail ? .82 : Math.PI/2][view] :
      (id === 'wall-push' || id === 'leg-stretch' ? -.36 : -.59) + view * .5;
    const tilt = detail ? [.52,.12,1.14][view] : demonstration?.tilt ?? (onFloor ? .43 : .19);
    const gaze = [Math.sin(az)*Math.cos(tilt),Math.sin(tilt),Math.cos(az)*Math.cos(tilt)];
    const right = [Math.cos(az),0,-Math.sin(az)];
    const up = cross3(gaze,right);
    const zoom = height * (demonstration?.zoom ?? (grip ? .85 : .5));
    const center = demonstration?.center ?? [0,grip ? .54 : onFloor ? .36 : .80,0];
    function project(p) {
      p = sub([p[0],p[1],p[2]*(mirror ? -1 : 1)],center);
      return [width/2 + dot(p,right)*zoom,height*.49 - dot(p,up)*zoom,dot(p,gaze)];
    }
    if (ctx) {
      const bg = ctx.createLinearGradient(0,0,0,height);
      bg.addColorStop(0,'#142733');
      bg.addColorStop(1,'#0a131b');
      ctx.fillStyle = bg;
      ctx.fillRect(0,0,width,height);
    }
    function stroke(a,b,color,lineWidth=1) {
      const p = project(a), q = project(b);
      ctx.beginPath();
      ctx.moveTo(p[0],p[1]);
      ctx.lineTo(q[0],q[1]);
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
    if (ctx && !grip && !detail) {
      for (let i=-7;i<=7;i++) {
        stroke([i*.23,0,-1.4],[i*.23,0,1.4],'#29404c');
        stroke([-1.6,0,i*.2],[1.6,0,i*.2],'#29404c');
      }
      const [sx,sy] = project([0,0,0]);
      const shadow = ctx.createRadialGradient(sx,sy,0,sx,sy,zoom*.83);
      shadow.addColorStop(0,'#050e16d9');
      shadow.addColorStop(1,'#050e1600');
      ctx.save();
      ctx.translate(sx,sy);
      ctx.scale(1,.24);
      ctx.translate(-sx,-sy);
      ctx.fillStyle=shadow;
      ctx.fillRect(sx-zoom,sy-zoom,zoom*2,zoom*2);
      ctx.restore();
    }
    const faces = [];
    const lighting = norm([-.48,.72,.52]);
    function face(world,color) {
      const pts = world.map(project);
      const normal = norm(cross3(sub(pts[1],pts[0]),sub(pts[2],pts[0])));
      if (normal[2] >= -.001) return;
      const shade = .43 + .51*Math.max(0,dot([normal[0],-normal[1],-normal[2]],lighting));
      const light = 14 + Math.round(9*Math.pow(Math.max(0,-normal[2]),3));
      faces.push({pts,depth:pts.reduce((z,p) => z+p[2],0)/pts.length,
        fill:'rgb('+color.map(c => Math.min(255,Math.round(c*shade+light))).join(',')+')'});
    }
    function ellipsoid(c,a,b,d,color) {
      const point = (lat,lon) => plus(c,plus(scale(a,Math.cos(lat)*Math.cos(lon)),
        plus(scale(b,Math.sin(lat)),scale(d,Math.cos(lat)*Math.sin(lon)))));
      const wind = dot(cross3(a,b),d) * (mirror ? -1 : 1) > 0;
      const rings = demonstration?.preview ? 7 : 12, sectors = demonstration?.preview ? 12 : 20;
      for (let i=0;i<rings;i++) {
        const t = (i/rings-.5)*Math.PI, u = ((i+1)/rings-.5)*Math.PI;
        for (let j=0;j<sectors;j++) {
          const f = j*2*Math.PI/sectors, g = (j+1)*2*Math.PI/sectors;
          const surface = [point(t,f),point(t,g),point(u,g),point(u,f)];
          face(wind ? surface : surface.reverse(),color);
        }
      }
    }
    function sphere(p,r,color) {
      ellipsoid(p,[r,0,0],[0,r,0],[0,0,r],color);
    }
    function limb(a,b,r,color,wide=r) {
      const axis = norm(sub(b,a));
      const lateral = norm(cross3(axis,Math.abs(axis[2]) > .93 ? [1,0,0] : [0,0,1]));
      const depth = norm(cross3(lateral,axis));
      ellipsoid(mix(a,b,.49),scale(lateral,r),scale(axis,Math.hypot(...sub(b,a))*.55+r*.22),scale(depth,wide),color);
    }
    function block(center,size,color) {
      const p = [-1,1].flatMap(x => [-1,1].flatMap(y => [-1,1].map(z => plus(center,[x*size[0],y*size[1],z*size[2]]))));
      const sides = [[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]];
      for (const side of sides) face((mirror ? side.slice().reverse() : side).map(i => p[i]),color);
    }
    function dumbbell(center, axis) {
      limb(plus(center,scale(axis,-.112)),plus(center,scale(axis,.112)),.020,black);
      for (const sign of [-1,1]) {
        const plate = plus(center,scale(axis,sign*.081));
        limb(plus(plate,scale(axis,-.022)),plus(plate,scale(axis,.022)),.047,lime);
      }
    }
    let tip,oldTip;
    // Optional primitives use the same projection, lighting and depth sort in both render paths.
    const palette = {metal,dark,joint,lime,black,blue:[92,185,227],cloth:[235,170,93]};
    for (const [c,size,color] of demonstration?.boxes ?? []) block(c,size,palette[color]);
    for (const [a,b,r,color] of demonstration?.rods ?? []) limb(a,b,r,palette[color]);
    for (const [c,[x,y,z],color] of demonstration?.ovals ?? [])
      ellipsoid(c,[x,0,0],[0,y,0],[0,0,z],palette[color]);
    if (detail) {
      for (const [a,b,c,d] of demonstration.frame) {
        limb(a,b,.037,metal);
        limb(b,c,.033,metal);
        limb(c,d,.029,metal);
        sphere(b,.032,joint);
        sphere(c,.029,joint);
        sphere(d,.027,metal);
      }
    } else if (grip) {
      const palm = [-.1,.53,0];
      limb([-.72,.30,0],[-.26,.49,0],.11,dark);
      ellipsoid(palm,[.19,.07,0],[-.07,.16,0],[0,0,.084],metal);
      for (let i=0;i<4;i++) {
        const y = .39+i*.10, n = [0,y,0], bent = step ? [.17,y+.06,.09] : [.21,y+.04,0];
        const end = step ? id === 'grip' ? [.24,y-.02,.20] : [.31,y+.04,0] : [.32,y+.05,.12];
        limb(n,bent,.044,metal);
        limb(bent,end,.036,metal);
        sphere(bent,.039,joint);
      }
      limb([-.20,.48,.06],[-.07,.27,.15],.063,metal);
      limb([-.07,.27,.15],[.12,.23,.17],.049,metal);
      if (id === 'grip') {
        const dx = step ? .19 : .36;
        limb([.04,.26,.12],[.06,.87,.09],.044,black);
        limb([dx,.26,.19],[.14,.87,.09],.043,lime);
        for (let k=0;k<5;k++) sphere([.05+k*.024,.88,.09],.036,black);
      }
      tip = [.26,.53,.20];
      oldTip = [.43,.57,.14];
    } else {
      const f = demonstration?.frame ?? frames[id][step % frames[id].length];
      const p = xyz(f[2]), shoulder = xyz(f[1]), head = xyz(f[0]);
      const bodyAxis = norm(sub(shoulder,p));
      const rot = (f[1][3] || 0) * Math.PI/180;
      const horizontal = [Math.sin(rot),0,Math.cos(rot)];
      const roll = (f[1][4] || 0) * Math.PI/180;
      const flat = plus(scale(horizontal,Math.cos(roll)),scale(norm(cross3(bodyAxis,horizontal)),Math.sin(roll)));
      const chest = plus(mix(p,shoulder,.69),demonstration?.curve ?? [0,0,0]);
      const depths = norm(cross3(bodyAxis,flat));
      ellipsoid(p,scale(depths,.111),scale(bodyAxis,.16),scale(flat,.143),dark);
      ellipsoid(chest,scale(depths,.121),scale(bodyAxis,.246),scale(flat,demonstration?.ribs ?? .179),metal);
      limb(p,chest,.102,metal,.131);
      limb(shoulder,head,.060,joint);
      ellipsoid(head,[.109,0,0],[0,.126,0],[0,0,.090],metal);
      for (let i=0;i<2;i++) {
        const sign = i ? -1 : 1;
        const [elbow,hand] = f[3+i];
        const [knee,ankle] = f[5+i];
        const sh = demonstration?.shoulders?.[i] ?? plus(shoulder,scale(flat,.159*sign));
        const hip = demonstration?.hips?.[i] ?? plus(p,scale(flat,.097*sign));
        sphere(sh,.080,metal);
        limb(sh,elbow,.061,metal);
        sphere(elbow,.053,joint);
        limb(elbow,hand,.045,metal);
        ellipsoid(hand,[.061,0,0],[0,.041,0],[0,0,.043],joint);
        limb(hip,knee,.090,dark);
        sphere(knee,.067,joint);
        limb(knee,ankle,.061,metal);
        const foot = plus(ankle,demonstration?.footOffsets?.[i] ??
          [onFloor && !['bridge','bug','crunch','tuck','floor-press','tuck-extension'].includes(id) ? -.031 : .059,-.026,0]);
        const pitch = demonstration?.footAngles?.[i] ?? 0;
        const cos = Math.cos(pitch), sin = Math.sin(pitch);
        ellipsoid(foot,[.116*cos,.116*sin,0],[-.037*sin,.037*cos,0],[0,0,.051],black);
        if (props === 'pair' || props === 'single' && i===0) {
          const [x,y,z] = hand;
          limb([x,y,z-.115],[x,y,z+.115],.022,black);
          for (const side of [-1,1]) block([x,y,z+side*.088],[.059,.059,.028],lime);
        }
        if (props === 'band' && !demonstration?.rods) limb([0,.045,sign*.10],hand,.009,lime);
      }
      for (const weight of demonstration?.weights ?? []) dumbbell(weight.center,weight.axis);
      if (props === 'wall' && !demonstration?.boxes) block([.68,.8,0],[.025,.8,.46],[58,82,95]);
      if (props === 'rail') {
        block([.13,.50,.53],[.037,.50,.042],joint);
        block([.13,1.006,.50],[.125,.031,.040],joint);
        block([.13,.025,.53],[.22,.025,.17],dark);
      }
      if (props === 'bench') {
        block([.90,.80,0],[.19,.032,.35],joint);
        block([1.0,.38,.25],[.038,.39,.038],dark);
        block([1.0,.38,-.25],[.038,.39,.038],dark);
      }
      const j = ['squat','loadedSquat','pause-squat','split','lunge','bridge','side'].includes(id) ? 2
        : ['jab','cross','combo','shadow','db-row','band-row','floor-press','bug'].includes(id) ? 3 : 1;
      tip = j === 3 ? f[id === 'cross' || id === 'combo' && step === 2 ? 4 : 3][1] : f[j];
      const prev = demonstration ? null : frames[id][step-1];
      if (prev) oldTip = j === 3 ? prev[id === 'cross' || id === 'combo' && step === 2 ? 4 : 3][1] : prev[j];
    }
    faces.sort((a,b) => a.depth-b.depth);
    if (!ctx) {
      const grid = [];
      if (demonstration && !detail) {
        function gridLine(a,b) {
          const [x1,y1] = project(a), [x2,y2] = project(b);
          grid.push(`<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}"/>`);
        }
        for (let i=-7;i<=7;i++) {
          gridLine([i*.23,0,-1.4],[i*.23,0,1.4]);
          gridLine([-1.6,0,i*.2],[1.6,0,i*.2]);
        }
      }
      const svg = `<svg class="pose-fallback" viewBox="0 0 ${width} ${height}" role="img" aria-label="Кадр упражнения">
        <rect width="${width}" height="${height}" fill="#142733"/>
        <g fill="none" stroke="#29404c">${grid.join('')}</g>
        ${faces.map(({pts,fill}) => `<polygon fill="${fill}" stroke="${fill}" stroke-width="0.9"
          points="${pts.map(([x,y]) => x.toFixed(1)+','+y.toFixed(1)).join(' ')}"/>`).join('')}</svg>`;
      if (canvas.nextElementSibling?.classList.contains('pose-fallback')) canvas.nextElementSibling.outerHTML=svg;
      else canvas.insertAdjacentHTML('afterend',svg);
      canvas.hidden=true;
      return true;
    }
    for (const {pts,fill} of faces) {
      ctx.beginPath();
      ctx.moveTo(...pts[0].slice(0,2));
      for (const p of pts.slice(1)) ctx.lineTo(p[0],p[1]);
      ctx.closePath();
      ctx.fillStyle=fill;
      ctx.strokeStyle=fill;
      ctx.lineWidth=.9;
      ctx.fill();
      ctx.stroke();
    }
    if (step && oldTip) {
      const a = project(oldTip), b = project(tip), distance = Math.hypot(b[1]-a[1],b[0]-a[0]);
      if (distance > 17) {
        const angle = Math.atan2(b[1]-a[1],b[0]-a[0]);
        const lift = ['jab','cross','combo','shadow'].includes(id) ? -40 : -21;
        ctx.strokeStyle='#d6fa93';
        ctx.lineWidth=2.5;
        ctx.beginPath();
        ctx.moveTo(a[0],a[1]+lift);
        ctx.lineTo(b[0],b[1]+lift);
        for (const offset of [-.55,.55]) {
          ctx.moveTo(b[0],b[1]+lift);
          ctx.lineTo(b[0]-11*Math.cos(angle+offset),b[1]+lift-11*Math.sin(angle+offset));
        }
        ctx.stroke();
      }
    }
    return true;
  }
  const resolved = id => id === 'db-squat' ? 'loadedSquat' : id;
  return {
    render,
    count:id => ['grip','finger'].includes(id) ? 2 : frames[resolved(id)]?.length || 0,
    frame:(id,index) => frames[resolved(id)]?.[index],
    equipment:id => ['grip','finger'].includes(id) ? (id === 'grip' ? 'gripper' : null) : equipment[resolved(id)] ?? null,
  };
})();
