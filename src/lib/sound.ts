import type { Song, SongEvent } from './songs';
import { asset } from './asset';

let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(value: boolean) {
  muted = value;
}

/** Must be called from a user gesture (e.g. the Start tap) so mobile browsers allow audio. */
export function unlockAudio() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  // iOS (especially a home-screen PWA) only truly unlocks once an actual node
  // has played inside a user gesture — resume() alone leaves it silent.
  if (!unlockKicked && ctx.state !== 'closed') {
    unlockKicked = true;
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      unlockKicked = false;
    }
  }
}

let unlockKicked = false;
let unlockInstalled = false;

/**
 * Make audio resilient on mobile: resume the context on the first touch/click
 * anywhere, and again whenever the app returns to the foreground (iOS suspends
 * audio when backgrounded or when launched from the home screen). Call once at
 * startup; idempotent.
 */
export function installAudioUnlock() {
  if (unlockInstalled || typeof document === 'undefined') return;
  unlockInstalled = true;
  const resume = () => unlockAudio();
  document.addEventListener('pointerdown', resume, { passive: true });
  document.addEventListener('touchend', resume, { passive: true });
  document.addEventListener('click', resume, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && ctx && ctx.state === 'suspended') {
      void ctx.resume();
    }
  });
  const warm = () => {
    preloadVoices();
    document.removeEventListener('pointerdown', warm);
  };
  document.addEventListener('pointerdown', warm, { passive: true });
}

function playNote(frequency: number, startAt: number, duration: number, gainValue: number) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0, startAt);
  gain.gain.linearRampToValueAtTime(gainValue, startAt + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + duration + 0.05);
}

/** Cheerful ascending arpeggio + closing chord. */
export function playCelebration() {
  if (muted) return;
  unlockAudio();
  if (!ctx) return;

  const now = ctx.currentTime;

  // "Pop!" as the character bursts out of its hiding spot
  const pop = ctx.createOscillator();
  const popGain = ctx.createGain();
  pop.type = 'sine';
  pop.frequency.setValueAtTime(260, now);
  pop.frequency.exponentialRampToValueAtTime(880, now + 0.09);
  popGain.gain.setValueAtTime(0.3, now);
  popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
  pop.connect(popGain).connect(ctx.destination);
  pop.start(now);
  pop.stop(now + 0.2);

  const arpeggio = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
  arpeggio.forEach((freq, i) => {
    playNote(freq, now + 0.15 + i * 0.13, 0.45, 0.25);
    playNote(freq * 1.5, now + 0.15 + i * 0.13, 0.45, 0.06); // sparkle a fifth up
  });
  // Final chord
  const chordAt = now + 0.15 + arpeggio.length * 0.13 + 0.05;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq) => {
    playNote(freq, chordAt, 1.1, 0.12);
  });
}

/** A short white-noise buffer for water/cheer textures. */
function noiseBuffer(seconds: number): AudioBuffer {
  const len = Math.floor(ctx!.sampleRate * seconds);
  const buf = ctx!.createBuffer(1, len, ctx!.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

/** Whooshy toilet flush: swirling band-passed water noise + a low gurgle. */
export function playFlush() {
  if (muted) return;
  unlockAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const dur = 2;

  // Swirling water — noise through a bandpass that sweeps up then drains back down.
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer(dur);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.Q.value = 1.2;
  band.frequency.setValueAtTime(420, now);
  band.frequency.exponentialRampToValueAtTime(1500, now + 0.7);
  band.frequency.exponentialRampToValueAtTime(280, now + dur);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0, now);
  nGain.gain.linearRampToValueAtTime(0.16, now + 0.2);
  nGain.gain.setValueAtTime(0.16, now + dur - 0.5);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  noise.connect(band).connect(nGain).connect(ctx.destination);
  noise.start(now);
  noise.stop(now + dur);

  // Gurgle — a low sine wobbling under the swirl.
  const gurgle = ctx.createOscillator();
  const gGain = ctx.createGain();
  gurgle.type = 'sine';
  gurgle.frequency.setValueAtTime(95, now);
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 7;
  lfoGain.gain.value = 28;
  lfo.connect(lfoGain).connect(gurgle.frequency);
  gGain.gain.setValueAtTime(0, now);
  gGain.gain.linearRampToValueAtTime(0.07, now + 0.3);
  gGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  gurgle.connect(gGain).connect(ctx.destination);
  gurgle.start(now);
  gurgle.stop(now + dur);
  lfo.start(now);
  lfo.stop(now + dur);
}

/** Happy "yeaahhh" cheer: a crowd-ish noise swell + a bright chord sliding up. */
export function playCheer() {
  if (muted) return;
  unlockAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const dur = 1.3;

  // Crowd swell.
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer(dur);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 0.8;
  bp.frequency.setValueAtTime(700, now);
  bp.frequency.linearRampToValueAtTime(1700, now + 0.5);
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0, now);
  ng.gain.linearRampToValueAtTime(0.12, now + 0.25);
  ng.gain.setValueAtTime(0.12, now + 0.7);
  ng.gain.exponentialRampToValueAtTime(0.001, now + dur);
  noise.connect(bp).connect(ng).connect(ctx.destination);
  noise.start(now);
  noise.stop(now + dur);

  // Bright "yeah!" chord that scoops up into a major triad.
  for (const f of [392, 523.25, 659.25]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f * 0.8, now);
    osc.frequency.linearRampToValueAtTime(f, now + 0.3);
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.06, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1);
    osc.connect(gain).connect(lp).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.05);
  }
}

/* --- Looped countdown songs (see songs.ts for the library) --- */

/**
 * A master bus per audio context: notes feed a compressor (to glue the loop
 * and tame peaks) and a gentle reverb send (so notes ring and blend instead
 * of sounding bare). Cached per context so the offline render and the live
 * app share the exact same sound.
 */
interface MasterBus {
  /** Song notes feed this. */
  music: GainNode;
  /** One-shot effects (celebration, potty sounds) feed this directly. */
  dry: AudioNode;
  reverb: AudioNode;
}
const masterBuses = new WeakMap<BaseAudioContext, MasterBus>();

/** Synthesized impulse response: white noise with an exponential decay tail. */
function makeImpulse(ac: BaseAudioContext, seconds: number, decay: number): AudioBuffer {
  const len = Math.floor(ac.sampleRate * seconds);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

function getMaster(ac: BaseAudioContext): MasterBus {
  let bus = masterBuses.get(ac);
  if (!bus) {
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 26;
    comp.ratio.value = 3;
    comp.attack.value = 0.006;
    comp.release.value = 0.22;
    comp.connect(ac.destination);

    const conv = ac.createConvolver();
    conv.buffer = makeImpulse(ac, 0.55, 3.4);
    const wet = ac.createGain();
    wet.gain.value = 0.12;
    conv.connect(wet).connect(comp);

    const music = ac.createGain();
    music.gain.value = 1;
    music.connect(comp);

    bus = { music, dry: comp, reverb: conv };
    masterBuses.set(ac, bus);
  }
  return bus;
}

/**
 * Warm bell / celesta note: a bright, fast-decaying attack chime over a softer
 * singing fundamental, lightly detuned for warmth, through a lowpass and into
 * the master bus (dry + reverb send).
 */
export function playSongEvent(target: BaseAudioContext, event: SongEvent, beatS: number, when: number) {
  // Deterministic per-note humanization (hash of time+pitch) so playback
  // breathes a little instead of sounding machine-perfect, while offline
  // renders still match the live app exactly.
  const h = Math.sin(when * 12.9898 + event.freq * 0.017) * 43758.5453;
  const jitter = h - Math.floor(h); // 0..1
  const humanGain = 0.88 + 0.24 * jitter;
  when += jitter * 0.014;

  const duration = Math.min(event.beats * beatS * 0.98, 1.35);
  const master = getMaster(target);

  const filter = target.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = event.voice === 'melody' ? 1900 : 620;
  filter.Q.value = 0.4;
  filter.connect(master.music);
  // Reverb send (a little less for the bass so the low end stays tidy).
  const send = target.createGain();
  send.gain.value = event.voice === 'melody' ? 1 : 0.4;
  filter.connect(send).connect(master.reverb);

  // [freq multiple, peak gain, waveform, decay scale] — bigger decay = shorter.
  const layers: Array<[number, number, OscillatorType, number]> =
    event.voice === 'melody'
      ? [
          [1, event.gain, 'sine', 1],
          [1.003, event.gain * 0.35, 'triangle', 1.2],
          [2, event.gain * 0.18, 'sine', 2.8],
        ]
      : [
          [1, event.gain, 'triangle', 1], // round bass body
          [0.5, event.gain * 0.4, 'sine', 1], // sub for warmth
        ];

  for (const [mult, gainValue, type, decayScale] of layers) {
    const osc = target.createOscillator();
    const gain = target.createGain();
    osc.type = type;
    osc.frequency.value = event.freq * mult;
    const tail = Math.max(0.12, duration / decayScale);
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(gainValue * humanGain, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, when + tail);
    osc.connect(gain).connect(filter);
    osc.start(when);
    osc.stop(when + tail + 0.05);
  }
}

/* --- Play-phone sounds: keypad bells, ringing, and a hello --- */

/** One music-box bell note in the song voice (keypad taps, rings). */
export function playBell(freq: number, gain = 0.14, beats = 1) {
  if (muted) return;
  unlockAudio();
  if (!ctx) return;
  playSongEvent(ctx, { at: 0, freq, beats, gain, voice: 'melody' }, 0.4, ctx.currentTime);
}

/** A cheerful "ring ring": eight quick alternating bells (~1.1s). */
export function playRingBurst() {
  if (muted) return;
  unlockAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  for (let i = 0; i < 8; i++) {
    const freq = i % 2 === 0 ? 659.25 : 523.25; // E5 / C5
    playSongEvent(ctx, { at: 0, freq, beats: 0.35, gain: 0.13, voice: 'melody' }, 0.4, now + i * 0.14);
  }
}

/** A rising two-note "hel-lo!" when a friend picks up. */
export function playHello() {
  if (muted) return;
  unlockAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  playSongEvent(ctx, { at: 0, freq: 523.25, beats: 0.6, gain: 0.16, voice: 'melody' }, 0.4, now);
  playSongEvent(ctx, { at: 0, freq: 659.25, beats: 1.0, gain: 0.14, voice: 'melody' }, 0.4, now + 0.28);
}

/* Lookahead scheduler on the audio clock, so the rhythm never drifts. */
const SONG_LOOKAHEAD_S = 0.3;
const SONG_TICK_MS = 120;

let songTimer = 0;
let activeSong: Song | null = null;
let songLoopStart = 0;
let songEventIndex = 0;

function songSchedulerTick() {
  if (!ctx || !activeSong) return;
  const song = activeSong;
  const horizon = ctx.currentTime + SONG_LOOKAHEAD_S;
  for (;;) {
    if (songEventIndex >= song.events.length) {
      songEventIndex = 0;
      songLoopStart += song.loopBeats * song.beatS * 1.12;
    }
    const event = song.events[songEventIndex];
    const when = songLoopStart + event.at * song.beatS * 1.12;
    if (when > horizon) break;
    if (!muted && when >= ctx.currentTime - 0.05) playSongEvent(ctx, event, song.beatS * 1.12, when);
    songEventIndex += 1;
  }
}

/** Loop a song quietly; notes respect the mute toggle as they're scheduled. */
export function startSong(song: Song) {
  if (activeSong?.id === song.id && songTimer !== 0) return;
  stopSong();
  unlockAudio();
  if (!ctx) return;
  activeSong = song;
  songLoopStart = ctx.currentTime + 0.1;
  songEventIndex = 0;
  songSchedulerTick();
  songTimer = window.setInterval(songSchedulerTick, SONG_TICK_MS);
}

export function stopSong() {
  window.clearInterval(songTimer);
  songTimer = 0;
  activeSong = null;
}

/** A short bubble-pop for taps that need a physical "burst". */
export function playPop() {
  if (muted) return;
  unlockAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(720, now);
  osc.frequency.exponentialRampToValueAtTime(140, now + 0.12);
  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.16);
}

/** Higher-pitch "peek!" for peekaboo reveals. */
export function playPeek() {
  if (muted) return;
  unlockAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  playSongEvent(ctx, { at: 0, freq: 523.25, beats: 0.35, gain: 0.16, voice: "melody" }, 0.4, now);
  playSongEvent(ctx, { at: 0, freq: 783.99, beats: 0.55, gain: 0.16, voice: "melody" }, 0.4, now + 0.14);
}

/** Warm recorded voice. Books keep their own narration; games use a softer speaking voice. */
const VOICE_CLIPS: Record<string, string> = {
  "Trash truck": "/voice/trash-truck.mp3",
  "Digger": "/voice/digger.mp3",
  "Dozer": "/voice/dozer.mp3",
  "Dump truck": "/voice/dump-truck.mp3",
  "Airplane": "/voice/airplane.mp3",
  "School bus": "/voice/school-bus.mp3",
  "They match": "/voice/they-match.mp3",
  "You found it": "/voice/you-found-it.mp3",
  "Peek a boo": "/voice/peekaboo.mp3",
  Peekaboo: "/voice/peekaboo.mp3",
  "Where is the trash truck?": "/voice/wheres-trash.mp3",
  "Where is the digger?": "/voice/wheres-digger.mp3",
  "Where is the airplane?": "/voice/wheres-plane.mp3",
  "Where is the school bus?": "/voice/wheres-bus.mp3",
  "The trash truck picks up the trash.": "/voice/job-trash.mp3",
  "The digger scoops the dirt.": "/voice/job-digger.mp3",
  "The dozer pushes the dirt.": "/voice/job-dozer.mp3",
  "The dump truck dumps the dirt.": "/voice/job-dump.mp3",
  "The airplane flies up high.": "/voice/job-plane.mp3",
  "The school bus is rolling.": "/voice/job-bus.mp3",
  Hi: "/voice/hi.mp3",
  "Hi.": "/voice/hi.mp3",
  "Hi!": "/voice/hi.mp3",
  Red: "/voice/red.mp3",
  Orange: "/voice/orange.mp3",
  Yellow: "/voice/yellow.mp3",
  Green: "/voice/green.mp3",
  Blue: "/voice/blue.mp3",
  Pink: "/voice/pink.mp3",
  "All done": "/voice/all-done.mp3",
  "All done!": "/voice/all-done.mp3",
  "Turn the page.": "/voice/turn-the-page.mp3",
  "Let's find a friend.": "/voice/lets-find.mp3",
  Bunny: "/voice/bunny.mp3",
  "This is Conrad. He is two years old, and this is his story.": "/voice/book/p01.mp3",
  "Baby Charlie is six months old. He is Conrad's little brother.": "/voice/book/p02.mp3",
  "This is cousin Declan. He is fifteen, and he loves to ski.": "/voice/book/p03.mp3",
  "Declan skis down the big Vermont hill, all by himself.": "/voice/book/p04.mp3",
  "Today Declan teaches little Conrad how to ski.": "/voice/book/p05.mp3",
  "Here is Albert, the brown and white dog. He is a good friend.": "/voice/book/p06.mp3",
  "And here is Henry, the white and brown dog. He likes to run.": "/voice/book/p07.mp3",
  "Albert and Henry love to play in the snow together.": "/voice/book/p08.mp3",
  "Conrad sits on the porch and holds baby Charlie so gently.": "/voice/book/p09.mp3",
  "Cousin Declan came to the A-frame to visit Conrad and Charlie.": "/voice/book/p10.mp3",
  "This is our A-frame in Vermont, tucked in the snowy woods.": "/voice/book/p11.mp3",
  "Hello, Vermont. We are here for another adventure.": "/voice/book/p12.mp3",
  "Conrad scoops up the snow and throws a snowball. Whoosh.": "/voice/book/p13.mp3",
  "Conrad clicks on his little skis and gets ready to go.": "/voice/book/p14.mp3",
  "Albert and Henry come along to ski with Conrad.": "/voice/book/p15.mp3",
  "Conrad and Declan roll a great big snowman in the yard.": "/voice/book/p16.mp3",
  "Whee. They fly down the hill on the red sled.": "/voice/book/p17.mp3",
  "Conrad pulls baby Charlie on a tiny sled through the snow.": "/voice/book/p18.mp3",
  "Conrad shows Charlie a cold white snowball. Charlie giggles.": "/voice/book/p19.mp3",
  "Conrad lies down and waves his arms. He made a snow angel.": "/voice/book/p20.mp3",
  "Inside the A-frame, it is time for warm cocoa. Sip, sip.": "/voice/book/p21.mp3",
  "Conrad lines up his trucks in the snow. Vroom, vroom.": "/voice/book/p22.mp3",
  "In the summer, the mower goes around and around the yard.": "/voice/book/p23.mp3",
  "Conrad and Declan ride up high on the yellow tractor.": "/voice/book/p24.mp3",
  "Bounce, bounce, bounce. The trampoline goes up and down.": "/voice/book/p25.mp3",
  "Declan and Conrad jump while baby Charlie watches from the blanket.": "/voice/book/p26.mp3",
  "They ride their bikes down the dirt road through the trees.": "/voice/book/p27.mp3",
  "Conrad swings up, up, up toward the sky.": "/voice/book/p28.mp3",
  "Conrad and Declan paddle the orange kayak across the lake.": "/voice/book/p29.mp3",
  "They caught a fish. It is a really big one.": "/voice/book/p30.mp3",
  "Now they sit on the dock with baby Charlie, dangling their feet.": "/voice/book/p31.mp3",
  "Conrad splashes in the cold lake. What a splash.": "/voice/book/p32.mp3",
  "Conrad shows baby Charlie his favorite toy truck.": "/voice/book/p33.mp3",
  "They pack a picnic by the water. Everything tastes so good.": "/voice/book/p34.mp3",
  "At night the campfire is warm and orange. Everyone sits close.": "/voice/book/p35.mp3",
  "They walk together through the quiet woods.": "/voice/book/p36.mp3",
  "Look, Conrad. A moose is standing in the trees.": "/voice/book/p37.mp3",
  "In the evening, deer come into the yard to eat.": "/voice/book/p38.mp3",
  "Conrad jumps into a big pile of crunchy leaves.": "/voice/book/p39.mp3",
  "They pick red apples from the tree. Crunch.": "/voice/book/p40.mp3",
  "Conrad found a great big orange pumpkin.": "/voice/book/p41.mp3",
  "When it gets dark, fireflies blink in the grass.": "/voice/book/p42.mp3",
  "Whoo, says the owl from high in the pine tree.": "/voice/book/p43.mp3",
  "Conrad and Charlie look up at the round moon.": "/voice/book/p44.mp3",
  "There are so many stars in the Vermont sky tonight.": "/voice/book/p45.mp3",
  "Declan sits down and reads everyone a story.": "/voice/book/p46.mp3",
  "Conrad holds Declan's hand. He feels safe.": "/voice/book/p47.mp3",
  "Albert and Henry are sleepy after a long day.": "/voice/book/p48.mp3",
  "Goodnight, Charlie. Sleep tight, little baby.": "/voice/book/p49.mp3",
  "Bye-bye, Vermont. We will see you soon.": "/voice/book/p50.mp3",
  "We love Vermont, and Vermont loves us too.": "/voice/book/p51.mp3",
  "This is Conrad. He is two years old, and Boston is home.": "/voice/boston/p01.mp3",
  "Baby Charlie is Conrad's little brother. He comes along for the ride.": "/voice/boston/p02.mp3",
  "Cousin Declan is fifteen. He loves exploring Boston with them.": "/voice/boston/p03.mp3",
  "Albert trots beside the Charles. Sailboats glide by.": "/voice/boston/p04.mp3",
  "Henry is happy in the Public Garden. What a good boy.": "/voice/boston/p05.mp3",
  "Hello, Boston! The tall buildings shine across the water.": "/voice/boston/p06.mp3",
  "Ding, ding! Here comes the Green Line. Conrad waves at the T.": "/voice/boston/p07.mp3",
  "Tap, tap, tap. Conrad walks the old red bricks with Albert and Henry.": "/voice/boston/p08.mp3",
  "Splash! The Duck Boat rolls off the street and into the river.": "/voice/boston/p09.mp3",
  "The Swan Boat glides across the lagoon. Everyone rides together.": "/voice/boston/p10.mp3",
  "Quack, quack! Conrad finds the little ducklings in the Public Garden.": "/voice/boston/p11.mp3",
  "They cross Boston Common together. There is so much to see.": "/voice/boston/p12.mp3",
  "Splash, splash! Conrad and Charlie cool off at the Frog Pond.": "/voice/boston/p13.mp3",
  "At the Celtics game, the crowd is loud and green. Go, Celtics, go!": "/voice/boston/p14.mp3",
  "At the Bruins game, skates zip across the ice. Go, Bruins!": "/voice/boston/p15.mp3",
  "At the Patriots game, everybody cheers. Touchdown!": "/voice/boston/p16.mp3",
  "Now they are back in the South End, where home is.": "/voice/boston/p17.mp3",
  "Charlie rolls past the South End brownstones in his stroller.": "/voice/boston/p18.mp3",
  "Declan pushes Charlie while Conrad walks beside them. Tap, tap, down the bricks.": "/voice/boston/p19.mp3",
  "Albert and Henry know these South End streets too. They trot right along.": "/voice/boston/p20.mp3",
  "Conrad climbs high at the neighborhood playground. Up, up, up!": "/voice/boston/p21.mp3",
  "At the South End market, flowers and pictures fill the street.": "/voice/boston/p22.mp3",
  "Time for a little snack. Conrad has a croissant while Charlie watches.": "/voice/boston/p23.mp3",
  "They walk through a quiet South End garden with flowers and a fountain.": "/voice/boston/p24.mp3",
  "The sun gets low over Boston. It has been a very big day.": "/voice/boston/p25.mp3",
  "Back on their South End street, everyone waves goodnight.": "/voice/boston/p26.mp3",
  "At home, Declan reads one more Boston story.": "/voice/boston/p27.mp3",
  "Albert and Henry close their eyes. Goodnight, Boston. We love our home.": "/voice/boston/p28.mp3",
  "This is Conrad. Christmas break means Naples, Florida.": "/voice/naples/p01.mp3",
  "Baby Charlie flies with him. Up, up goes the airplane.": "/voice/naples/p02.mp3",
  "It is warm. Conrad wears shorts and a sun hat.": "/voice/naples/p03.mp3",
  "Cousin Declan is here too, in a t-shirt. Hello, Naples.": "/voice/naples/p04.mp3",
  "The beach sand is soft. Conrad wiggles his toes.": "/voice/naples/p05.mp3",
  "Splash, splash. The Gulf water feels warm.": "/voice/naples/p06.mp3",
  "Charlie laughs in his little sun hat.": "/voice/naples/p07.mp3",
  "Pat, pat, pat. Conrad builds a sandcastle.": "/voice/naples/p08.mp3",
  "They walk out on the Naples Pier.": "/voice/naples/p09.mp3",
  "A big pelican sits on a post. Hello, bird.": "/voice/naples/p10.mp3",
  "Conrad finds a pink shell. He shows it to Charlie.": "/voice/naples/p11.mp3",
  "A dolphin leaps beside the boat. Wow.": "/voice/naples/p12.mp3",
  "At the zoo, the flamingos are pink and tall.": "/voice/naples/p13.mp3",
  "A gentle turtle naps in the sun.": "/voice/naples/p14.mp3",
  "Far away, an alligator floats. They only look.": "/voice/naples/p15.mp3",
  "Playground time. Conrad climbs up, up, up.": "/voice/naples/p16.mp3",
  "Mini golf. The yellow ball rolls in. Hooray.": "/voice/naples/p17.mp3",
  "Sweet ice cream on the sunny street. Lick, lick.": "/voice/naples/p18.mp3",
  "Albert and Henry nap on the cool porch. Good dogs.": "/voice/naples/p19.mp3",
  "Sunset paints the sky orange over the water.": "/voice/naples/p20.mp3",
  "Christmas Eve. The palm trees wear twinkle lights.": "/voice/naples/p21.mp3",
  "Boats in the harbor wear lights too. So pretty.": "/voice/naples/p22.mp3",
  "Christmas morning. Conrad opens a little yellow truck. Vroom.": "/voice/naples/p23.mp3",
  "Declan helps Charlie clap. Merry Christmas.": "/voice/naples/p24.mp3",
  "Albert and Henry wear tiny red bows. What good boys.": "/voice/naples/p25.mp3",
  "They share juicy orange slices. Mmm.": "/voice/naples/p26.mp3",
  "New Year's Eve. Stars come out over the Gulf.": "/voice/naples/p27.mp3",
  "Fireworks bloom in the sky. Conrad says wow.": "/voice/naples/p28.mp3",
  "Three, two, one. Happy New Year, Naples.": "/voice/naples/p29.mp3",
  "New Year's Day, warm sand and a big hug. We love Naples.": "/voice/naples/p30.mp3",
};

const clipBuffers = new Map<string, AudioBuffer>();
let clipSource: AudioBufferSourceNode | null = null;
let speakGeneration = 0;
let speakQueue: string[] = [];
let speakPumping = false;

async function loadClip(url: string): Promise<AudioBuffer | null> {
  if (!ctx) return null;
  try {
    const res = await fetch(url);
    const raw = await res.arrayBuffer();
    return await ctx.decodeAudioData(raw.slice(0));
  } catch {
    return null;
  }
}

function stopClip() {
  try {
    clipSource?.stop();
  } catch {
    /* already stopped */
  }
  clipSource = null;
}

/** Stop the current line and anything waiting behind it. */
export function stopSpeaking() {
  speakGeneration += 1;
  speakQueue = [];
  speakPumping = false;
  stopClip();
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }
}

function playClip(buffer: AudioBuffer, generation: number): Promise<void> {
  return new Promise((resolve) => {
    if (!ctx || muted || generation !== speakGeneration) {
      resolve();
      return;
    }
    stopClip();
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = buffer;
    gain.gain.value = 1;
    src.connect(gain).connect(ctx.destination);
    src.onended = () => resolve();
    src.start();
    clipSource = src;
  });
}

async function pumpSpeech(generation: number) {
  if (speakPumping) return;
  speakPumping = true;
  while (speakQueue.length > 0 && generation === speakGeneration) {
    const text = speakQueue.shift();
    if (!text) break;
    const url = VOICE_CLIPS[text];
    if (!url || !ctx) continue;
    const resolved = asset(url);
    let buffer = clipBuffers.get(resolved) ?? null;
    if (!buffer) {
      buffer = await loadClip(resolved);
      if (buffer) clipBuffers.set(resolved, buffer);
    }
    if (!buffer || generation !== speakGeneration) continue;
    await playClip(buffer, generation);
  }
  if (generation === speakGeneration) speakPumping = false;
}

export function hasVoice(text: string) {
  return Boolean(VOICE_CLIPS[text]);
}

/**
 * Play a recorded line. A new tap stops the previous line.
 * Pass interrupt false to wait and speak after the line already playing.
 * Lines without a recording stay silent, so a computer voice never cuts in.
 */
export function speak(text: string, interrupt = true) {
  if (muted || !hasVoice(text)) return;
  unlockAudio();
  if (interrupt) stopSpeaking();
  speakQueue.push(text);
  void pumpSpeech(speakGeneration);
}

export function preloadVoices() {
  if (typeof window === "undefined") return;
  unlockAudio();
  for (const url of new Set(Object.values(VOICE_CLIPS))) {
    const resolved = asset(url);
    if (clipBuffers.has(resolved)) continue;
    void loadClip(resolved).then((buf) => {
      if (buf) clipBuffers.set(resolved, buf);
    });
  }
}

export type VehicleKind = "trash" | "digger" | "dozer" | "dump" | "plane" | "bus";

function playTone(
  freq: number,
  when: number,
  dur: number,
  gainValue = 0.16,
  type: OscillatorType = "square",
) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, when);
  gain.gain.setValueAtTime(0, when);
  gain.gain.linearRampToValueAtTime(gainValue, when + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(when);
  osc.stop(when + dur + 0.04);
}

function playThud(when: number, freq = 160, dur = 0.22, gainValue = 0.2) {
  if (!ctx) return;
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer(dur);
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainValue, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
  noise.connect(lp).connect(gain).connect(ctx.destination);
  noise.start(when);
  noise.stop(when + dur);
}

function playEngine(when: number, dur: number, base = 140, chugHz = 7) {
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const lp = ctx.createBiquadFilter();
  osc.type = "sawtooth";
  osc.frequency.value = base;
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = chugHz;
  lfoGain.gain.value = 22;
  lfo.connect(lfoGain).connect(osc.frequency);
  lp.type = "lowpass";
  lp.frequency.value = 520;
  gain.gain.setValueAtTime(0, when);
  gain.gain.linearRampToValueAtTime(0.12, when + 0.08);
  gain.gain.setValueAtTime(0.12, when + dur - 0.15);
  gain.gain.exponentialRampToValueAtTime(0.001, when + dur);
  osc.connect(lp).connect(gain).connect(ctx.destination);
  osc.start(when);
  osc.stop(when + dur);
  lfo.start(when);
  lfo.stop(when + dur);
}

/** Signature toy-vehicle noises for the garage. */
export function playVehicleSound(kind: VehicleKind) {
  if (muted) return;
  unlockAudio();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (kind === "trash") {
    for (let i = 0; i < 4; i++) playTone(1000, now + i * 0.42, 0.2, 0.12, "square");
    return;
  }
  if (kind === "bus") {
    const honk = (t: number) => {
      playTone(185, t, 0.38, 0.14, "sawtooth");
      playTone(233, t, 0.38, 0.12, "sawtooth");
    };
    honk(now);
    honk(now + 0.5);
    return;
  }
  if (kind === "plane") {
    playEngine(now, 1.15, 165, 22);
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer(1.1);
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 0.8;
    bp.frequency.setValueAtTime(500, now);
    bp.frequency.exponentialRampToValueAtTime(1800, now + 0.9);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.04, now);
    ng.gain.linearRampToValueAtTime(0.1, now + 0.25);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
    noise.connect(bp).connect(ng).connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 1.1);
    return;
  }
  if (kind === "dump") {
    playEngine(now, 0.55, 150, 6);
    playTone(210, now, 0.5, 0.08, "sine");
    playTone(280, now + 0.35, 0.18, 0.1, "sine");
    playThud(now + 0.7, 140, 0.28, 0.24);
    return;
  }
  if (kind === "dozer") {
    playEngine(now, 1.0, 128, 6);
    playThud(now + 0.35, 180, 0.16, 0.16);
    playThud(now + 0.7, 160, 0.18, 0.18);
    return;
  }
  playTone(180, now, 0.28, 0.1, "square");
  playTone(240, now + 0.18, 0.22, 0.1, "square");
  playEngine(now, 0.7, 145, 8);
  playThud(now + 0.55, 170, 0.2, 0.18);
}



