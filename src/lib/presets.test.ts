import { describe, it, expect } from 'vitest';
import { PRESETS, STARTER_PRESET_ID, heroMoment, matchingPresetId } from './presets';

describe('PRESETS catalog', () => {
  it('every preset id is unique', () => {
    const ids = PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every curve has at least 2 points spanning 0 to 1', () => {
    for (const preset of PRESETS) {
      expect(preset.curve.points.length).toBeGreaterThanOrEqual(2);
      expect(preset.curve.points[0].time).toBe(0);
      expect(preset.curve.points[preset.curve.points.length - 1].time).toBe(1);
    }
  });

  it('points are sorted by time within each curve', () => {
    for (const preset of PRESETS) {
      const times = preset.curve.points.map((p) => p.time);
      const sorted = [...times].sort((a, b) => a - b);
      expect(times).toEqual(sorted);
    }
  });

  it('"Hero Moment" is in the catalog — this is the homepage demo clip\'s preset (DropZone.tsx\'s DEMO_PRESET) and must stay a real, selectable preset so PresetPanel.tsx highlights it correctly', () => {
    const entry = PRESETS.find((p) => p.id === 'heroMoment');
    expect(entry).toBeDefined();
    expect(entry?.curve).toBe(heroMoment);
    expect(entry?.label).toBe('Hero Moment');
  });
});

describe('matchingPresetId', () => {
  it('names the preset a curve still matches, and nothing once a point moves', () => {
    for (const preset of PRESETS) expect(matchingPresetId(structuredClone(preset.curve))).toBe(preset.id);
    const moved = structuredClone(heroMoment);
    moved.points[1].speed += 0.1;
    expect(matchingPresetId(moved)).toBeNull();
  });

  it('starts new clips on a preset that exists', () => {
    expect(PRESETS.some((p) => p.id === STARTER_PRESET_ID)).toBe(true);
  });
});
