import * as THREE from 'three';
import type { ObjectSchema, FieldMap } from '../schema/schema';
import type { BuilderKind, ObjectKind } from '../schema/common';
import type { BuildContext } from './build-context';
import { WorldObject } from '../world/world-object';
import { serializeForLog } from '../logging/logger';

export type BuilderDefinition<P extends object = object, O extends WorldObject = WorldObject> = {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly builderType: BuilderKind;
  readonly outputType: ObjectKind;
  readonly inputSchema: ObjectSchema<FieldMap>;
  readonly preview?: {
    readonly mode: 'on-demand';
    readonly reason: string;
  };
  // Optional schema-editor projection for derived inputs. The builder remains responsible
  // for resolving its own inputs outside the editor.
  readonly inputEditor?: {
    readonly resolve: (input: Record<string, unknown>) => Record<string, unknown>;
    readonly isReadOnly: (input: Record<string, unknown>, path: readonly string[]) => boolean;
    readonly initiallyExpanded?: readonly string[];
  };
  readonly build: (input: P, context: BuildContext) => O;
  /** Optional cooperative generation path. Each yield exposes the same partially built root. */
  readonly buildStages?: (input: P, context: BuildContext) => Generator<O, O, void>;
};

export function defineBuilder<P extends object, O extends WorldObject>(
  definition: BuilderDefinition<P, O>,
): BuilderDefinition<P, O> {
  const instrumented: BuilderDefinition<P, O> = {
    ...definition,
    build(input, context) {
      const logger = context.logger.child({
        builderId: definition.id,
        builderName: definition.name,
        builderType: definition.builderType,
        outputType: definition.outputType,
      });
      const startTime = performance.now();
      logger.debug(
        {
          namespace: context.namespace,
          seed: context.seed,
          input: serializeForLog(input),
        },
        'Builder execution started',
      );
      try {
        const output = definition.build(input, context);
        const summary = summarizeOutput(output);
        logger.info(
          {
            durationMs: Number((performance.now() - startTime).toFixed(2)),
            output: summary,
          },
          'Builder execution completed',
        );
        return output;
      } catch (error) {
        logger.error(
          {
            durationMs: Number((performance.now() - startTime).toFixed(2)),
            error: serializeForLog(error),
          },
          'Builder execution failed',
        );
        throw error;
      }
    },
  };
  return instrumented;
}

function summarizeOutput(output: WorldObject): Record<string, unknown> {
  const summary = {
    objectId: output.metadata.id,
    displayName: output.metadata.displayName,
    objectType: output.metadata.objectType,
    childObjectCount: 0,
    meshCount: 0,
    instancedMeshCount: 0,
    instanceCount: 0,
    anchorCount: 0,
    methodCount: 0,
    vertexCount: 0,
  };
  output.traverse((node) => {
    if (node instanceof WorldObject) {
      summary.childObjectCount++;
      summary.anchorCount += node.anchors.length;
      summary.methodCount += node.methods.size;
    }
    if (node instanceof THREE.Mesh) {
      summary.meshCount++;
      summary.vertexCount += node.geometry.getAttribute('position')?.count ?? 0;
      if (node instanceof THREE.InstancedMesh) {
        summary.instancedMeshCount++;
        summary.instanceCount += node.count;
      }
    }
  });
  return summary;
}

export type ValueQuery =
  | { readonly equals: unknown }
  | { readonly minimum?: number; readonly maximum?: number }
  | { readonly includes?: unknown; readonly some?: ValueQuery }
  | { readonly every?: ValueQuery }
  | { readonly allOf: readonly ValueQuery[] }
  | { readonly anyOf: readonly ValueQuery[] }
  | { readonly not: ValueQuery }
  | { readonly descriptionIncludes: string }
  | { readonly fields: Readonly<Record<string, ValueQuery>> };

export type BuilderQuery = {
  readonly id?: string;
  readonly builderType?: BuilderKind | readonly BuilderKind[];
  readonly outputType?: ObjectKind | readonly ObjectKind[];
  readonly inputs?: Readonly<Record<string, ValueQuery>>;
  readonly where?: (builder: BuilderDefinition) => boolean;
};

export class BuilderRegistry {
  private readonly definitions = new Map<string, BuilderDefinition>();

  register<P extends object, O extends WorldObject>(
    definition: BuilderDefinition<P, O>,
  ): BuilderDefinition<P, O> {
    if (this.definitions.has(definition.id))
      throw new Error(`Builder "${definition.id}" is already registered.`);
    this.definitions.set(definition.id, definition as unknown as BuilderDefinition);
    return definition;
  }

  get(id: string): BuilderDefinition | undefined {
    return this.definitions.get(id);
  }

  require<P extends object = object, O extends WorldObject = WorldObject>(
    id: string,
  ): BuilderDefinition<P, O> {
    const definition = this.get(id);
    if (!definition) throw new RangeError(`No builder is registered with id "${id}".`);
    return definition as unknown as BuilderDefinition<P, O>;
  }

  find(query: BuilderQuery): BuilderDefinition[] {
    return [...this.definitions.values()].filter((definition) => matchesBuilder(definition, query));
  }

  resolve(query: BuilderQuery): BuilderDefinition {
    const match = this.find(query)[0];
    if (!match) throw new RangeError(`No builder matches ${describeQuery(query)}.`);
    return match;
  }

  list(): readonly BuilderDefinition[] {
    return [...this.definitions.values()];
  }
}

function matchesBuilder(builder: BuilderDefinition, query: BuilderQuery): boolean {
  if (query.id && builder.id !== query.id) return false;
  if (query.builderType && !contains(query.builderType, builder.builderType)) return false;
  if (query.outputType && !contains(query.outputType, builder.outputType)) return false;
  const inputValues = builder.inputSchema.fields as Record<
    string,
    { schema: SchemaNode; label: string; description: string }
  >;
  if (
    query.inputs &&
    !Object.entries(query.inputs).every(([key, constraint]) => {
      const field = inputValues[key];
      return (
        field !== undefined && matchesSchema(field.schema, constraint, `${field.label} ${field.description}`)
      );
    })
  )
    return false;
  return query.where?.(builder) ?? true;
}

type SchemaNode = {
  kind: string;
  description: string;
  minimum?: number;
  maximum?: number;
  values?: readonly string[];
  element?: SchemaNode;
  fields?: Record<string, { schema: SchemaNode; label: string; description: string }>;
};

function matchesSchema(
  valueSchema: SchemaNode,
  query: ValueQuery,
  description = valueSchema.description,
): boolean {
  if ('allOf' in query) return query.allOf.every((part) => matchesSchema(valueSchema, part, description));
  if ('anyOf' in query) return query.anyOf.some((part) => matchesSchema(valueSchema, part, description));
  if ('not' in query) return !matchesSchema(valueSchema, query.not, description);
  if ('descriptionIncludes' in query)
    return description.toLowerCase().includes(query.descriptionIncludes.toLowerCase());
  if ('equals' in query) {
    if (valueSchema.kind === 'enum') return valueSchema.values?.includes(String(query.equals)) ?? false;
    if (valueSchema.kind === 'number' && typeof query.equals === 'number') {
      return (
        (valueSchema.minimum === undefined || query.equals >= valueSchema.minimum) &&
        (valueSchema.maximum === undefined || query.equals <= valueSchema.maximum)
      );
    }
    if (valueSchema.kind === 'string' || valueSchema.kind === 'builder-reference')
      return typeof query.equals === 'string';
    if (valueSchema.kind === 'boolean') return typeof query.equals === 'boolean';
    return false;
  }
  if ('minimum' in query || 'maximum' in query) {
    if (valueSchema.kind !== 'number') return false;
    return (
      (query.minimum === undefined ||
        valueSchema.minimum === undefined ||
        valueSchema.minimum <= query.minimum) &&
      (query.maximum === undefined ||
        valueSchema.maximum === undefined ||
        valueSchema.maximum >= query.maximum)
    );
  }
  if ('includes' in query || 'some' in query || 'every' in query) {
    if (valueSchema.kind === 'enum' && 'includes' in query)
      return valueSchema.values?.includes(String(query.includes)) ?? false;
    if (valueSchema.kind !== 'array' || !valueSchema.element) return false;
    if ('some' in query && query.some) return matchesSchema(valueSchema.element, query.some);
    if ('every' in query && query.every) return matchesSchema(valueSchema.element, query.every);
    return (
      'includes' in query &&
      valueSchema.element.kind === 'enum' &&
      (valueSchema.element.values?.includes(String(query.includes)) ?? false)
    );
  }
  return (
    'fields' in query &&
    valueSchema.kind === 'object' &&
    Object.entries(query.fields).every(([key, child]) => {
      const field = valueSchema.fields?.[key];
      return field !== undefined && matchesSchema(field.schema, child, `${field.label} ${field.description}`);
    })
  );
}

function contains<T>(values: T | readonly T[], value: T): boolean {
  return Array.isArray(values) ? values.includes(value) : values === value;
}

function describeQuery(query: BuilderQuery): string {
  const parts = [
    query.id && `id=${query.id}`,
    query.builderType && `type=${query.builderType}`,
    query.outputType && `output=${query.outputType}`,
  ].filter(Boolean);
  return parts.length ? parts.join(', ') : 'the supplied schema constraints';
}
