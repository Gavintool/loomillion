import { rarity, scores } from '../lib/scoring.js';
const colors = ['#91a6cf','#f4f6ff','#73f8b5','#61e8ff','#e2a1ff','#ffdb57'];
const shore = new Image();
shore.src = '/riverbank.png';
const palette = { k:'#0d1638', w:'#fffde9', s:'#abc8f4', b:'#5c77a4', a:'#ffbf24', r:'#b62643', h:'#ff5661', o:'#f18014' };

const winAdvance = .046;
const firstFlag = 860;
const flagInterval = 460;

function swimFrame(anim, elapsed) {
  const {level, stride} = anim;
  const quickSwim = level <= 2;
  const launch = quickSwim ? 400 : 200;
  const leg = elapsed < firstFlag ? Math.max(0,(elapsed-launch)/(firstFlag-launch))
    : 1 + (elapsed-firstFlag)/flagInterval;
  const tick = Math.min(level,Math.floor(leg));
  const age = elapsed - (firstFlag+(tick-1)*flagInterval);
  const phase = Math.min(leg,level) % 1;
  const progress = tick + phase - .65*Math.sin(phase*2*Math.PI)/(2*Math.PI);
  const speed = tick === level ? 0 : Math.min(1,leg*(quickSwim ? 9 : 3))*(.52+.48*Math.sin(phase*Math.PI));
  const windup = Math.min(1,elapsed/launch);
  const pull = quickSwim
    ? 2*Math.sin(windup*Math.PI/2)*Math.max(0,1-leg*3)**2
    : Math.sin(Math.PI*windup);
  const shake = quickSwim && elapsed < launch ? 4*windup*Math.sin(windup*6*Math.PI) : 0;
  const glide = tick === level ? Math.max(0,1-age/580)**2 : 1;
  const lead = Math.min(1,progress)*(winAdvance+.016*stride*glide)-.023*pull;
  const bounce = tick ? Math.sin(Math.PI*Math.min(1,age/300)) : 0;
  return {tick,age,progress,speed,bounce,pull,lead,shake,launch,windup};
}

export function makeRiver(canvas, checkpoint) {
  const c = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let width, height, previous = 0, wins = 0, anim, frame, then = -1;
  let tag;
  let zoom = 1;
  const rect = (x,y,w,h,color) => {
    c.fillStyle = color;
    const left = Math.round(x*zoom);
    const top = Math.round(y*zoom);
    c.fillRect(left,top,Math.round((x+w)*zoom)-left,Math.round((y+h)*zoom)-top);
  };
  const sprite = (x,y,rows) => rows.forEach((row,j)=>{
    for (let i=0;i<row.length;i++) if (palette[row[i]]) rect(x+i,y+j,1,1,palette[row[i]]);
  });

  function bird(x,y,t,speed,lift) {
    const bob = Math.sin(t*.004) + speed*Math.sin(t*.025)*1.6;
    const kick = Math.sin(t*(speed ? .022 : .003));
    c.save();
    c.translate(Math.round(x),Math.round(y+bob-lift));
    zoom = Math.min(1.5,Math.max(1, height/305));
    for(let j=0;j<2;j++) for(let i=0;i<17;i++) {
      const dy = (j===0 ? -15 : -12) + Math.sin(i*.35-t*.008)*1.6 + i*(.25-j*.39);
      rect(-6-i,dy,1,5,palette.k);
      rect(-6-i,dy+1,1,3,i===10||i===13 ? palette.w : palette.r);
    }
    sprite(-20,-14,[
      ' kk           kkkkkk',' ksk         krrhhrrk',' kwwkk    kkksrrrrrrk',' kswwwkkkkwwwwkkkkkkwk',
      '  kswwwwwwwwwwwwwwwwwk','  kswwwwwwwwwwwwwwwwwwk','   ksswwwwwwwwwwwwwwwwk','    kbswwwwwwwwwwwwwwwk',
      '    kbsswwwwwwwwwwwwwsk','     kbsssswwwwwwwwwssk','      kbsssssssssssss k','       kkbbbbbbbbbbbkk','         kkkkkkkkkkk'
    ]);
    sprite(-9+Math.round(speed*2),-31,[
      '      k  kk','     kwkkwk','    kwwwwwkk','   kwwwwwwwwk','  kswwwwwwwwwk',
      '  kswwwwwwwwwk',t%2800<110?' kswwwwwkkkwwk':' kswwwwwkkwwwk',
      ' kswwwwwkkwwwkkkkkkkkkk',' kswwwwwwwwkkaaaaaaaaaakk',' kswwwwwwwwkaaaaaaaaaaaak',
      ' kswwwwwwwwkoooooooooook',' kswwwwwwwwkooooooooook',' kswwwwwwwwskoooooooook',' ksswwwwwwwskkooooook',
      '  ksswwwwwwsk kkkkkk','  ksssssssssk',' kkkkkkkkkkkk',' krhhrrwwrrrk',' krrrrrwwrrsk','  kkkkkkkkkk'
    ]);
    sprite(-17,-11+Math.round(kick*(speed?3:1)),[
      '   kkkkkkk','kkkwwwwwwwkk','kswwwwwwwwwsk',' ksswwwwwwwsk',' kswswwwwwssk','  kssswssssk','   kkbbbbkk','     kkkk'
    ]);
    zoom = 1;
    c.restore();
    rect(x-22,y-1,30,1,'#e9fbff');rect(x-14,y+1,27,1,'#86ecff');
    rect(x-11,y+4,15,1,'#7cb7f5');
  }

  function river(t, travel, glow, pulse) {
    const h = height * .59;
    const w = Math.max(width,h*2.6);
    const offset = (travel*width*.045 + (w-width)*.11) % (2*w);
    rect(0,0,width,height,'#243074');
    if (shore.naturalWidth) {
      for (let i=0;i<3;i++){
        c.save();
        c.translate(Math.round(i*w-offset)+(i%2?Math.ceil(w):0),0);
        if(i%2) c.scale(-1,1);
        c.drawImage(shore,0,0,Math.ceil(w),Math.ceil(h));
        c.restore();
      }
    }
    const water = c.createLinearGradient(0,h*.8,0,height);
    water.addColorStop(0,'#163a8200');
    water.addColorStop(.19,'#244595');
    water.addColorStop(.55,'#123363');
    water.addColorStop(1,'#050e27');
    rect(0,h*.8,width,height,water);
    if (glow) {
      const light = c.createLinearGradient(0,h*.68,0,height);
      light.addColorStop(0,glow+'00');
      light.addColorStop(.32,glow);
      light.addColorStop(1,glow+'00');
      c.globalAlpha=.09+.12*pulse;
      rect(0,0,width,height,light);
    }
    for (let i=0;i<60;i++) {
      c.globalAlpha=.34+.3*Math.sin(i*13+t*.002);
      rect((i*53.13)%width,height*(.01+i*31%26/100),1,1,'#fffbe5');
    }
    const span = width+38;
    for (let i=0;i<width*1.1;i++) {
      const depth=(i*37.117%100)/100;
      const y=height*(.48+depth*.48);
      const x=((i*137.1 - travel*width*(.08+.14*depth)+Math.sin(t*.001+i)*4)%span+span)%span-20;
      c.globalAlpha=(.22+.17*Math.sin(t*.003+i*9))*(1-depth*.65);
      const glint = glow && i%4===0;
      if (glint) c.globalAlpha *= 1+1.5*pulse;
      rect(x,y,2+i%12+depth*9,1,glint ? glow : i%9?'#70bcef':'#ffc996');
    }
    c.globalAlpha=1;
    for (let i=0;i<8;i++) {
      const x=(((i*131.7 - travel*width*.32) % span)+span)%span-15;
      const y=height*(.72+i%4*.034)+Math.sin(t*.003+i)*1.3;
      rect(x,y,12,1,'#44859b');rect(x+2,y-2,9,2,'#133e59');rect(x+3,y-3,7,1,'#64ac98');
      if(i%2) sprite(x+5,y-7,[' r r','rhsrh',' rrr']);
    }
    for (let i=0;i<width/3;i++){
      const x = ((i*19.3-travel*width*.54)%width+width)%width;
      const y = height*(.96-.08*Math.cos(x/width*6.28)) - 10*Math.sin(i*16);
      rect(x,y,2,height-y,'#091832');
      rect(x+2,y+4,1,height-y,'#142749');
      if(i%6===0) rect(x-1,y-5,3,7,'#45314b');
    }
  }

  function flags(x,y,swim) {
    const {progress,tick,age} = swim;
    const spacing = width*anim.stride*.23;
    c.font = '17px "Jersey 10", monospace';
    c.textAlign = 'center';
    for (let i=1;i<scores.length;i++) {
      const post = Math.round(x+(i-progress)*spacing);
      if (post < -40 || post > width+12) continue;
      c.globalAlpha = tick===anim.level ? Math.max(0,1-age/240) : 1;
      rect(post-5,y-1,13,2,'#9de9ff');
      rect(post-1,y-32,3,32,palette.k);
      rect(post,y-31,1,29,palette.w);
      rect(post+1,y-31,29,18,palette.k);
      rect(post+1,y-29,27,14,colors[i]);
      rect(post-1,y-34,3,3,colors[i]);
      c.fillStyle=palette.k;
      c.fillText(scores[i],post+14,Math.round(y-17),25);
    }
    c.globalAlpha=1;
  }

  function splash(x,y,color,age,level) {
    const p = age/(level ? 680 : 330);
    if (p>=1) return;
    const radius = (level ? 52 : 28)*p;
    c.globalAlpha=1-p;
    for (const side of [-1,1]) rect(x+side*radius-7,y+2,14,2,color);
    for (let i=0;i<14+level*9;i++) {
      const dx = Math.cos(i*139)*(16+p*(24+i%13*5));
      const dy = -4*p*(1-p)*(12+i%9*(level ? 6 : 2));
      rect(x+dx,y+dy,1+i%3,2+i%3,i%3 ? color : palette.w);
    }
    c.globalAlpha=1;
  }

  function charge(x,y,windup,sinceLaunch) {
    const burst = Math.max(0,sinceLaunch/160);
    if (burst>=1) return;
    const light = c.createRadialGradient(x,y,0,x,y,48);
    light.addColorStop(0,'#fffde9');
    light.addColorStop(.45,'#51eaff');
    light.addColorStop(1,'#16bfff00');
    c.globalAlpha = windup*.85*(1-burst);
    rect(x-48,y-48,96,96,light);
    for (let i=0;i<18;i++) {
      const angle = i*2.4;
      const p = Math.max(0,(windup-(i%5)*.1)/(1-(i%5)*.1));
      const radius = 19+(1-p)*(36+i%4*6);
      const dx = Math.cos(angle)*radius-burst*(40+i%7*9);
      const dy = Math.sin(angle)*radius*(.72+burst);
      c.globalAlpha = Math.min(1,p*4)*(1-burst);
      const size = i%3 ? 2 : 3;
      const color = i%3 ? '#89fbff' : '#ffdf60';
      rect(x+dx,y+dy,size+burst*9,size,color);
      if (i%3===0) {
        rect(x+dx-2,y+dy+1,7,1,palette.w);
        rect(x+dx+1,y+dy-2,1,7,palette.w);
      }
    }
    c.globalAlpha=1;
  }

  function draw(now) {
    if (!canvas.isConnected) return;
    const reduced = motion.matches;
    const t = reduced ? 0 : now;
    if (!reduced) frame = requestAnimationFrame(draw);
    if (!reduced && now-then < 30) return;
    then = now;
    const scale = Math.max(1.25,Math.min(3,canvas.clientHeight/305,Math.max(1.5,canvas.clientWidth/475)));
    const w = Math.round(canvas.clientWidth/scale);
    const h = Math.round(canvas.clientHeight/scale);
    if (w !== width || h !== height) {
      canvas.width = width = w;
      canvas.height = height = h;
      c.imageSmoothingEnabled = false;
    }
    if (reduced && anim) anim.start = -Infinity;
    const swim = anim && swimFrame(anim,now-anim.start);
    const travel = previous + (swim ? swim.progress*anim.stride : 0);
    const fraction = .17 + wins*winAdvance + travel*.008 + (swim?.lead || 0);
    const x = width*fraction;
    const y = height*.655+Math.sin(t*.003)*1.2;
    const speed = swim?.speed || 0;
    const landed = !swim || swim.tick===anim.level;
    const glow = swim?.tick ? colors[swim.tick] : null;
    river(t,travel,glow,swim?.bounce);
    if (swim) {
      const {tick,age} = swim;
      if (tick>anim.lastCue) {
        anim.lastCue=tick;
        checkpoint(tick,landed,swim.launch);
        if (landed) anim.onLand();
        else if (glow) tag.style.setProperty('--checkpoint',glow);
      }
      if (!landed || age<240) flags(x,y+3,swim);
      if (!tick) charge(x,y-14,swim.windup,now-anim.start-swim.launch);
      if (tick) splash(x,y,glow,age,landed ? tick : 0);
      if (speed) for(let i=0;i<55;i++){
        const trail=(t/690+i*.037)%1;
        const dx = -trail*(36+(i%13)*9)*speed;
        const dy = (trail*trail-trail)*(i%7*8+20)*speed;
        c.globalAlpha=(1-trail)*speed;
        rect(x-14+dx,y+dy+Math.cos(i)*3,1+i%4,1+i%2,i%2 && glow ? glow :'#dffaff');
      }
    }
    c.globalAlpha=1;
    const lift = swim ? swim.bounce*(landed ? 8 : 6)-swim.pull*3 : 0;
    bird(x+(swim?.shake || 0),y,t,speed,lift);
    if(tag) {
      tag.classList.toggle('landed',landed);
      const center = canvas.clientWidth*fraction;
      const margin = tag.offsetWidth/2 + 12;
      const left = Math.max(margin, Math.min(center,canvas.clientWidth-margin));
      tag.style.left = left+'px';
      tag.style.setProperty('--tip', (center-left)+'px');
    }
  }

  function redraw() {
    cancelAnimationFrame(frame);
    then=-100;
    draw(performance.now());
  }
  shore.addEventListener('load',redraw);
  motion.addEventListener('change',redraw);
  const observer = new ResizeObserver(redraw);
  observer.observe(canvas);
  return {
    update(round, label, onLand) {
      tag=label;
      previous=0;
      anim=null;
      wins=0;
      for (const result of round.results) {
        const level=rarity(result);
        if (!level) continue;
        const stride=1.55+.2*wins;
        if (onLand && result===round.results.at(-1)) {
          anim={start:performance.now(),level,stride,lastCue:-1,onLand};
        } else {
          previous+=level*stride;
          wins++;
        }
      }
      redraw();
    },
    destroy() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      shore.removeEventListener('load',redraw);
      motion.removeEventListener('change',redraw);
    }
  };
}
