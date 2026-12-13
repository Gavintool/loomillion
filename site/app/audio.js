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

  async function chime(notes) {
    if (!enabled || document.hidden || !context) return;
    // A tap may reach the game before WebKit finishes resuming audio.
    if (context.state!=='running') {
      const requested=performance.now();
      try { await context.resume(); } catch { return; }
      if (!enabled || document.hidden || context.state!=='running' || performance.now()-requested>500) return;
    }
    notes.forEach((hz,i)=>{
      const start=context.currentTime+i*.09;
      const oscillator=context.createOscillator();
      const gain=context.createGain();
      oscillator.type='triangle';
      oscillator.frequency.value=hz;
      oscillator.connect(gain).connect(output);
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(.13,start+.006);
      gain.gain.exponentialRampToValueAtTime(.001,start+.29);
      oscillator.start(start);
      oscillator.stop(start+.30);
    });
  }

  return {
    chime,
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
