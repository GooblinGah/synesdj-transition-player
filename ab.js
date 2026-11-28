'use strict';

const byId = id => document.getElementById(id);
const takeLabels = {random:'random noise shaping', adversarial:'adversarial noise shaping'};
const format = time => Math.floor(time / 60) + ':' + String(Math.floor(time % 60)).padStart(2,'0');
let trials = [], index = 0, chosen = 0, revision = 0;
let audio, buffers, sources = [], gains = [], playing = false, position = 0, began = 0, loading = false;
const trial = () => trials[index];
const now = () => playing ? Math.min(trial().duration, position + Math.max(0, audio.currentTime - began)) : position;
const setMessage = msg => { byId('message').textContent = msg; };

function stop() {
  position = now();
  playing = false;
  for (const source of sources) { source.onended = null; source.stop(); source.disconnect(); }
  for (const node of gains) node.disconnect();
  sources = []; gains = [];
}
function redraw() {
  byId('seek').value = now();
  byId('now').textContent = format(now());
  byId('play').classList.toggle('playing', playing);
  byId('play').setAttribute('aria-label', playing ? 'Pause' : 'Play');
}
function start() {
  if (position >= trial().duration - .01) position = 0;
  began = audio.currentTime + .025;
  gains = buffers.map((_,i) => {
    const node = audio.createGain();
    node.gain.value = Number(i === chosen); node.connect(audio.destination); return node;
  });
  sources = buffers.map((buffer,i) => {
    const source = audio.createBufferSource(); source.buffer = buffer;
    source.connect(gains[i]); source.start(began, position); return source;
  });
  playing = true;
  sources[0].onended = () => { stop(); position = trial().duration; redraw(); };
  redraw();
}
function seekTo(time) {
  const resume = playing;
  stop(); position = Math.min(trial().duration, Math.max(0,time));
  if (resume && position < trial().duration) start();
  redraw();
}
async function toggle() {
  if (playing) { stop(); redraw(); return; }
  if (loading) return;
  const token = revision;
  try {
    loading = true; byId('play').disabled = true;
    audio ||= new AudioContext();
    await audio.resume();
    if (token !== revision) return;
    if (!buffers) {
      setMessage('Loading both mixes…');
      const item = trial();
      const decoded = await Promise.all(item.order.map(async method => {
        const response = await fetch('blind/' + item.slug + '-' + method + '.flac');
        if (!response.ok) throw new Error('audio');
        return audio.decodeAudioData(await response.arrayBuffer());
      }));
      if (token !== revision) return;
      buffers = decoded;
    }
    if (token === revision) { setMessage(''); start(); }
  } catch { if (token === revision) setMessage('Audio could not load. Press play to retry.'); }
  finally { if (token === revision) { loading = false; byId('play').disabled = false; } }
}
function selectTake(take) {
  chosen = take;
  document.querySelectorAll('[data-take]').forEach((el,i) => el.setAttribute('aria-pressed',String(i === take)));
  if (playing) gains.forEach((node,i) => {
    const t = audio.currentTime, gain = node.gain;
    gain.cancelScheduledValues(t); gain.setValueAtTime(gain.value, t);
    gain.linearRampToValueAtTime(Number(i === chosen), t + .012);
  });
}
function reveal() {
  const item = trial();
  document.querySelectorAll('[data-vote]').forEach(el => el.setAttribute('aria-pressed',String(el.dataset.vote === item.vote)));
  byId('answer').textContent = item.vote === undefined ? 'Choose to reveal the methods. Your choice stays in this tab.' :
    'Mix A used ' + item.labels[item.order[0]] + '. Mix B used ' + item.labels[item.order[1]] + '.';
}
function select(i) {
  stop(); index = i; revision++; buffers = null; loading = false; position = 0;
  const item = trial();
  byId('track').textContent = item.title;
  const direct = byId('direct-mix');
  direct.hidden = !item.direct || !Object.hasOwn(item.labels, item.direct.arm);
  if (!direct.hidden) {
    direct.href = 'blind/' + item.slug + '-' + item.direct.arm + '.flac';
    direct.textContent = item.direct.label;
  } else {
    direct.removeAttribute('href');
    direct.textContent = '';
  }
  byId('blend').textContent = 'Transition ' + format(item.overlap[0]) + '–' + format(item.overlap[1]);
  byId('seek').max = item.duration; byId('end').textContent = format(item.duration);
  [...byId('trials').children].forEach((el,n) => el.setAttribute('aria-pressed',String(n === i)));
  byId('play').disabled = false; setMessage(''); selectTake(0); reveal(); redraw();
}
document.querySelectorAll('[data-take]').forEach(el => el.onclick = () => selectTake(+el.dataset.take));
document.querySelectorAll('[data-vote]').forEach(el => el.onclick = () => {
  if (trials.length) { trial().vote = el.dataset.vote; reveal(); }
});
byId('play').onclick = toggle;
byId('seek').oninput = e => { if (trials.length) seekTo(+e.target.value); };
byId('jump').onclick = () => { if (trials.length) seekTo(trial().overlap[0]); };
setInterval(() => { if (playing) redraw(); },100);
(async () => {
  try {
    const response = await fetch('blind/trials.json?v=12');
    if (!response.ok) throw new Error('trials');
    trials = await response.json();
    trials.forEach((item,i) => {
      const flip = crypto.getRandomValues(new Uint8Array(1))[0] & 1;
      item.labels = item.methods || takeLabels;
      const methods = Object.keys(item.labels);
      item.order = flip ? methods.reverse() : methods;
      const btn = document.createElement('button');
      btn.className = 'pick'; btn.textContent = item.title; btn.onclick = () => select(i);
      byId('trials').append(btn);
    });
    const requested = new URLSearchParams(location.search).get('pair');
    select(Math.max(0, trials.findIndex(item => item.slug === requested)));
  } catch { setMessage('The listening test could not load. Refresh to retry.'); }
})();
