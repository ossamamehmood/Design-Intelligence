/**
 * Minimal JSON Schema validator for tool inputs (the subset DI's tool schemas use):
 * type, properties, required, additionalProperties:false, enum, default, minimum/maximum,
 * minLength/maxLength, pattern, items, minItems/maxItems. Applies defaults; returns readable errors.
 */

export type JsonSchema = {
  type?: 'object' | 'string' | 'number' | 'integer' | 'boolean' | 'array';
  description?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: boolean;
  enum?: Array<string | number | boolean>;
  default?: unknown;
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  items?: JsonSchema;
  minItems?: number;
  maxItems?: number;
  title?: string;
};

export interface ValidationResult<T = Record<string, unknown>> {
  ok: boolean;
  value: T;
  errors: string[];
}

function check(value: unknown, schema: JsonSchema, at: string, errors: string[]): unknown {
  if (value === undefined) return schema.default;
  const t = schema.type;
  if (t === 'object') {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      errors.push(`${at || 'input'} must be an object`);
      return value;
    }
    const obj = value as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const req of schema.required ?? []) if (obj[req] === undefined || obj[req] === null) errors.push(`${at ? `${at}.` : ''}${req} is required`);
    for (const [k, sub] of Object.entries(schema.properties ?? {})) {
      const v = check(obj[k], sub, at ? `${at}.${k}` : k, errors);
      if (v !== undefined) out[k] = v;
    }
    for (const k of Object.keys(obj)) {
      if (!(schema.properties ?? {})[k]) {
        if (schema.additionalProperties === false) errors.push(`${at ? `${at}.` : ''}${k} is not an allowed property`);
        else out[k] = obj[k];
      }
    }
    return out;
  }
  if (t === 'array') {
    if (!Array.isArray(value)) {
      errors.push(`${at} must be an array`);
      return value;
    }
    if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${at} needs at least ${schema.minItems} item(s)`);
    if (schema.maxItems !== undefined && value.length > schema.maxItems) errors.push(`${at} allows at most ${schema.maxItems} item(s)`);
    return schema.items ? value.map((v, i) => check(v, schema.items!, `${at}[${i}]`, errors)) : value;
  }
  if (t === 'string') {
    if (typeof value !== 'string') {
      errors.push(`${at} must be a string`);
      return value;
    }
    if (schema.minLength !== undefined && value.length < schema.minLength) errors.push(`${at} must be at least ${schema.minLength} characters`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) errors.push(`${at} must be at most ${schema.maxLength} characters`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) errors.push(`${at} has an invalid format`);
  } else if (t === 'number' || t === 'integer') {
    const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    if (typeof n !== 'number' || Number.isNaN(n) || (t === 'integer' && !Number.isInteger(n))) {
      errors.push(`${at} must be ${t === 'integer' ? 'an integer' : 'a number'}`);
      return value;
    }
    if (schema.minimum !== undefined && n < schema.minimum) errors.push(`${at} must be ≥ ${schema.minimum}`);
    if (schema.maximum !== undefined && n > schema.maximum) errors.push(`${at} must be ≤ ${schema.maximum}`);
    value = n;
  } else if (t === 'boolean') {
    if (typeof value === 'string' && (value === 'true' || value === 'false')) value = value === 'true';
    if (typeof value !== 'boolean') errors.push(`${at} must be true or false`);
  }
  if (schema.enum && !schema.enum.includes(value as string | number | boolean)) errors.push(`${at} must be one of: ${schema.enum.join(', ')}`);
  return value;
}

export function validateInput<T = Record<string, unknown>>(input: unknown, schema: JsonSchema): ValidationResult<T> {
  const errors: string[] = [];
  const value = check(input ?? {}, schema, '', errors) as T;
  return { ok: errors.length === 0, value, errors };
}
