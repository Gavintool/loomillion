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

  function charge(start,duration) {
    const launch=start+duration;
    for (const [type,from,to,volume] of [
      ['triangle',147,880,.105],
      ['sawtooth',78,440,.039],
      ['sine',294,1760,.03]
    ]) {
      const voice=context.createOscillator();
      const gain=context.createGain();
      voice.type=type;
      voice.connect(gain).connect(output);
      voice.frequency.setValueAtTime(from,start);
      voice.frequency.exponentialRampToValueAtTime(to,launch);
      voice.frequency.exponentialRampToValueAtTime(from*.65,launch+.11);
      gain.gain.setValueAtTime(0,start);
      for (const peak of [.08,.42,.68,.87,1]) {
        const time=start+duration*peak;
        const amplitude=volume*(.45+.55*peak);
        gain.gain.linearRampToValueAtTime(amplitude,time);
        gain.gain.linearRampToValueAtTime(amplitude*.1,time+duration*.07);
      }
      gain.gain.exponentialRampToValueAtTime(.001,launch+.12);
      voice.start(start);
      voice.stop(launch+.13);
    }
    tone(launch,147,.11,.23);
  }

  function checkpoint(tier,landed,launchMs) {
    if (!tier) return play(start=>charge(start,launchMs/1000));
    const hz=[0,587.33,659.26,739.99,880,1174.66][tier];
    return play(start=>{
      tone(start,hz,.083,landed ? 1.2 : .77);
      tone(start,hz*2.004,.021,.36);
      tone(start,hz*3.01,.009,.22);
      if (landed) {
        tone(start+.045,hz/2,.052,1.12);
        tone(start+.095,hz*.75,.034,.95);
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
