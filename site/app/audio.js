// Called once per page, so moving between screens never restarts the track.
export function gameAudio(read,save) {
  let enabled=read('sound')!==false;
  let music=read('music')!==false;
  let context, output, track, activated=false;
  const Context=window.AudioContext || window.webkitAudioContext;

  function playMusic() {
    if (!enabled || !music || document.hidden) return;
    if (!track) {
      track=new Audio('/river.mp3');
      track.loop=true;
    }
    if (track.paused) track.play()?.catch(()=>{}); // Retry on the next gesture.
  }

  function unlock() {
    if (!enabled || document.hidden) return;
    activated=true;
    try {
      if (navigator.audioSession && navigator.audioSession.type!=='playback')
        navigator.audioSession.type='playback';
    } catch { /* The browser owns audio routing. */ }
    try {
      if (Context && (!context || context.state==='closed')) {
        context=new Context();
        output=context.createGain();
        output.connect(context.destination);
        // Start a one-frame silent source inside the first user gesture on WebKit.
        const primer=context.createBufferSource();
        primer.buffer=context.createBuffer(1,1,context.sampleRate);
        primer.connect(output);
        primer.start();
      }
      if (context) {
        if (context.state!=='running') context.resume().catch(()=>{});
        output.gain.value=1;
      }
    } catch { /* Music can still play if Web Audio is unavailable. */ }
    playMusic();
  }

  function pause() {
    track?.pause();
    if (output) output.gain.value=0;
    if (context && context.state!=='closed') context.suspend().catch(()=>{});
    try {
      if (navigator.audioSession?.type==='playback') navigator.audioSession.type='auto';
    } catch { /* Optional browser API. */ }
  }
  function gesture(event) {
    if (event.target.closest?.('[data-action="sound"],[data-action="music"]')) return;
    if (!activated || context?.state!=='running' || (music && track?.paused)) unlock();
  }
  for (const type of ['touchend','pointerup','keydown','click'])
    document.addEventListener(type,gesture,{capture:true,passive:true});
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) pause();
    else if (activated) unlock();
  });
  window.addEventListener('pagehide',pause);
  window.addEventListener('pageshow',()=>{if (activated) unlock();});

  async function play(schedule) {
    if (!enabled || document.hidden || !context) return;
    // A tap may reach the game before WebKit finishes resuming audio.
    if (context.state!=='running') {
      const requested=performance.now();
      try { await context.resume(); } catch { return; }
      if (!enabled || document.hidden || context.state!=='running' || performance.now()-requested>500) return;
    }
    schedule(context.currentTime);
  }

  function tone(start,hz,volume,decay,type='sine') {
    const oscillator=context.createOscillator();
    const gain=context.createGain();
    oscillator.type=type;
    oscillator.frequency.value=hz;
    oscillator.connect(gain).connect(output);
    gain.gain.setValueAtTime(0,start);
    gain.gain.linearRampToValueAtTime(volume,start+.006);
    gain.gain.exponentialRampToValueAtTime(.001,start+decay);
    oscillator.start(start);
    oscillator.stop(start+decay+.01);
  }

  function chime(notes) {
    return play(start=>notes.forEach((hz,i)=>tone(start+i*.09,hz,.13,.29,'triangle')));
  }

  const checkpointHz=[440,587.33,659.26,739.99,880,1174.66];

  function rise(start,duration,from,to,volume) {
    const voice=context.createOscillator();
    const gain=context.createGain();
    voice.connect(gain).connect(output);
    voice.frequency.setValueAtTime(from,start);
    voice.frequency.exponentialRampToValueAtTime(to,start+duration);
    gain.gain.setValueAtTime(0,start);
    gain.gain.linearRampToValueAtTime(volume,start+duration*.85);
    gain.gain.exponentialRampToValueAtTime(.001,start+duration+.24);
    voice.start(start);
    voice.stop(start+duration+.25);
  }

  function checkpoint(tier,landed,launchMs) {
    const hz=checkpointHz[tier];
    return play(start=>{
      if (!tier) {
        const duration=launchMs/1000;
        tone(start,220,.066,.57);
        tone(start,440,.017,.3);
        tone(start+duration*.32,293.66,.052,.52);
        tone(start+duration*.65,369.99,.046,.48);
        rise(start,duration,246.94,hz,.048);
        tone(start+duration,hz,.076,.72);
        tone(start+duration+.075,hz*2,.016,.55);
        return;
      }
      tone(start,hz,.078+tier*.005,landed ? 1.2 : .77);
      tone(start,hz*2.004,.02,.36);
      tone(start,hz*3.01,.007,.22);
      if (landed) {
        tone(start+.045,hz/2,.052,1.12);
        tone(start+.095,hz*.75,.034,.95);
        if (tier>=3) tone(start+.14,hz*1.5,.026,.8);
        if (tier===5) tone(start+.21,hz*2,.022,1.05);
      } else {
        rise(start,.45,hz/2,checkpointHz[tier+1]/2,.028+tier*.006);
        tone(start+.23,hz*1.001,.012+tier*.003,.44);
        if (tier>=3) tone(start+.345,hz*2,.012,.34);
      }
    });
  }

  return {
    chime,
    checkpoint,
    get enabled(){return enabled;},
    get playingMusic(){return enabled && music;},
    toggleSound() {
      enabled=!enabled;
      save('sound',enabled);
      if (!enabled) return pause();
      unlock();
      chime([650,810]);
    },
    toggleMusic() {
      music=!(enabled && music);
      save('music',music);
      if (!music) {track?.pause();return;}
      enabled=true;
      save('sound',true);
      unlock();
    }
  };
}
