import { describe, expect, it } from 'vitest';
import { ar, en } from './i18n';
import { formatMoney } from './format';

const isString = (v: unknown): v is string => typeof v === 'string';

describe('translations', () => {
  it('has the same keys in English and Arabic', () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
  });

  it('has no empty strings', () => {
    for (const [key, value] of Object.entries({ ...en, ...ar })) {
      if (isString(value)) expect(value.trim(), key).not.toBe('');
    }
  });

  it('keeps the same placeholders in both languages', () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) {
      const a = en[key], b = ar[key];
      if (!isString(a) || !isString(b)) continue;
      expect((b.match(/\{\w+\}/g) || []).sort(), key).toEqual((a.match(/\{\w+\}/g) || []).sort());
    }
  });
});

describe('formatMoney', () => {
  it('formats in the configured currency', () => {
    expect(formatMoney(1250, 'en')).toMatch(/1,250/);
  });
});
