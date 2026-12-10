import { describe, expect, it } from 'vitest';
import { validate, type ObjectSchema } from './schema';

const schema: ObjectSchema = {
  type: 'object',
  properties: {
    name: { type: 'string', minLength: 2, maxLength: 5 },
    count: { type: 'integer', minimum: 1, maximum: 3 },
    flag: { type: 'boolean' },
    kind: { type: 'string', enum: ['a', 'b'] },
    items: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] }, maxItems: 2 },
  },
  required: ['name'],
};

describe('validate', () => {
  it('accepts a valid input and returns it', () => {
    expect(validate(schema, { name: 'ab', count: 2, items: [{ id: 'x' }] }).ok).toBe(true);
  });
  it('rejects unknown fields', () => {
    const r = validate(schema, { name: 'ab', extra: 1 });
    expect(r.ok).toBe(false);
  });
  it('rejects missing required fields and wrong types', () => {
    expect(validate(schema, {}).ok).toBe(false);
    expect(validate(schema, { name: 3 }).ok).toBe(false);
    expect(validate(schema, { name: 'ab', count: 1.5 }).ok).toBe(false);
    expect(validate(schema, { name: 'ab', flag: 'yes' }).ok).toBe(false);
  });
  it('enforces length, range, enum and list limits', () => {
    expect(validate(schema, { name: 'a' }).ok).toBe(false);
    expect(validate(schema, { name: 'abcdef' }).ok).toBe(false);
    expect(validate(schema, { name: 'ab', count: 4 }).ok).toBe(false);
    expect(validate(schema, { name: 'ab', kind: 'c' }).ok).toBe(false);
    expect(validate(schema, { name: 'ab', items: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] }).ok).toBe(false);
    expect(validate(schema, { name: 'ab', items: [{}] }).ok).toBe(false);
  });
  it('rejects non-object input', () => {
    expect(validate(schema, 'text').ok).toBe(false);
    expect(validate(schema, null).ok).toBe(false);
  });
});
