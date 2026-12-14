import { rarity } from '../lib/scoring.js';
const colors = ['#91a6cf','#f4f6ff','#73f8b5','#61e8ff','#e2a1ff','#ffdb57'];
const shore = new Image();
shore.src = '/riverbank.png';
const palette = { k:'#0d1638', w:'#fffde9', s:'#abc8f4', b:'#5c77a4', a:'#ffbf24', r:'#b62643', h:'#ff5661', o:'#f18014' };

export function makeRiver(canvas, chime) {
  const c = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let width, height, previous = 0, anim, frame, lastCue, then = -1;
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

  function bird(x,y,t,speed) {
    const bob = Math.sin(t*.004) + speed*Math.sin(t*.025)*1.6;
    const kick = Math.sin(t*(speed ? .022 : .003));
    c.save();
    c.translate(Math.round(x),Math.round(y+bob));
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

  function river(t, travel) {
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
      rect(x,y,2+i%12+depth*9,1,i%9?'#70bcef':'#ffc996');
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

  function draw(now) {
    if (!canvas.isConnected) return;
    const reduced = motion.matches;
    const t = reduced ? 0 : now;
    if (!reduced) frame = requestAnimationFrame(draw);
    if (!reduced && now-then < 30) return;
    then = now;
    const scale = Math.max(1.5,Math.min(3,canvas.clientWidth/475));
    const w = Math.round(canvas.clientWidth/scale);
    const h = Math.round(canvas.clientHeight/scale);
    if (w !== width || h !== height) {
      canvas.width = width = w;
      canvas.height = height = h;
      c.imageSmoothingEnabled = false;
    }
    const level = anim?.level || 0;
    const elapsed = reduced ? Infinity : now-(anim?.start || 0);
    const duration = 360 + level*60;
    const p = level ? Math.min(1,elapsed/duration) : 1;
    const progress = .5-.5*Math.cos(p*Math.PI);
    const travel = previous + level*progress;
    const speed = level ? Math.sin(p*Math.PI) : 0;
    const fraction = .20 + travel*.024 + speed*.055;
    const x = width*fraction;
    const y = height*.655+Math.sin(t*.003)*1.2;
    river(t,travel);
    const color = colors[level];
    const tick = Math.floor(level*progress);
    if (tick>lastCue && level) {
      lastCue=tick;
      chime([395*2**(tick/5)]);
    }
    if (level) {
      for(let i=0;i<55;i++){
        const age=(t/690+i*.037)%1;
        const dx = -age*(30+(i%13)*8)*speed;
        const dy = (age*age-age)*(i%7*8+20)*speed;
        c.globalAlpha=(1-age)*speed;
        rect(x-14+dx,y+dy+Math.cos(i)*3,1+i%4,1+i%2,i%2?color:'#dffaff');
      }
      if (p===1 && !reduced) {
        const age=(elapsed-duration)/440;
        if(age<1) for(let i=0;i<level*13;i++) {
          c.globalAlpha=1-age;
          rect(x+Math.cos(i*139)*(15+age*(22+i%85)),y-10-age*(40+i%75)+age*age*98,2,2+i%3,i%3?color:'#fff');
        }
      }
    }
    c.globalAlpha=1;
    bird(x,y,t,speed);
    if(tag) {
      tag.classList.toggle('landed', p===1);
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
    update(round, label, celebrate) {
      tag=label;
      const results=round.results;
      anim=tag && celebrate ? {start:performance.now(),level:rarity(results.at(-1))} : null;
      previous=results.reduce((n,r)=>n+rarity(r),0)-(anim?.level||0);
      lastCue=-1;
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
