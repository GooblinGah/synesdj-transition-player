'use strict';

const mediaRevision = '?v=beat-sync-2';
const tracks = [
  {slug:'homecoming', from:'Homecoming', to:'Silly Watch', artists:'Lil Uzi Vert', color:'#c09bf1', duration:20.77478, blend:[9.72730,17.09229], beats:[9.7273,10.1898,10.6498,11.1098,11.5698,12.0298,12.4923,12.9598,13.4248,13.8798,14.3348,14.7998,15.2648,15.7198,16.1723,16.6298,17.0923]},
  {slug:'off-the-wall', from:'Off the Wall', to:'Afro House (Remix 2)', artists:'Michael Jackson / Dj Gelson Gelson Official', color:'#e89656', duration:23.12141, blend:[11.03934,19.09934], beats:[11.03934,11.54434,12.04934,12.54934,13.04934,13.54934,14.05434,14.56434,15.06934,15.56934,16.06934,16.57434,17.08434,17.59434,18.10434,18.60434,19.09934]},
  {slug:'no-bystanders', from:'NO BYSTANDERS', to:'x2', artists:'Travis Scott / Lil Uzi Vert', color:'#55c7ad', duration:17.95578, blend:[8.13317,14.67068], beats:[8.13317,8.54067,8.95067,9.36067,9.77067,10.18067,10.58817,10.99067,11.39317,11.80067,12.21067,12.62067,13.03067,13.44067,13.85067,14.26067,14.67067]},
];
const lanes = [['vocals','#c5a3ff'],['drums','#f6a36c'],['bass','#63d4bc'],['other','#8dacff']];
const el = id => document.getElementById(id);
const seek = el('seek');
const canvas = el('waves');
const ctx = canvas.getContext('2d');
const meters = document.querySelectorAll('.labels i');
const play = el('play');
const players = {stems:new Audio(), crossfade:new Audio()};
const cachedWaves = new Map();
let selected = 0;
let version = 'stems';
let waves;
let frame = 0;
let revision = 0;

const current = () => players[version];
const track = () => tracks[selected];
const clock = seconds => Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2,'0');
const length = () => Number.isFinite(current().duration) ? current().duration : (waves?.duration || track().duration);

function draw() {
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!width || !height || !ctx) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(width*dpr) || canvas.height !== Math.round(height*dpr)) {
    canvas.width = Math.round(width*dpr);
    canvas.height = Math.round(height*dpr);
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,width,height);
  const duration = length();
  const [start,end] = track().blend.map(time => width * time / duration);
  ctx.fillStyle = '#b69cda12';
  ctx.fillRect(start,0,end-start,height);
  const row = height / lanes.length;
  lanes.forEach(([name,color],index) => {
    const mid = (index + 0.5)*row;
    ctx.fillStyle = '#3a3741';
    ctx.fillRect(0, mid, width, 1);
    const values = waves?.stems[name];
    const bin = values && Math.min(values.length-1, Math.floor(current().currentTime/waves.hopSeconds));
    const activity = values && !current().paused ? values[bin] / 255 : 0;
    meters[index].style.transform = 'scaleX(' + activity + ')';
    if (!values) return;
    ctx.fillStyle = color;
    for (let x=0; x<width; x+=3) {
      const first = Math.min(values.length-1, Math.floor(x / width * values.length));
      const last = Math.min(values.length, Math.max(first+1, Math.ceil((x+3) / width * values.length)));
      let peak = 0;
      for (let i=first; i<last; i++) peak = Math.max(peak,values[i]);
      const h = peak / 255 * row * .79;
      if (h > 0.4) ctx.fillRect(x,mid-h/2,2,h);
    }
  });
  track().beats.forEach((beat, index) => {
    const isBar = index % 4 === 0;
    const isDrumHandoff = version === 'stems' && index === 8;
    ctx.fillStyle = isDrumHandoff ? '#f6a36c' : (isBar ? '#ffffff55' : '#ffffff88');
    ctx.fillRect(width * beat / duration, 0, 1, isBar ? height : 5);
  });
  ctx.fillStyle = '#faf6ff';
  ctx.fillRect(Math.min(width-2,current().currentTime/duration*width),0,2,height);
}

function update() {
  const a = current(), total = length();
  seek.max = String(total);
  seek.value = String(a.currentTime);
  seek.setAttribute('aria-valuetext',clock(a.currentTime) + ' of ' + clock(total));
  el('now').textContent = clock(a.currentTime);
  el('end').textContent = clock(total);
  const playing = !a.paused && !a.ended;
  play.classList.toggle('playing',playing);
  play.setAttribute('aria-label',playing ? 'Pause' : 'Play');
  draw();
  if (frame) cancelAnimationFrame(frame);
  frame = 0;
  if (playing && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    frame = requestAnimationFrame(update);
  }
}

async function loadWaves() {
  const token = ++revision;
  const key = track().slug + '-' + version;
  waves = cachedWaves.get(key);
  el('message').textContent = '';
  update();
  if (waves) return;
  try {
    const response = await fetch('waveforms/' + key + '.json' + mediaRevision);
    if (!response.ok) throw new Error('Waveform unavailable');
    const data = await response.json();
    cachedWaves.set(key,data);
    if (token === revision) { waves = data; update(); }
  } catch {
    if (token === revision) el('message').textContent = 'The waveform could not load. You can still play the clip.';
  }
}

async function start() {
  const player = current();
  try {
    if (player.ended) player.currentTime = 0;
    const playback = player.play();
    update();
    await playback;
  } catch (error) {
    if (player === current() && error.name !== 'AbortError') el('message').textContent = 'Audio could not start. Press play to retry.';
  }
}

function loadTrack(index) {
  const resume = !current().paused && !current().ended;
  for (const player of Object.values(players)) player.pause();
  selected = index;
  const item = track();
  for (const [key,player] of Object.entries(players)) {
    player.src = 'audio/' + item.slug + '-' + key + '.wav' + mediaRevision;
    player.load();
  }
  el('title').textContent = item.from + ' → ' + item.to;
  el('artists').textContent = item.artists;
  el('blend').textContent = 'Blend ' + clock(item.blend[0]) + '–' + clock(item.blend[1]);
  [...el('library').children].forEach((btn,i) => btn.setAttribute('aria-pressed',String(i === index)));
  loadWaves();
  if (resume) start();
}

tracks.forEach((item,index) => {
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'pick'; btn.style.setProperty('--tint',item.color);
  const sleeve = document.createElement('span'); sleeve.className = 'sleeve'; sleeve.setAttribute('aria-hidden','true');
  const text = document.createElement('span'), from = document.createElement('strong'), to = document.createElement('small');
  from.textContent = item.from; to.textContent = 'into ' + item.to;
  text.append(from,to); btn.append(sleeve,text);
  btn.addEventListener('click',() => { if (index !== selected) loadTrack(index); });
  el('library').append(btn);
});

for (const player of Object.values(players)) {
  player.preload = 'metadata';
  for (const name of ['loadedmetadata','timeupdate','play','pause','ended','seeked']) {
    player.addEventListener(name,() => { if (player === current()) update(); });
  }
}
for (const btn of document.querySelectorAll('[data-version]')) {
  btn.addEventListener('click',() => {
    if (version === btn.dataset.version) return;
    const old = current(), time = old.currentTime, resume = !old.paused && !old.ended;
    old.pause();
    version = btn.dataset.version;
    current().currentTime = time;
    document.querySelectorAll('[data-version]').forEach(b => b.setAttribute('aria-pressed',String(b === btn)));
    loadWaves();
    if (resume) start();
  });
}
play.addEventListener('click',() => current().paused ? start() : current().pause());
seek.addEventListener('input',() => { current().currentTime = Number(seek.value); update(); });
canvas.addEventListener('click',e => {
  const box = canvas.getBoundingClientRect();
  current().currentTime = Math.min(1, Math.max(0,(e.clientX-box.left)/box.width)) * length();
  update();
});
new ResizeObserver(draw).observe(canvas);
document.addEventListener('visibilitychange',update);
loadTrack(0);
