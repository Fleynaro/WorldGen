import type { BuilderKind, ObjectKind } from './common';

export interface AnySchema {
  readonly kind: string;
  readonly description: string;
  readonly parse: (value: unknown, path?: string) => unknown;
}

export interface PrimitiveSchema<T, K extends string = string> extends AnySchema {
  readonly kind: K;
  readonly description: string;
  readonly parse: (value: unknown, path?: string) => T;
}

export interface NumberSchema extends PrimitiveSchema<number, 'number'> {
  readonly minimum?: number;
  readonly maximum?: number;
  readonly step?: number;
}

export type StringSchema = PrimitiveSchema<string, 'string'>;
export interface BuilderReferenceSchema extends PrimitiveSchema<string, 'builder-reference'> {
  readonly builderType?: BuilderKind;
  readonly outputType?: ObjectKind;
}
export type BooleanSchema = PrimitiveSchema<boolean, 'boolean'>;
export interface EnumSchema<V extends readonly string[]> extends PrimitiveSchema<V[number], 'enum'> {
  readonly values: V;
}
export interface ArraySchema<S extends AnySchema> extends PrimitiveSchema<Infer<S>[], 'array'> {
  readonly element: S;
}
export interface InstanceSchema<T> extends PrimitiveSchema<T, 'instance'> {
  readonly constructor: abstract new (...args: never[]) => T;
}
export interface TupleSchema<S extends readonly AnySchema[]> extends PrimitiveSchema<
  { [K in keyof S]: Infer<S[K]> },
  'tuple'
> {
  readonly members: S;
}
export interface UnionSchema<S extends readonly [AnySchema, ...AnySchema[]]> extends PrimitiveSchema<
  Infer<S[number]>,
  'union'
> {
  readonly members: S;
}

export type Infer<S> = S extends PrimitiveSchema<infer T, string> ? T : never;

export type Field<S extends AnySchema = AnySchema, Optional extends boolean = boolean> = {
  readonly schema: S;
  readonly label: string;
  readonly description: string;
  readonly optional: Optional;
  readonly defaultValue?: Infer<S>;
};

export interface FieldMap {
  readonly [key: string]: Field<AnySchema, boolean>;
}
export type InferFields<F extends FieldMap> = {
  [K in keyof F as F[K]['optional'] extends true ? never : K]: Infer<F[K]['schema']>;
} & {
  [K in keyof F as F[K]['optional'] extends true ? K : never]?: Infer<F[K]['schema']>;
};

export interface ObjectSchema<F extends FieldMap> extends PrimitiveSchema<InferFields<F>, 'object'> {
  readonly fields: F;
  readonly extend: <E extends FieldMap>(
    fields: E,
    description?: string,
  ) => ObjectSchema<Omit<F, keyof E> & E>;
}

function fail(path: string, expectation: string): never {
  throw new TypeError(`${path} ${expectation}`);
}

export const schema = {
  number(options: { description: string; minimum?: number; maximum?: number; step?: number }): NumberSchema {
    return {
      kind: 'number',
      ...options,
      parse(value, path = 'value') {
        if (typeof value !== 'number' || !Number.isFinite(value)) fail(path, 'must be a finite number.');
        if (options.minimum !== undefined && value < options.minimum)
          fail(path, `must be at least ${options.minimum}.`);
        if (options.maximum !== undefined && value > options.maximum)
          fail(path, `must be at most ${options.maximum}.`);
        return value;
      },
    };
  },
  string(description: string): StringSchema {
    return {
      kind: 'string',
      description,
      parse(value, path = 'value') {
        return typeof value === 'string' ? value : fail(path, 'must be a string.');
      },
    };
  },
  builderReference(options: {
    description: string;
    builderType?: BuilderKind;
    outputType?: ObjectKind;
  }): BuilderReferenceSchema {
    return {
      kind: 'builder-reference',
      ...options,
      parse(value, path = 'value') {
        return typeof value === 'string' ? value : fail(path, 'must be a registered builder identifier.');
      },
    };
  },
  boolean(description: string): BooleanSchema {
    return {
      kind: 'boolean',
      description,
      parse(value, path = 'value') {
        return typeof value === 'boolean' ? value : fail(path, 'must be a boolean.');
      },
    };
  },
  enum<const V extends readonly [string, ...string[]]>(values: V, description: string): EnumSchema<V> {
    return {
      kind: 'enum',
      values,
      description,
      parse(value, path = 'value') {
        return values.includes(value as string)
          ? (value as V[number])
          : fail(path, `must be one of: ${values.join(', ')}.`);
      },
    };
  },
  array<S extends AnySchema>(element: S, description: string): ArraySchema<S> {
    return {
      kind: 'array',
      element,
      description,
      parse(value, path = 'value') {
        if (!Array.isArray(value)) fail(path, 'must be an array.');
        return value.map((item, index) => element.parse(item, `${path}[${index}]`)) as Infer<S>[];
      },
    };
  },
  tuple<const S extends readonly [AnySchema, ...AnySchema[]]>(
    members: S,
    description: string,
  ): TupleSchema<S> {
    return {
      kind: 'tuple',
      members,
      description,
      parse(value, path = 'value') {
        if (!Array.isArray(value) || value.length !== members.length)
          fail(path, `must be a tuple with ${members.length} values.`);
        return members.map((member, index) => member.parse(value[index], `${path}[${index}]`)) as {
          [K in keyof S]: Infer<S[K]>;
        };
      },
    };
  },
  union<const S extends readonly [AnySchema, ...AnySchema[]]>(
    members: S,
    description: string,
  ): UnionSchema<S> {
    return {
      kind: 'union',
      members,
      description,
      parse(value, path = 'value') {
        const errors: string[] = [];
        for (const member of members) {
          try {
            return member.parse(value, path) as Infer<S[number]>;
          } catch (error) {
            if (error instanceof TypeError) errors.push(error.message);
            else throw error;
          }
        }
        fail(path, `did not match any schema variant (${errors.join(' | ')}).`);
      },
    };
  },
  instance<T>(constructor: abstract new (...args: never[]) => T, description: string): InstanceSchema<T> {
    return {
      kind: 'instance',
      constructor,
      description,
      parse(value, path = 'value') {
        return value instanceof constructor
          ? value
          : fail(path, `must be an instance of ${constructor.name}.`);
      },
    };
  },
  field<S extends AnySchema>(label: string, description: string, valueSchema: S): Field<S, false> {
    return { schema: valueSchema, label, description, optional: false };
  },
  optional<S extends AnySchema>(
    label: string,
    description: string,
    valueSchema: S,
    defaultValue?: Infer<S>,
  ): Field<S, true> {
    return { schema: valueSchema, label, description, optional: true, defaultValue };
  },
  object<const F extends FieldMap>(fields: F, description: string): ObjectSchema<F> {
    const objectSchema: ObjectSchema<F> = {
      kind: 'object',
      fields,
      description,
      parse(value, path = 'value') {
        if (typeof value !== 'object' || value === null || Array.isArray(value))
          fail(path, 'must be an object.');
        const input = value as Record<string, unknown>;
        const output: Record<string, unknown> = {};
        for (const [key, field] of Object.entries(fields) as [string, Field<AnySchema, boolean>][]) {
          const entry = input[key];
          if (entry === undefined && field.optional) {
            if (field.defaultValue !== undefined)
              output[key] = field.schema.parse(field.defaultValue, `${path}.${key}`);
            continue;
          }
          output[key] = field.schema.parse(entry, `${path}.${key}`);
        }
        return output as InferFields<F>;
      },
      extend<E extends FieldMap>(extension: E, extendedDescription = description) {
        return schema.object({ ...fields, ...extension } as Omit<F, keyof E> & E, extendedDescription);
      },
    };
    return objectSchema;
  },
};

export type FieldPresentation = {
  key: string;
  label: string;
  description: string;
  optional: boolean;
  kind: string;
  minimum?: number;
  maximum?: number;
  step?: number;
  values?: readonly string[];
  builderType?: string;
  outputType?: string;
  nested?: readonly FieldPresentation[];
};

export function describeFields(source: ObjectSchema<FieldMap>): FieldPresentation[] {
  return (Object.entries(source.fields) as [string, Field<AnySchema, boolean>][]).map(([key, field]) => {
    const base: FieldPresentation = {
      key,
      label: field.label,
      description: field.description,
      optional: field.optional,
      kind: field.schema.kind,
    };
    if (field.schema.kind === 'number') {
      const numberSchema = field.schema as NumberSchema;
      if (numberSchema.minimum !== undefined) base.minimum = numberSchema.minimum;
      if (numberSchema.maximum !== undefined) base.maximum = numberSchema.maximum;
      if (numberSchema.step !== undefined) base.step = numberSchema.step;
    }
    if (field.schema.kind === 'enum') base.values = (field.schema as EnumSchema<readonly string[]>).values;
    if (field.schema.kind === 'builder-reference') {
      const reference = field.schema as BuilderReferenceSchema;
      if (reference.builderType !== undefined) base.builderType = reference.builderType;
      if (reference.outputType !== undefined) base.outputType = reference.outputType;
    }
    if (field.schema.kind === 'object') base.nested = describeFields(field.schema as ObjectSchema<FieldMap>);
    if (field.schema.kind === 'array') {
      const arraySchema = field.schema as ArraySchema<AnySchema>;
      if (arraySchema.element.kind === 'object')
        base.nested = describeFields(arraySchema.element as ObjectSchema<FieldMap>);
    }
    return base;
  });
}
