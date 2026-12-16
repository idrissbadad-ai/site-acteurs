import { describe, it, expect } from 'vitest';
import { BPM, STEPS, DRUMS, CHORDS, BASS_ROOTS, midiToFreq, stepDuration, stepTime, notesAt } from '../src/music.js';

describe('Musique de fond (beat rap)', () => {
  it('A01 tempo rap (80 à 100 BPM) et mesures de 16 pas', () => {
    expect(BPM).toBeGreaterThanOrEqual(80);
    expect(BPM).toBeLessThanOrEqual(100);
    for (const line of Object.values(DRUMS)) expect(line).toHaveLength(STEPS);
  });
  it('A02 grosse caisse sur le 1er temps, caisse claire sur les temps 2 et 4', () => {
    expect(DRUMS.kick[0]).toBe(1);
    expect(DRUMS.snare[4]).toBe(1);
    expect(DRUMS.snare[12]).toBe(1);
  });
  it('A03 notes et durées justes', () => {
    expect(midiToFreq(69)).toBeCloseTo(440);
    expect(midiToFreq(57)).toBeCloseTo(220);
    expect(stepDuration(60)).toBeCloseTo(0.25);
    expect(stepTime(2, 60, 0)).toBeCloseTo(0.5);
    expect(stepTime(1, 60, 0.2)).toBeCloseTo(0.25 + 0.05); // swing sur les pas impairs
  });
  it('A04 chaque mesure joue l\'accord et la basse qui lui correspondent, en boucle sur 4 mesures', () => {
    const at0 = notesAt(0, 0);
    expect(at0.map((n) => n.inst).sort()).toEqual(['bass', 'hat', 'kick', 'stab']);
    expect(at0.find((n) => n.inst === 'bass').note).toBe(BASS_ROOTS[0]);
    expect(notesAt(5, 0).find((n) => n.inst === 'stab').notes).toEqual(CHORDS[1]);
    expect(notesAt(2, 4).some((n) => n.inst === 'snare')).toBe(true);
    expect(notesAt(0, 1)).toEqual([]);
  });
});
