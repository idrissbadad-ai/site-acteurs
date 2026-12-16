// Partition de la musique de fond : un beat rap « boom bap » original, composé ici.
// Ce fichier ne contient que des données et des calculs (testés). Le son est fabriqué dans public/audio.js.

export const BPM = 88;
export const STEPS = 16;          // 16 doubles-croches par mesure
export const SWING = 0.14;        // retard des doubles-croches paires (en fraction de double-croche)

// 1 = coup, 0 = silence. Une ligne par instrument, 16 pas.
export const DRUMS = Object.freeze({
  kick:  [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
  snare: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1],
  hat:   [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1],
});

// Grille d'accords sur 4 mesures (notes MIDI) : La m7 – Fa maj7 – Ré m7 – Mi m7.
export const CHORDS = Object.freeze([
  [57, 60, 64, 67],
  [53, 57, 60, 64],
  [50, 53, 57, 60],
  [52, 55, 59, 62],
]);

// Basse : note jouée sur chaque coup de grosse caisse (fondamentale de l'accord, une octave plus bas).
export const BASS_ROOTS = Object.freeze([33, 29, 26, 28]);

// Accords plaqués (« stabs ») sur ces pas.
export const STAB_STEPS = Object.freeze([0, 6, 10]);

export function midiToFreq(n) {
  return 440 * 2 ** ((n - 69) / 12);
}

export function stepDuration(bpm = BPM) {
  return 60 / bpm / 4;
}

// Moment (en secondes depuis le début de la mesure) où tombe un pas, avec le swing.
export function stepTime(step, bpm = BPM, swing = SWING) {
  const d = stepDuration(bpm);
  return step * d + (step % 2 === 1 ? swing * d : 0);
}

// Tout ce qui est joué à un pas donné d'une mesure donnée.
export function notesAt(bar, step) {
  const b = ((bar % CHORDS.length) + CHORDS.length) % CHORDS.length;
  const out = [];
  if (DRUMS.kick[step]) {
    out.push({ inst: 'kick', vel: 1 });
    out.push({ inst: 'bass', note: BASS_ROOTS[b], vel: 0.9 });
  }
  if (DRUMS.snare[step]) out.push({ inst: 'snare', vel: step === 15 ? 0.35 : 1 }); // petit « ghost » en fin de mesure
  if (DRUMS.hat[step]) out.push({ inst: 'hat', vel: step % 4 === 0 ? 0.9 : 0.5 });
  if (STAB_STEPS.includes(step)) out.push({ inst: 'stab', notes: CHORDS[b], vel: step === 0 ? 0.8 : 0.5 });
  return out;
}
