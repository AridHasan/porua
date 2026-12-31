// Small synthesized sounds. No audio files to download.
import { state } from './core.js';
let ac; const note = (f, at, len, type = 'triangle', v = .12) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len); };
const S = { yes: () => { note(660, 0, .14); note(990, .09, .22); }, no: () => note(210, 0, .2, 'sine', .1), tap: () => note(520, 0, .06, 'sine', .05), win: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * .1, .3)) };
let still = false; /** Inside a lesson nothing makes a sound by itself. */ export const calm = v => { still = v; };
export function sound(n) { if (!state.sound || still) return; try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); S[n](); } catch {} }
/** One musical note, heard even when the small effects are switched off, because the music course needs it. */
export function tone(f, len = .4, type = 'triangle', v = .22) { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); note(f, 0, len, type, v); } catch {} }
