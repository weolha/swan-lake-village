// 소리. 첫 누름 뒤에 켜고 M으로 끈다. 평소 음악은 원본 그대로(크기 1), 맵을 옮길 때만 거르기를 건다. 효과음은 top-pixel/src/audio.js의 것에 포탈·말 걸기를 더했다
let C, mus, fxb, noise, name = '', src, gen = 0, muted = false; try { muted = localStorage.getItem('world-mute') === '1'; } catch { }
const bufs = {}; const get = n => bufs[n] ??= fetch('audio/' + n + '.mp3').then(r => r.arrayBuffer()).then(b => C.decodeAudioData(b));
/** 곡 바꾸기: 앞 곡은 물에 잠기듯 먹먹해지며 빠지고, 새 곡이 그 위로 올라온다 */
async function play(n, len = 1.6) { const g = ++gen, b = await get(n).catch(e => console.log('음악을 못 켰다', e.message)); if (!b || g !== gen) return; const t = C.currentTime, d = b.getChannelData(0); if (src) { const o = src; o.f.frequency.cancelScheduledValues(t); o.f.frequency.setValueAtTime(16000, t); o.f.frequency.exponentialRampToValueAtTime(220, t + len); o.g.gain.cancelScheduledValues(t); o.g.gain.setValueAtTime(o.g.gain.value, t); o.g.gain.linearRampToValueAtTime(0, t + len * 1.15); o.s.stop(t + len * 1.2); }
  let i = d.length - 1; while (i > 0 && Math.abs(d[i]) < .004) i--; const s = C.createBufferSource(), f = C.createBiquadFilter(), a = C.createGain(); s.buffer = b; s.loop = true; s.loopEnd = Math.min(d.length, i + b.sampleRate * .15) / b.sampleRate; f.type = 'lowpass'; f.frequency.value = 20000; const first = !src; a.gain.setValueAtTime(first ? 1 : 0, t); if (!first) { a.gain.setValueAtTime(0, t + len * .45); a.gain.linearRampToValueAtTime(1, t + len); } s.connect(f).connect(a).connect(mus); s.start(first ? t : t + len * .45); src = { s, f, g: a }; window.MUSIC = n; }
/** 미리 받아 둔다 */ export const ready = n => { if (C) get(n); };
export function wake() { if (C) { if (C.state === 'suspended') C.resume(); return; } C = new AudioContext(); mus = C.createGain(); mus.gain.value = muted ? 0 : 1; mus.connect(C.destination); fxb = C.createGain(); fxb.gain.value = .45; fxb.connect(C.destination); window.AC = C; noise = C.createBuffer(1, C.sampleRate, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; if (name) play(name); }
export function music(n, len) { if (n === name) return; name = n; if (C) play(n, len); }
export const mute = () => { muted = !muted; try { localStorage.setItem('world-mute', muted ? '1' : '0'); } catch { } if (C) mus.gain.setTargetAtTime(muted ? 0 : 1, C.currentTime, .02); return muted; }; export const isMuted = () => muted;
/** 바람·나무 긁는 소리: 걸러 낸 잡음 */
const hiss = (t, len, f0, f1, q, g, type = 'bandpass') => { const s = C.createBufferSource(), f = C.createBiquadFilter(), a = C.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + Math.min(.012, len * .2)); a.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(f).connect(a).connect(fxb); s.start(t, Math.random() * .4, len + .02); };
const tone = (t, len, f0, f1, g, type = 'triangle') => { const o = C.createOscillator(), a = C.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .004); a.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(a).connect(fxb); o.start(t); o.stop(t + len + .02); };
let step = 0; const PENTA = [587.3, 698.5, 784, 880, 1046.5];
const S = {
  slash: t => { const u = .92 + Math.random() * .16; hiss(t, .16, 900 * u, 4200 * u, 1.4, .42); hiss(t, .09, 2600 * u, 1500, 6, .16); tone(t, .11, 440 * u, 700 * u, .05, 'sawtooth'); },
  hit: t => { const f = PENTA[step++ % 5]; tone(t, .10, 190, 70, .62); hiss(t, .06, 1900, 500, .9, .55); tone(t, .26, f, f * .995, .16); tone(t, .14, f * 2.01, f * 2, .06); },
  hurt: t => { tone(t, .26, 330, 110, .30, 'sawtooth'); tone(t, .16, 140, 50, .55); hiss(t, .12, 900, 250, .8, .4); },
  roll: t => { hiss(t, .26, 380, 1100, 1.1, .34); tone(t + .20, .06, 150, 80, .22); },
  warn: t => { tone(t, .16, 233, 220, .13, 'square'); tone(t + .13, .20, 233, 208, .13, 'square'); },
  slam: t => { tone(t, .5, 105, 30, .95, 'sine'); hiss(t, .32, 1400, 120, .6, .75, 'lowpass'); for (let i = 0; i < 4; i++) hiss(t + .05 + i * .05, .05, 2400 - i * 300, 900, 3, .14); },
  feather: t => { hiss(t, .07, 5200, 1700, 3, .22); tone(t + .02, .07, 980, 420, .10); },
  sweep: t => { hiss(t, .55, 160, 1500, .8, .85); hiss(t + .12, .4, 2600, 500, 1.2, .25); },
  screech: t => { tone(t, .5, 1250, 520, .10, 'sawtooth'); tone(t, .5, 1290, 500, .10, 'sawtooth'); hiss(t, .45, 3200, 1200, 2, .25); },
  fall: t => { [392, 349.2, 311.1, 233.1].forEach((f, i) => tone(t + i * .16, .4, f, f * .98, .20)); },
  portal: t => { for (let i = 0; i < 9; i++) { const f = 293.7 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][i] / 12); tone(t + i * .11, .5, f, f * 1.01, .13); } hiss(t, 1.5, 200, 2600, 1.2, .35); }, out: t => { for (let i = 0; i < 7; i++) { const f = 880 * 2 ** (-[0, 3, 5, 8, 12, 15, 17][i] / 12); tone(t + i * .1, .5, f, f, .12); } hiss(t, 1.2, 2200, 200, 1.2, .3); }, talk: t => { tone(t, .07, 660, 700, .12); tone(t + .07, .09, 880, 900, .1); }, step: t => hiss(t, .035, 1300, 700, 1, .05), rise: t => { hiss(t, .9, 300, 1800, .9, .3); tone(t, .8, 220, 440, .07); },
  win: t => { [587.3, 740, 880, 1174.7].forEach((f, i) => { tone(t + i * .11, .5, f, f, .20); tone(t + i * .11, .3, f * 2, f * 2, .05); }); } };
export const sfx = n => { if (C && !muted) S[n]?.(C.currentTime); };
