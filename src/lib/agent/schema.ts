// A small JSON-schema subset used for tool inputs. The same object is sent to the model and used to validate.

export type Prop =
  | { type: 'string'; description?: string; minLength?: number; maxLength?: number; pattern?: string; enum?: readonly string[] }
  | { type: 'integer' | 'number'; description?: string; minimum?: number; maximum?: number }
  | { type: 'boolean'; description?: string }
  | { type: 'array'; description?: string; items: ObjectSchema; minItems?: number; maxItems?: number };

export type ObjectSchema = {
  type: 'object';
  properties: Record<string, Prop>;
  required?: readonly string[];
};

export type ValidateResult = { ok: true; value: Record<string, unknown> } | { ok: false; error: string };

function check(prop: Prop, value: unknown, path: string): string | null {
  switch (prop.type) {
    case 'string': {
      if (typeof value !== 'string') return `${path} must be text`;
      if (prop.minLength !== undefined && value.length < prop.minLength) return `${path} is too short`;
      if (prop.maxLength !== undefined && value.length > prop.maxLength) return `${path} is too long`;
      if (prop.pattern && !new RegExp(prop.pattern).test(value)) return `${path} has the wrong format`;
      if (prop.enum && !prop.enum.includes(value)) return `${path} must be one of ${prop.enum.join(', ')}`;
      return null;
    }
    case 'integer':
    case 'number': {
      if (typeof value !== 'number' || !Number.isFinite(value)) return `${path} must be a number`;
      if (prop.type === 'integer' && !Number.isInteger(value)) return `${path} must be a whole number`;
      if (prop.minimum !== undefined && value < prop.minimum) return `${path} must be at least ${prop.minimum}`;
      if (prop.maximum !== undefined && value > prop.maximum) return `${path} must be at most ${prop.maximum}`;
      return null;
    }
    case 'boolean':
      return typeof value === 'boolean' ? null : `${path} must be true or false`;
    case 'array': {
      if (!Array.isArray(value)) return `${path} must be a list`;
      if (prop.minItems !== undefined && value.length < prop.minItems) return `${path} needs at least ${prop.minItems} item(s)`;
      if (prop.maxItems !== undefined && value.length > prop.maxItems) return `${path} allows at most ${prop.maxItems} item(s)`;
      for (let i = 0; i < value.length; i += 1) {
        const err = validateObject(prop.items, value[i], `${path}[${i}]`);
        if (err) return err;
      }
      return null;
    }
  }
}

function validateObject(schema: ObjectSchema, input: unknown, path: string): string | null {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return `${path} must be an object`;
  const obj = input as Record<string, unknown>;
  for (const key of Object.keys(obj)) {
    if (!(key in schema.properties)) return `Unknown field "${key}"`;
  }
  for (const req of schema.required ?? []) {
    if (obj[req] === undefined) return `Missing "${req}"`;
  }
  for (const [key, prop] of Object.entries(schema.properties)) {
    if (obj[key] === undefined) continue;
    const err = check(prop, obj[key], key);
    if (err) return err;
  }
  return null;
}

/** Checks a tool input against its schema. Unknown fields are rejected. */
export function validate(schema: ObjectSchema, input: unknown): ValidateResult {
  const err = validateObject(schema, input, 'input');
  if (err) return { ok: false, error: err };
  return { ok: true, value: input as Record<string, unknown> };
}
