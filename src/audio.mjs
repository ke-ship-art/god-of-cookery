export function createAudio() {
  let context, bus, noise, crowd;
  let enabled=false;
  const constructor=globalThis.AudioContext||globalThis.webkitAudioContext;
  function envelope(at,peak,seconds,dest=bus) {
    const amp=context.createGain();
    amp.gain.setValueAtTime(.0001,at);
    amp.gain.exponentialRampToValueAtTime(peak,at+Math.min(.025,seconds*.2));
    amp.gain.exponentialRampToValueAtTime(.0001,at+seconds);
    amp.connect(dest);
    return amp;
  }
  function tone(at,frequency,end,duration,peak,type='sine') {
    const osc=context.createOscillator();
    osc.type=type;
    osc.frequency.setValueAtTime(frequency,at);
    osc.frequency.exponentialRampToValueAtTime(end,at+duration);
    osc.connect(envelope(at,peak,duration));
    osc.start(at);osc.stop(at+duration+.01);
  }
  function hiss(at,frequency,seconds,volume,type='bandpass') {
    const source=context.createBufferSource();
    source.buffer=noise;
    const filter=context.createBiquadFilter();
    filter.type=type;filter.frequency.value=frequency;filter.Q.value=.9;
    source.connect(filter).connect(envelope(at,volume,seconds));
    source.start(at,Math.random());
    source.stop(at+seconds+.01);
  }
  async function setEnabled(value) {
    enabled=false;
    if (!constructor) return false;
    try {
      if (!context) {
        if (!value) return false;
        context=new constructor();
        bus=context.createGain();
        bus.gain.value=.35;
        const limiter=context.createDynamicsCompressor();
        limiter.threshold.value=-18;
        limiter.ratio.value=6;
        bus.connect(limiter).connect(context.destination);
        noise=context.createBuffer(1,context.sampleRate*4,context.sampleRate);
        const samples=noise.getChannelData(0);
        for (let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
      }
      if (value) { await context.resume();enabled=true; }
      else await context.suspend();
      return enabled;
    } catch { return false; }
  }
  function play(name,offset=0) {
    if (!enabled||!name||context.state!=='running') return;
    const now=context.currentTime+.005+offset;
    if (name==='chop'||name==='knock') {
      hiss(now,1100,.088,.28);
      tone(now,name==='chop'?390:220,110,.083,.12,'triangle');
    } else if (name==='heat-click'||name==='bid-call'||name==='inspect') {
      hiss(now,name==='inspect'?750:1640,.09,.12);
      tone(now,name==='bid-call'?390:280,155,.12,.11,'triangle');
      if(name==='bid-call') tone(now+.075,530,350,.1,.08,'triangle');
    } else if (name==='sizzle') {
      hiss(now,1800,1.18,.24,'highpass');
      for(let i=0;i<9;i++) hiss(now+i*.1,2200+Math.random()*1200,.09,.11);
    } else if (name==='plate-gold'||name==='master') {
      const master=name==='master';
      if (master) {
        hiss(now,2570,.17,.15,'highpass');
        tone(now,492,234,.18,.10,'triangle');
      }
      const root=master?554:659;
      for (const [i,interval] of [1,1.5,2,2.5].entries()) {
        tone(now+i*.063,root*interval,root*interval*.997,.66-i*.055,.115/(1+i*.36));
      }
    } else if (name==='serve') {
      tone(now,1450,1250,.14,.12,'triangle');
      tone(now+.016,2070,2000,.23,.048);
      hiss(now,760,.075,.08);
    } else if (name==='tea') {
      hiss(now,680,.37,.14);
      tone(now+.12,923,800,.24,.08);
      tone(now+.25,1410,1395,.27,.055);
    } else if (name==='lab-reveal') {
      hiss(now,3150,.1,.09);
      tone(now,784,778,.38,.13,'triangle');
      tone(now+.036,1175,1168,.42,.077);
      tone(now+.095,1568,1554,.29,.052);
    } else if (name==='spark') {
      hiss(now,2800,.24,.22,'highpass');
      hiss(now+.07,4100,.09,.09);
      tone(now+.06,880,868,.23,.09,'triangle');
      tone(now+.09,1318,1312,.32,.069);
    } else if (name==='encounter'||name==='combo') {
      const notes=name==='encounter'?[587,740,880,1174]:[659,880,1109];
      notes.forEach((frequency,index)=>tone(now+index*.072,frequency,frequency*.996,.26,.078,'triangle'));
    } else if (name==='toss') {
      hiss(now,2650,.15,.15,'highpass');
      tone(now,890,750,.19,.14,'triangle');
      tone(now+.02,2220,1990,.105,.048);
      tone(now+.105,520,378,.13,.075,'triangle');
    } else if (name==='dry-pan') {
      hiss(now,1900,.42,.29,'highpass');
      for (const offset of [0,.045,.11,.21,.36,.49]) {
        hiss(now+offset,2800+Math.random()*900,.055,.24);
        tone(now+offset,290,95,.048,.037,'triangle');
      }
    } else if (name==='simmer') {
      hiss(now,460,1.5,.12,'lowpass');
      for(let i=0;i<7;i++) tone(now+i*.17,175+i*10,75,.15,.057);
    } else {
      const base=name==='coin'?780:560;
      tone(now,base,base*.99,.6,.13);
      tone(now+.03,base*1.53,base*1.51,.45,.06);
    }
  }
  const cuePriority=['master','spark','encounter','combo','plate-gold','tea','serve','coin','knock','sizzle','simmer'];
  const lastCue=new Map();
  let burstAt=-Infinity;
  function scene(names) {
    if (!enabled||context.state!=='running') return;
    const now=context.currentTime;
    const important=names.some(name=>['master','spark','encounter','combo','tea'].includes(name));
    if (!important&&now<burstAt+.16) return;
    const cues=cuePriority.filter(name=>names.includes(name)&&now-(lastCue.get(name)??-Infinity)>.21).slice(0,3);
    if (!cues.length) return;
    burstAt=now;
    cues.forEach((name,index)=>{
      lastCue.set(name,now);
      play(name,index*.07);
    });
  }
  function ambience(active) {
    if (!context||!bus) return;
    if (!active||!enabled) {
      if (crowd) { for (const node of crowd) node.stop();crowd=null; }
      return;
    }
    if (crowd) return;
    crowd=[];
    for (const [timbre,rhythm,volume] of [[.73,3.1,.086],[1.12,4.6,.067],[1.45,2.35,.05]]) {
      const source=context.createBufferSource();
      source.buffer=noise;
      source.loop=true;
      const amp=context.createGain();
      amp.gain.value=volume;
      for (const [frequency,q,mixLevel] of [[310,1.6,.84],[580,3.7,.65],[960,4.6,.38],[1480,5,.18]]) {
        const formant=context.createBiquadFilter();
        formant.type='bandpass';
        formant.frequency.value=frequency*timbre;
        formant.Q.value=q;
        const mix=context.createGain();
        mix.gain.value=mixLevel;
        source.connect(formant).connect(mix).connect(amp);
      }
      const mod=context.createOscillator(), depth=context.createGain();
      mod.frequency.value=rhythm;
      depth.gain.value=volume*.66;
      mod.connect(depth).connect(amp.gain);
      amp.connect(bus);
      source.start(0,Math.random()*2);
      mod.start();
      crowd.push(source,mod);
    }
  }
  let lastBed=0;
  function bed(jobs) {
    if(!enabled||context.state!=='running'||context.currentTime<lastBed+.72) return;
    lastBed=context.currentTime;
    const now=context.currentTime+.015;
    if (jobs.some(j=>j.stage==='cook'&&j.heat===3)) hiss(now,2350,.74,.077,'highpass');
    if (jobs.some(j=>j.stage==='cook'&&j.heat===1)) {
      hiss(now,420,.62,.078,'lowpass');
      tone(now+.12,175,65,.13,.035);tone(now+.39,207,81,.12,.047);
    }
    if (jobs.some(j=>j.stage==='prep')) {
      for (let i=0;i<3;i++) hiss(now+i*.195,980,.078,.07);
    }
  }
  return {setEnabled,play,scene,ambience,bed,reset:()=>{lastBed=0;}};
}
