/* Recording, and cutting a recording into pieces the speech service can take. */
const RATE = 16000;
export const MAX_SECONDS = 30 * 60;

export const startRecording = async onEnd => {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('This browser cannot record. Please use an up to date Safari or Chrome.');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch (x) { throw new Error(x.name === 'NotAllowedError' ? 'The microphone is switched off for this page. Allow it in your browser\'s settings for ibrija.com, then try again.' : 'No microphone was found.'); }
  const mimeType = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t));
  const rec = new MediaRecorder(stream, { ...(mimeType && { mimeType }), audioBitsPerSecond: 48000 });
  const context = new AudioContext(), meter = context.createAnalyser(), pieces = [];
  context.resume();
  meter.fftSize = 1024;
  context.createMediaStreamSource(stream).connect(meter);
  /* Keeps the screen on, because a phone stops recording when it locks. */
  const awake = await navigator.wakeLock?.request('screen').catch(() => null);
  const buffer = new Float32Array(meter.fftSize), began = performance.now();
  const blob = new Promise(resolve => {
    rec.ondataavailable = e => { if (e.data.size) pieces.push(e.data); };
    rec.onstop = () => {
      stream.getTracks().forEach(t => t.stop()); context.close(); awake?.release();
      resolve(new Blob(pieces, { type: (rec.mimeType || 'audio/mp4').split(';')[0] }));
      onEnd();
    };
  });
  stream.getAudioTracks()[0].onended = () => { if (rec.state !== 'inactive') rec.stop(); };
  rec.start(1000);
  return {
    blob,
    stop: () => { if (rec.state !== 'inactive') rec.stop(); },
    seconds: () => (performance.now() - began) / 1000,
    level: () => { meter.getFloatTimeDomainData(buffer); return Math.min(1, Math.sqrt(buffer.reduce((n, x) => n + x * x, 0) / buffer.length) * 5); },
  };
};

/* One channel at 16 kHz, which is what the speech model listens to. */
export const samples = async blob => {
  const audio = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await blob.arrayBuffer());
  const out = audio.getChannelData(0).slice();
  for (let c = 1; c < audio.numberOfChannels; c++) audio.getChannelData(c).forEach((x, i) => { out[i] += x; });
  return out;
};
const loudness = (d, from, to) => { let n = 0; for (let i = from; i < to; i += 4) n += d[i] * d[i]; return Math.sqrt(n / Math.max(1, (to - from) / 4)); };
export const peaks = (d, n = 64) => {
  const w = d.length / n, all = Array.from({ length: n }, (_, i) => loudness(d, Math.floor(i * w), Math.floor((i + 1) * w)));
  const top = Math.max(...all, 1e-4);
  return all.map(x => Math.round((x / top) * 100));
};
export const seconds = d => d.length / RATE;

/* Pieces of up to a minute, each ending at the quietest moment of its last ten seconds, so no word is cut. */
export const cut = d => {
  const out = [], long = 60 * RATE, step = RATE / 5;
  let at = 0;
  while (d.length - at > long) {
    let best = at + long, quiet = Infinity;
    for (let i = at + 50 * RATE; i + step <= at + long; i += step / 2) {
      const l = loudness(d, i, i + step);
      if (l < quiet) { quiet = l; best = i + step / 2; }
    }
    out.push(d.subarray(at, best)); at = best;
  }
  out.push(d.subarray(at));
  return out;
};
export const wav = d => {
  const v = new DataView(new ArrayBuffer(44 + d.length * 2));
  const word = (at, s) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF'); v.setUint32(4, 36 + d.length * 2, true); word(8, 'WAVEfmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); word(36, 'data'); v.setUint32(40, d.length * 2, true);
  for (let i = 0; i < d.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
  return v.buffer;
};

/* Her own words, minus the ums. Nothing is reworded. */
export const tidy = said => {
  const clean = said.replace(/(^|[\s,])(?:u+m+|u+h+|e+r+m*|h+m+)\b[,.]?(?=\s|$)/gi, '$1')
    .replace(/\s+/g, ' ').replace(/ ([,.!?])/g, '$1').replace(/,{2,}/g, ',').trim().replace(/(^|[.!?] )([a-z])/g, (_, a, b) => a + b.toUpperCase());
  const lines = clean.match(/[^.!?]+(?:[.!?]+|$)\s*/g) ?? [], out = [];
  for (const s of lines) { if (!out.length || out.at(-1).length > 280) out.push(s); else out[out.length - 1] += s; }
  return out.map(s => s.trim()).join('\n\n');
};
