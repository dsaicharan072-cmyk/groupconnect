// ============================================================
//  server/src/tests/appearance.test.ts
//  Unit tests for sanitizeAppearance validation with LPC layers
// ============================================================

import {
  sanitizeAppearance,
  DEFAULT_LPC_APPEARANCE,
  LPC_BODY_TYPES,
  LPC_SKIN_TONES,
  LPC_HAIRSTYLES,
  LPC_HAIR_COLORS,
  LPC_OUTFITS,
} from '../shared/types';

describe('Appearance Sanitization (LPC Layers)', () => {
  it('accepts valid LPC manifest options', () => {
    const valid = sanitizeAppearance({
      body: 'female',
      skin: 'peach',
      hair: 'bob',
      hairColor: 'blonde',
      outfit: 'formal_charcoal_suit_tie',
    });
    expect(valid).toEqual({
      body: 'female',
      skin: 'peach',
      hair: 'bob',
      hairColor: 'blonde',
      outfit: 'formal_charcoal_suit_tie',
    });
  });

  it('falls back to defaults for spoofed or invalid layer IDs', () => {
    const malicious = sanitizeAppearance({
      body: 'invalid_cyborg' as any,
      skin: '../../etc/passwd',
      hair: '<script>alert(1)</script>',
      hairColor: 'neon_pink',
      outfit: 'non_existent_armor',
    });

    expect(malicious.body).toBe(DEFAULT_LPC_APPEARANCE.body);
    expect(malicious.skin).toBe(DEFAULT_LPC_APPEARANCE.skin);
    expect(malicious.hair).toBe(DEFAULT_LPC_APPEARANCE.hair);
    expect(malicious.hairColor).toBe(DEFAULT_LPC_APPEARANCE.hairColor);
    expect(malicious.outfit).toBe(DEFAULT_LPC_APPEARANCE.outfit);
  });

  it('handles null, undefined, or empty payload safely', () => {
    const fromNull = sanitizeAppearance(null);
    expect(fromNull).toEqual(DEFAULT_LPC_APPEARANCE);

    const fromEmpty = sanitizeAppearance({});
    expect(fromEmpty).toEqual(DEFAULT_LPC_APPEARANCE);
  });

  it('preserves valid subset and corrects invalid fields', () => {
    const partialValid = sanitizeAppearance({
      body: 'female',
      skin: 'dark',
      hair: 'unknown_hair_style',
      hairColor: 'chestnut',
      outfit: 'formal_lavender_blouse_skirt',
    });

    expect(partialValid.body).toBe('female');
    expect(partialValid.skin).toBe('dark');
    expect(partialValid.hair).toBe(DEFAULT_LPC_APPEARANCE.hair);
    expect(partialValid.hairColor).toBe('chestnut');
    expect(partialValid.outfit).toBe('formal_lavender_blouse_skirt');
  });

  it('correctly falls back legacy casual outfits to formal default', () => {
    const legacyCasual = sanitizeAppearance({
      body: 'male',
      skin: 'ivory',
      hair: 'short',
      hairColor: 'brown',
      outfit: 'outfit_blue_tshirt_jeans',
    });
    expect(legacyCasual.outfit).toBe(DEFAULT_LPC_APPEARANCE.outfit);
    expect(legacyCasual.outfit).toBe('formal_navy_suit_tie');
  });
});

