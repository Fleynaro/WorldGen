import {
  describeFields,
  type FieldPresentation,
  type ObjectSchema,
  type FieldMap,
  type NumberSchema,
} from '../core/schema/schema';
import type { BuilderRegistry } from '../core/builders/builder-registry';
import type { BuilderDefinition } from '../core/builders/builder-registry';
import { WorldObject } from '../core/world/world-object';

export type InspectorElements = {
  readonly title: HTMLElement;
  readonly description: HTMLElement;
  readonly objectType: HTMLElement;
  readonly builderId: HTMLElement;
  readonly content: HTMLElement;
  readonly copyButton: HTMLButtonElement;
  readonly focusButton: HTMLButtonElement;
};

export function renderWorldOverview(
  elements: InspectorElements,
  registry: BuilderRegistry,
  builderCount: number,
): void {
  elements.title.textContent = 'World Overview';
  elements.description.textContent = `Generated world with ${builderCount} inspectable objects and ${registry.list().length} discoverable builders. Search the registry or select a scene object to inspect its schema.`;
  elements.objectType.textContent = 'WORLD';
  elements.builderId.textContent = 'world.landscape-composer';
  elements.copyButton.disabled = true;
  elements.focusButton.disabled = true;
  elements.content.replaceChildren();
  const searchSection = create('section', 'schema-section');
  const heading = create('div', 'schema-section-title', 'BUILDER REGISTRY');
  const count = create('span', '', `${registry.list().length} DEFINITIONS`);
  heading.append(count);
  searchSection.append(heading);
  const searchLabel = create('label', 'property-key', 'SEARCH BY NAME, DESCRIPTION, INPUT, OR OUTPUT');
  const search = document.createElement('input');
  search.type = 'search';
  search.placeholder = 'Try “terrain”, “season”, or “house”…';
  search.className = 'builder-search';
  search.setAttribute('aria-label', 'Search registered builders');
  const results = create('div', 'builder-results');
  search.addEventListener('input', () => drawBuilderResults(results, registry, search.value));
  searchLabel.append(search);
  searchSection.append(searchLabel, results);
  elements.content.append(searchSection);
  drawBuilderResults(results, registry, '');
}

export function renderObjectInspector(
  elements: InspectorElements,
  object: WorldObject,
  registry: BuilderRegistry,
  selectedAnchorId?: string,
  onToggleAnchor?: (anchorId: string) => void,
): void {
  elements.title.textContent = object.metadata.displayName;
  elements.description.textContent = object.metadata.description;
  elements.objectType.textContent = object.metadata.objectType.toUpperCase();
  elements.builderId.textContent = object.metadata.builderId;
  elements.copyButton.disabled = false;
  elements.focusButton.disabled = false;
  elements.content.replaceChildren();

  const builder = registry.get(object.metadata.builderId);
  renderProperties(elements.content, object);
  renderAnchors(elements.content, object, selectedAnchorId, onToggleAnchor);
  renderMethods(elements.content, object);
  if (builder) renderBuilderSchema(elements.content, builder);
}

function renderProperties(container: HTMLElement, object: WorldObject): void {
  const section = sectionWithCount('PROPERTIES', Object.keys(object.properties).length);
  const fields = describeFields(object.propertySchema);
  fields.forEach((field) => {
    const row = create('div', 'property-row');
    row.append(create('span', 'property-key', field.label.toUpperCase()));
    const value = create('span', 'property-value', formatValue(object.properties[field.key]));
    value.dataset.propertyValue = field.key;
    row.append(value);
    if (field.description) row.append(create('p', 'property-description', field.description));
    section.append(row);
  });
  container.append(section);
}

function renderAnchors(
  container: HTMLElement,
  object: WorldObject,
  selectedAnchorId?: string,
  onToggleAnchor?: (anchorId: string) => void,
): void {
  const section = sectionWithCount('ANCHORS', object.anchors.length);
  if (object.anchors.length === 0)
    section.append(create('p', 'property-description', 'This object does not expose spatial anchors.'));
  object.anchors.forEach((anchor) => {
    const card = create('article', 'anchor-card');
    const header = create('div', 'anchor-card-head');
    header.append(create('strong', 'anchor-name', anchor.name), create('span', 'anchor-kind', anchor.type));
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'anchor-highlight-button';
    toggle.textContent = selectedAnchorId === anchor.id ? 'HIDE' : 'HIGHLIGHT';
    toggle.setAttribute('aria-pressed', String(selectedAnchorId === anchor.id));
    toggle.addEventListener('click', () => onToggleAnchor?.(anchor.id));
    header.append(toggle);
    const description = create('p', 'anchor-description', anchor.description);
    const dimensions =
      anchor.shape.kind === 'box'
        ? `${anchor.shape.size[0].toFixed(1)} × ${anchor.shape.size[1].toFixed(1)} × ${anchor.shape.size[2].toFixed(1)} units`
        : anchor.shape.kind === 'point'
          ? 'Single local point'
          : `${anchor.shape.vertices.length} surface vertices`;
    const position = create(
      'div',
      'anchor-measurements',
      `LOCAL POSITION  ${anchor.position.map((value) => value.toFixed(2)).join(' · ')}   /   ${dimensions}`,
    );
    const flags = create('div', 'anchor-flags');
    flags.append(create('span', '', anchor.shape.kind.toUpperCase()));
    flags.append(create('span', '', anchor.visible ? 'VISIBLE SURFACE' : 'DEBUG ONLY'));
    anchor.tags.forEach((tag) => flags.append(create('span', '', tag.toUpperCase())));
    card.append(header, description, position, flags);
    section.append(card);
  });
  container.append(section);
}

function renderMethods(container: HTMLElement, object: WorldObject): void {
  const section = sectionWithCount('METHODS', object.methods.size);
  if (object.methods.size === 0)
    section.append(create('p', 'property-description', 'No interactive methods are exposed.'));
  object.methods.forEach((method) => {
    const card = create('article', 'method-card');
    const header = create('div', 'method-card-head');
    header.append(
      create('strong', 'method-name', method.schema.name),
      create('span', 'anchor-kind', `CALLABLE · ${method.schema.resultSchema?.kind ?? 'VALUE'}`),
    );
    card.append(header, create('p', 'method-description', method.schema.description));
    const fields = describeFields(method.schema.arguments);
    const result = create('div', 'method-result');
    const control = method.schema.control;
    if (control?.kind === 'normalized-number') {
      const field = fields.find((entry) => entry.key === control.field);
      if (field) {
        const range = create('div', 'method-range');
        const slider = document.createElement('input');
        slider.type = 'range';
        slider.min = String(field.minimum ?? 0);
        slider.max = String(field.maximum ?? 1);
        slider.step = String(field.step ?? 0.01);
        slider.value = String(object.properties[control.field] ?? 0);
        const output = create('output', '', `${Math.round(Number(slider.value) * 100)}%`);
        slider.setAttribute('aria-label', field.description);
        slider.addEventListener('input', () => {
          const value = Number(slider.value);
          try {
            const resultValue = object.invokeMethod(method.schema.id, { [field.key]: value });
            output.textContent = `${Math.round(value * 100)}%`;
            result.textContent = `${method.schema.resultDescription} ${String(resultValue)}`;
            const changedProperty = card
              .closest('#inspectorContent')
              ?.querySelector<HTMLElement>(`[data-property-value="${control.field}"]`);
            if (changedProperty) changedProperty.textContent = formatValue(object.properties[control.field]);
          } catch (error) {
            result.textContent = error instanceof Error ? error.message : 'Method call failed.';
          }
        });
        range.append(slider, output);
        card.append(range);
      }
    } else {
      renderMethodArguments(card, fields, method.schema.arguments);
      const invoke = document.createElement('button');
      invoke.type = 'button';
      invoke.className = 'invoke-button';
      invoke.textContent = 'RUN METHOD';
      invoke.addEventListener('click', () => {
        const args = readMethodArguments(card);
        try {
          result.textContent = `${method.schema.resultDescription} ${String(object.invokeMethod(method.schema.id, args))}`;
        } catch (error) {
          result.textContent = error instanceof Error ? error.message : 'Method call failed.';
        }
      });
      card.append(invoke);
    }
    card.append(result);
    section.append(card);
  });
  container.append(section);
}

function renderMethodArguments(
  card: HTMLElement,
  fields: readonly FieldPresentation[],
  source: ObjectSchema<FieldMap>,
): void {
  if (!fields.length) return;
  const container = create('div', 'method-args');
  fields.forEach((field) => {
    const label = document.createElement('label');
    label.textContent = `${field.label.toUpperCase()} · ${field.description}`;
    const input = document.createElement('input');
    const schemaField = source.fields[field.key];
    input.dataset.argument = field.key;
    if (field.kind === 'number') {
      input.type = 'number';
      if (field.minimum !== undefined) input.min = String(field.minimum);
      if (field.maximum !== undefined) input.max = String(field.maximum);
      const numericSchema =
        schemaField?.schema.kind === 'number' ? (schemaField.schema as NumberSchema) : undefined;
      input.value = String(numericSchema?.minimum ?? 0);
    } else if (field.kind === 'boolean') input.type = 'checkbox';
    else input.type = 'text';
    label.append(input);
    container.append(label);
  });
  card.append(container);
}

function readMethodArguments(card: HTMLElement): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  card.querySelectorAll<HTMLInputElement>('[data-argument]').forEach((input) => {
    const name = input.dataset.argument;
    if (!name) return;
    result[name] =
      input.type === 'number' ? Number(input.value) : input.type === 'checkbox' ? input.checked : input.value;
  });
  return result;
}

function renderBuilderSchema(container: HTMLElement, builder: BuilderDefinition): void {
  const fields = describeFields(builder.inputSchema);
  const section = sectionWithCount('BUILDER INPUT SCHEMA', fields.length);
  section.append(create('p', 'property-description', builder.description));
  appendSchemaFields(section, fields);
  container.append(section);
}

function appendSchemaFields(container: HTMLElement, fields: readonly FieldPresentation[], depth = 0): void {
  fields.forEach((field) => {
    const row = create('div', 'property-row');
    row.style.paddingLeft = `${depth * 9}px`;
    row.append(
      create('span', 'property-key', `${field.label.toUpperCase()}${field.optional ? ' · OPTIONAL' : ''}`),
    );
    row.append(create('span', 'property-value', field.kind.toUpperCase()));
    row.append(create('p', 'property-description', field.description));
    container.append(row);
    if (field.nested) appendSchemaFields(container, field.nested, depth + 1);
  });
}

function drawBuilderResults(container: HTMLElement, registry: BuilderRegistry, query: string): void {
  container.replaceChildren();
  const normalized = query.trim().toLowerCase();
  const matches = registry.find({
    where: (builder) => {
      if (!normalized) return true;
      const fields = flattenFields(describeFields(builder.inputSchema));
      return `${builder.id} ${builder.name} ${builder.description} ${builder.builderType} ${builder.outputType} ${fields.map((field) => `${field.key} ${field.label} ${field.description}`).join(' ')}`
        .toLowerCase()
        .includes(normalized);
    },
  });
  if (!matches.length) {
    container.append(create('p', 'property-description', 'No registered builders match this search.'));
    return;
  }
  matches.forEach((builder) => {
    const card = create('article', 'builder-card');
    const head = create('div', 'builder-card-head');
    head.append(
      create('strong', 'anchor-name', builder.name),
      create('span', 'anchor-kind', builder.outputType),
    );
    card.append(head, create('p', 'anchor-description', builder.description));
    const metadata = create(
      'div',
      'builder-card-meta',
      `${builder.id}  ·  ${builder.builderType.toUpperCase()}  ·  ${describeFields(builder.inputSchema).length} INPUTS`,
    );
    card.append(metadata);
    container.append(card);
  });
}

function flattenFields(fields: readonly FieldPresentation[]): FieldPresentation[] {
  return fields.flatMap((field) => [field, ...(field.nested ? flattenFields(field.nested) : [])]);
}

function sectionWithCount(title: string, count: number): HTMLElement {
  const section = document.createElement('details');
  section.className = 'schema-section';
  section.open = title === 'PROPERTIES' || title === 'METHODS' || title === 'ANCHORS';
  const heading = create('summary', 'schema-section-title', title);
  heading.append(create('span', '', String(count).padStart(2, '0')));
  section.append(heading);
  return section;
}

function formatValue(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : value.toFixed(2);
  if (typeof value === 'boolean') return value ? 'Enabled' : 'Disabled';
  if (Array.isArray(value)) return `${value.length} items`;
  if (value && typeof value === 'object') return 'Nested schema data';
  return '—';
}

function create<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text = '',
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}
