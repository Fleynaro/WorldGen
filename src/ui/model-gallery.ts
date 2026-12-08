import * as THREE from 'three';
import { createPreviewStudio } from '../viewport/preview-studio';
import { disposeRenderResources } from '../core/world/dispose-render-resources';
import { presentationBounds } from '../core/world/presentation-bounds';
import { WorldObject } from '../core/world/world-object';
import type { BuilderDefinition, BuilderRegistry } from '../core/builders/builder-registry';
import { createBuildContext } from '../core/builders/build-context';
import type { AnySchema, BuilderReferenceSchema, FieldMap, ObjectSchema } from '../core/schema/schema';
import { describeFields } from '../core/schema/schema';
type ModelEntry = {
  readonly builder: BuilderDefinition;
  defaults?: Record<string, unknown>;
  root?: THREE.Object3D;
  bounds?: THREE.Sphere;
  error?: string;
};
type LightingMode = 'day' | 'studio' | 'night' | 'wireframe';

const gallerySeed = 7401;
export function setupModelGallery(registry: BuilderRegistry): void {
  const dialog = required<HTMLDialogElement>('#modelsDialog');
  const grid = required<HTMLElement>('#modelsGrid');
  const cardContainer = required<HTMLElement>('#modelsCards');
  const canvas = required<HTMLCanvasElement>('#modelsCanvas');
  const cardsSearch = required<HTMLInputElement>('#modelsSearch');
  const categoryFilter = required<HTMLSelectElement>('#modelsCategory');
  const sortFilter = required<HTMLSelectElement>('#modelsSort');
  const detail = required<HTMLElement>('#modelDetail');
  const detailViewport = required<HTMLElement>('#modelDetailViewport');
  const parameterList = required<HTMLElement>('#modelParameters');
  const browse = required<HTMLElement>('#modelsBrowse');
  const cardsCount = required<HTMLElement>('#modelsCount');
  const empty = required<HTMLElement>('#modelsEmpty');
  const detailTitle = required<HTMLElement>('#modelDetailTitle');
  const detailDescription = required<HTMLElement>('#modelDetailDescription');
  const detailTags = required<HTMLElement>('#modelDetailTags');
  const detailBuilder = required<HTMLElement>('#modelBuilderId');
  const detailKind = required<HTMLElement>('#modelDetailKind');
  const buildStatus = required<HTMLElement>('#modelBuildStatus');
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.autoClear = false;

  const scene = new THREE.Scene();
  const previewStudio = createPreviewStudio(renderer, scene);
  const ambient = new THREE.AmbientLight('#ffffff', 0.7);
  const hemisphere = new THREE.HemisphereLight('#fff8ec', '#58654f', 2.2);
  const keyLight = new THREE.DirectionalLight('#fff0d6', 3.2);
  keyLight.position.set(-12, 18, 16);
  const fillLight = new THREE.DirectionalLight('#d8e8f0', 1.15);
  fillLight.position.set(15, 9, -13);
  scene.add(ambient, hemisphere, keyLight, fillLight);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 5000);
  const entries: ModelEntry[] = registry.list().map((builder) => ({ builder }));
  let initialized = false;
  let selected: ModelEntry | undefined;
  let selectedInput: Record<string, unknown> | undefined;
  let lightingMode: LightingMode = 'day';
  let rebuildTimer = 0;
  let detailDragging = false;
  let previousPointer: { x: number; y: number } | undefined;
  let currentZoom = 1;
  let animationFrame = 0;
  let previewQueue: ModelEntry[] = [];
  const queuedPreviews = new Set<string>();
  let previewTimer = 0;
  let activePreviewRoot: THREE.Object3D | undefined;
  let lastRenderTime = 0;
  const entryById = new Map(entries.map((entry) => [entry.builder.id, entry]));

  const previewObserver = new IntersectionObserver(
    (observations) => {
      observations.forEach((observation) => {
        if (!observation.isIntersecting) return;
        previewObserver.unobserve(observation.target);
        const card = observation.target.closest<HTMLElement>('.model-card');
        const entry = card ? entryById.get(card.dataset.builderId ?? '') : undefined;
        if (!entry || entry.builder.preview?.mode === 'on-demand') return;
        if (entry.root || entry.error || queuedPreviews.has(entry.builder.id)) return;
        queuedPreviews.add(entry.builder.id);
        previewQueue.push(entry);
        scheduleNextPreview();
      });
    },
    { root: browse, rootMargin: '120px 0px', threshold: 0.01 },
  );

  const setVisiblePreview = (root: THREE.Object3D | undefined): void => {
    previewStudio.show(root);
    if (activePreviewRoot === root) return;
    if (activePreviewRoot) activePreviewRoot.visible = false;
    activePreviewRoot = root;
    if (activePreviewRoot) activePreviewRoot.visible = true;
  };

  const updateCardState = (entry: ModelEntry): void => {
    const card = cardContainer.querySelector<HTMLElement>(
      `.model-card[data-builder-id="${CSS.escape(entry.builder.id)}"]`,
    );
    if (!card) return;
    card.dataset.previewState = entry.error
      ? 'failed'
      : entry.root
        ? 'ready'
        : entry.builder.preview?.mode === 'on-demand'
          ? 'requires-load'
          : 'pending';
    card.querySelector('.model-preview-load')?.remove();
    if (entry.error && !card.querySelector('.model-card-preview-error')) {
      const message = document.createElement('span');
      message.className = 'model-card-preview-error';
      message.textContent = 'PREVIEW UNAVAILABLE';
      card.querySelector('.model-card-viewport')?.append(message);
    }
  };

  const scheduleNextPreview = (): void => {
    if (previewTimer !== 0 || previewQueue.length === 0) return;
    previewTimer = window.setTimeout(buildNextPreview, 0);
  };

  const categories = [...new Set(entries.map((entry) => entry.builder.builderType))].sort();
  categories.forEach((category) => {
    const option = document.createElement('option');
    option.value = category;
    option.textContent = titleCase(category);
    categoryFilter.append(option);
  });

  const renderCards = (): void => {
    const query = cardsSearch.value.trim().toLowerCase();
    const category = categoryFilter.value;
    const sort = sortFilter.value;
    const filtered = entries
      .filter((entry) => category === 'all' || entry.builder.builderType === category)
      .filter((entry) =>
        `${entry.builder.name} ${entry.builder.id} ${entry.builder.outputType} ${entry.builder.description}`
          .toLowerCase()
          .includes(query),
      )
      .slice();
    if (sort === 'name') filtered.sort((a, b) => a.builder.name.localeCompare(b.builder.name));
    else if (sort === 'category')
      filtered.sort(
        (a, b) =>
          a.builder.builderType.localeCompare(b.builder.builderType) ||
          a.builder.name.localeCompare(b.builder.name),
      );
    cardsCount.textContent = `${filtered.length} / ${entries.length} MODELS`;
    empty.hidden = filtered.length > 0;
    previewObserver.disconnect();
    previewQueue = [];
    queuedPreviews.clear();
    window.clearTimeout(previewTimer);
    previewTimer = 0;
    const cards = filtered.map(createCard);
    cardContainer.replaceChildren(...cards);
    cards.forEach((card) => {
      const entry = entryById.get(card.dataset.builderId ?? '');
      const stage = card.querySelector<HTMLElement>('.model-card-viewport');
      if (!entry || !stage || entry.builder.preview?.mode === 'on-demand') return;
      if (!entry.root && !entry.error) previewObserver.observe(stage);
    });
  };

  const buildNextPreview = (): void => {
    previewTimer = 0;
    const entry = previewQueue.shift();
    if (!entry) return;
    queuedPreviews.delete(entry.builder.id);
    if (!entry.root && !entry.error) {
      try {
        entry.defaults ??= createSchemaSample(
          entry.builder.inputSchema,
          registry,
          new Set([entry.builder.id]),
        );
        mountEntry(entry, entry.defaults);
      } catch (error) {
        entry.error = error instanceof Error ? error.message : String(error);
        console.error(`Unable to create schema-driven preview for ${entry.builder.id}`, error);
      }
      updateCardState(entry);
    }
    if (previewQueue.length > 0) previewTimer = window.setTimeout(buildNextPreview, 80);
  };

  const createCard = (entry: ModelEntry): HTMLElement => {
    const card = document.createElement('article');
    card.className = 'model-card';
    card.dataset.builderId = entry.builder.id;
    card.dataset.previewState = entry.error
      ? 'failed'
      : entry.root
        ? 'ready'
        : entry.builder.preview?.mode === 'on-demand'
          ? 'requires-load'
          : 'pending';
    const stage = document.createElement('div');
    stage.className = 'model-card-viewport';
    if (entry.error) {
      const errorMessage = document.createElement('span');
      errorMessage.className = 'model-card-preview-error';
      errorMessage.textContent = 'PREVIEW UNAVAILABLE';
      stage.append(errorMessage);
    }
    if (entry.builder.preview?.mode === 'on-demand' && !entry.root && !entry.error) {
      const loadButton = document.createElement('button');
      loadButton.className = 'model-preview-load';
      loadButton.type = 'button';
      loadButton.textContent = 'LOAD PREVIEW';
      loadButton.title = entry.builder.preview.reason;
      loadButton.addEventListener('click', (event) => {
        event.stopPropagation();
        loadButton.disabled = true;
        loadButton.textContent = 'BUILDING…';
        card.dataset.previewState = 'loading';
        try {
          entry.defaults ??= createSchemaSample(
            entry.builder.inputSchema,
            registry,
            new Set([entry.builder.id]),
          );
          mountEntry(entry, entry.defaults);
          updateCardState(entry);
        } catch (error) {
          entry.error = error instanceof Error ? error.message : String(error);
          console.error(`Unable to create schema-driven preview for ${entry.builder.id}`, error);
          updateCardState(entry);
        }
      });
      stage.append(loadButton);
    }
    const badge = document.createElement('span');
    badge.className = 'model-card-index';
    badge.textContent = entry.builder.outputType.toUpperCase();
    stage.append(badge);
    const content = document.createElement('button');
    content.className = 'model-card-content';
    content.type = 'button';
    content.setAttribute('aria-label', `Open ${entry.builder.name} model details`);
    const title = document.createElement('strong');
    title.textContent = entry.builder.name;
    const meta = document.createElement('span');
    meta.textContent = `${titleCase(entry.builder.builderType)} · ${entry.builder.id}`;
    const description = document.createElement('p');
    description.textContent = entry.builder.description;
    content.append(title, meta, description);
    card.append(stage, content);
    content.addEventListener('click', () => openDetail(entry));
    card.addEventListener('pointerenter', () => {
      card.classList.add('is-hovered');
    });
    card.addEventListener('pointermove', (event) => {
      const rect = stage.getBoundingClientRect();
      const amount = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      if (entry.root) entry.root.rotation.set(0, amount * Math.PI * 2, 0);
    });
    card.addEventListener('pointerleave', () => {
      card.classList.remove('is-hovered');
      if (entry.root) entry.root.rotation.set(0, 0, 0);
    });
    return card;
  };

  const buildPreview = (entry: ModelEntry, input: Record<string, unknown>): THREE.Object3D => {
    const previewInput = cloneBuilderInput(input);
    const seed = Number(previewInput.seed ?? gallerySeed);
    const parsed = entry.builder.inputSchema.parse(previewInput, 'modelPreview') as object;
    const output = entry.builder.build(
      parsed,
      createBuildContext(seed, `model-library/${entry.builder.id}`, registry),
    );
    const root = output;
    root.updateMatrixWorld(true);
    const bounds = presentationBounds(root);
    if (bounds.isEmpty()) throw new Error(`Builder ${entry.builder.id} produced no visible geometry.`);
    const center = bounds.getCenter(new THREE.Vector3());
    root.position.sub(center);
    root.updateMatrixWorld(true);
    return root;
  };

  const mountEntry = (entry: ModelEntry, input: Record<string, unknown>): void => {
    if (entry.root) {
      if (activePreviewRoot === entry.root) activePreviewRoot = undefined;
      scene.remove(entry.root);
    }
    entry.root = buildPreview(entry, input);
    const bounds = presentationBounds(entry.root);
    entry.bounds = bounds.getBoundingSphere(new THREE.Sphere());
    scene.add(entry.root);
    applyWireframe(entry.root, lightingMode === 'wireframe');
  };

  const frameModel = (entry: ModelEntry, aspect: number): void => {
    const sphere = entry.bounds ?? new THREE.Sphere(new THREE.Vector3(), 4);
    const radius = Math.max(sphere.radius, 1);
    camera.aspect = aspect;
    camera.position.set(radius * 1.9, radius * 1.25, radius * 2.8);
    camera.position.multiplyScalar(currentZoom);
    camera.lookAt(0, 0, 0);
    camera.near = Math.max(0.05, radius / 100);
    camera.far = Math.max(5000, radius * 30);
    camera.updateProjectionMatrix();
  };

  const disposeObject = (object: THREE.Object3D | undefined): void => {
    if (!object) return;
    scene.remove(object);
    disposeRenderResources(object);
  };

  const setLighting = (mode: LightingMode): void => {
    lightingMode = mode;
    const settings: Record<
      LightingMode,
      { background: string; ambient: number; hemisphere: number; key: number; fill: number }
    > = {
      day: { background: '#c8d6cd', ambient: 0.75, hemisphere: 2.4, key: 3.5, fill: 1.2 },
      studio: { background: '#dad7ce', ambient: 1.1, hemisphere: 1.35, key: 2.4, fill: 2.2 },
      night: { background: '#131c2a', ambient: 0.25, hemisphere: 0.8, key: 0.6, fill: 1.7 },
      wireframe: { background: '#17201f', ambient: 0.9, hemisphere: 1.2, key: 2.2, fill: 0.7 },
    };
    const choice = settings[mode];
    scene.background = new THREE.Color(choice.background);
    ambient.intensity = choice.ambient;
    hemisphere.intensity = choice.hemisphere;
    keyLight.intensity = choice.key;
    fillLight.intensity = choice.fill;
    keyLight.color.set(mode === 'night' ? '#91b6ff' : '#fff0d6');
    fillLight.color.set(mode === 'night' ? '#87aaf2' : '#d8e8f0');
    scene.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        if ('wireframe' in material)
          (material as THREE.Material & { wireframe: boolean }).wireframe = mode === 'wireframe';
      }
    });
    document.querySelectorAll<HTMLButtonElement>('[data-model-light]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.modelLight === mode));
    });
  };

  const draw = (): void => {
    if (!dialog.open) {
      animationFrame = 0;
      return;
    }
    animationFrame = requestAnimationFrame(draw);
    const now = performance.now();
    if (now - lastRenderTime < 33) return;
    lastRenderTime = now;
    const detailOpen = !detail.hidden && selected !== undefined;
    const host = detailOpen ? detailViewport : grid;
    if (!detailOpen) canvas.classList.remove('models-canvas-detail');
    else canvas.classList.add('models-canvas-detail');
    if (canvas.parentElement !== host) host.prepend(canvas);
    const rect = host.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const pixelRatio = renderer.getPixelRatio();
    const width = Math.max(1, Math.round(rect.width * pixelRatio));
    const height = Math.max(1, Math.round(rect.height * pixelRatio));
    if (canvas.width !== width || canvas.height !== height) renderer.setSize(rect.width, rect.height, false);
    renderer.setScissorTest(true);
    if (detailOpen && selected) {
      renderer.setViewport(0, 0, canvas.width, canvas.height);
      renderer.setScissor(0, 0, canvas.width, canvas.height);
      renderer.clear(true, true, true);
      setVisiblePreview(selected.root);
      frameModel(selected, rect.width / rect.height);
      renderer.render(scene, camera);
    } else {
      renderer.setViewport(0, 0, canvas.width, canvas.height);
      renderer.setScissor(0, 0, canvas.width, canvas.height);
      renderer.clear(true, true, true);
      const gridRect = grid.getBoundingClientRect();
      const visibleCards = [...cardContainer.querySelectorAll<HTMLElement>('.model-card')];
      visibleCards.forEach((card) => {
        const stage = card.querySelector<HTMLElement>('.model-card-viewport');
        const entry = entryById.get(card.dataset.builderId ?? '');
        if (!stage || !entry?.root) return;
        const stageRect = stage.getBoundingClientRect();
        const left = Math.round((stageRect.left - gridRect.left) * pixelRatio);
        const bottom = Math.round((gridRect.bottom - stageRect.bottom) * pixelRatio);
        const stageWidth = Math.round(stageRect.width * pixelRatio);
        const stageHeight = Math.round(stageRect.height * pixelRatio);
        if (
          left + stageWidth <= 0 ||
          bottom + stageHeight <= 0 ||
          left >= canvas.width ||
          bottom >= canvas.height
        )
          return;
        renderer.setViewport(left, bottom, stageWidth, stageHeight);
        renderer.setScissor(left, bottom, stageWidth, stageHeight);
        renderer.clear(true, true, true);
        setVisiblePreview(entry.root);
        entry.root.rotation.set(0, entry.root.rotation.y, 0);
        frameModel(entry, stageRect.width / stageRect.height);
        renderer.render(scene, camera);
      });
    }
    renderer.setScissorTest(false);
  };

  const renderControls = (entry: ModelEntry): void => {
    parameterList.replaceChildren();
    const inputEditor = entry.builder.inputEditor;
    const refreshers: Array<() => void> = [];
    const syncControls = (): void => {
      if (inputEditor) refreshers.forEach((refresh) => refresh());
    };
    const fields = describeFields(
      entry.builder.inputSchema as import('../core/schema/schema').ObjectSchema<FieldMap>,
    );
    const renderField = (
      field: (typeof fields)[number],
      parent: HTMLElement,
      path: string[],
      schema: AnySchema,
    ): void => {
      const value = getPath(selectedInput ?? {}, path);
      if (schema.kind === 'instance') return;
      if (schema.kind === 'object' && field.nested) {
        const group = document.createElement('details');
        group.className = 'model-control-group';
        group.dataset.fieldPath = path.join('.');
        if (path.length === 1)
          group.open =
            path[0] === 'interiorLayout' || (inputEditor?.initiallyExpanded?.includes(path[0]!) ?? false);
        const heading = document.createElement('summary');
        heading.textContent = field.label;
        const children = document.createElement('div');
        children.className = 'model-control-children';
        const nestedSchema = (schema as unknown as ObjectSchema<FieldMap>).fields;
        const nestedDescriptions = describeFields(
          schema as import('../core/schema/schema').ObjectSchema<FieldMap>,
        );
        nestedDescriptions.forEach((nested) => {
          const nestedField = nestedSchema[nested.key];
          if (nestedField) renderField(nested, children, [...path, nested.key], nestedField.schema);
        });
        group.append(heading, children);
        parent.append(group);
        return;
      }
      const fieldRow = document.createElement('label');
      fieldRow.className = 'model-control';
      fieldRow.dataset.fieldPath = path.join('.');
      const label = document.createElement('span');
      label.className = 'model-control-label';
      label.textContent = field.label;
      label.title = field.description;
      fieldRow.append(label);
      const update = (nextValue: unknown): void => {
        if (!selectedInput || inputEditor?.isReadOnly(selectedInput, path)) return;
        setPath(selectedInput, path, nextValue);
        if (inputEditor) {
          selectedInput = inputEditor.resolve(selectedInput);
          syncControls();
        }
        scheduleBuild();
      };
      let control: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
      const bindProjection = (element: typeof control, output?: HTMLOutputElement): void => {
        if (!inputEditor) return;
        refreshers.push(() => {
          if (!selectedInput) return;
          const readOnly = inputEditor.isReadOnly(selectedInput, path);
          const wasReadOnly = element.disabled;
          element.disabled = readOnly;
          fieldRow.title = readOnly ? 'Read-only in the current profile mode.' : '';
          // Update derived values in place without replacing the slider being dragged.
          if (!readOnly && !wasReadOnly) return;
          const next = getPath(selectedInput, path);
          if (element instanceof HTMLInputElement && element.type === 'checkbox')
            element.checked = Boolean(next);
          else element.value = String(next ?? '');
          if (output) {
            output.value = element.value;
            output.textContent = element.value;
          }
        });
      };
      if (schema.kind === 'builder-reference') {
        const builderSelect = document.createElement('select');
        builderSelect.className = 'model-control-input';
        for (const candidate of findBuilderReferences(schema as BuilderReferenceSchema, registry)) {
          const option = document.createElement('option');
          option.value = candidate.id;
          option.textContent = candidate.name;
          builderSelect.append(option);
        }
        builderSelect.value = String(value ?? '');
        builderSelect.addEventListener('change', () => update(builderSelect.value));
        control = builderSelect;
      } else if (schema.kind === 'enum') {
        control = document.createElement('select');
        for (const optionValue of (schema as unknown as { values: readonly string[] }).values) {
          const option = document.createElement('option');
          option.value = optionValue;
          option.textContent = titleCase(optionValue.replaceAll('-', ' '));
          control.append(option);
        }
        control.value = String(value ?? '');
        control.addEventListener('change', () => update(control.value));
      } else if (schema.kind === 'boolean') {
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = Boolean(value);
        checkbox.classList.add('model-control-input');
        checkbox.addEventListener('change', () => update(checkbox.checked));
        control = checkbox;
      } else if (schema.kind === 'number') {
        const details = field as (typeof fields)[number];
        if (details.minimum !== undefined && details.maximum !== undefined) {
          const wrapper = document.createElement('div');
          wrapper.className = 'model-range-control';
          control = document.createElement('input');
          control.type = 'range';
          control.min = String(details.minimum);
          control.max = String(details.maximum);
          control.step = String(details.step ?? 0.01);
          control.value = String(value ?? details.minimum);
          const output = document.createElement('output');
          output.value = control.value;
          output.textContent = control.value;
          control.addEventListener('input', () => {
            output.value = control.value;
            output.textContent = control.value;
            update(Number(control.value));
          });
          bindProjection(control, output);
          wrapper.append(control, output);
          fieldRow.append(wrapper);
          parent.append(fieldRow);
          return;
        }
        control = document.createElement('input');
        control.type = 'number';
        control.step = String(details.step ?? 'any');
        control.value = String(value ?? 0);
        control.addEventListener('change', () => update(Number(control.value)));
      } else if (schema.kind === 'string' && typeof value === 'string' && /^#[\da-f]{6}$/i.test(value)) {
        control = document.createElement('input');
        control.type = 'color';
        control.value = value;
        control.addEventListener('input', () => update(control.value));
      } else if (schema.kind === 'array') {
        control = document.createElement('textarea');
        control.rows = 2;
        control.value = JSON.stringify(value ?? []);
        control.addEventListener('change', () => {
          try {
            update(JSON.parse(control.value) as unknown);
          } catch {
            control.setCustomValidity('Enter valid JSON.');
            control.reportValidity();
          }
        });
      } else {
        control = document.createElement('input');
        control.type = 'text';
        control.value = String(value ?? '');
        control.addEventListener('change', () => update(control.value));
      }
      bindProjection(control);
      control.classList.add('model-control-input');
      fieldRow.append(control);
      parent.append(fieldRow);
    };
    fields.forEach((field) => {
      const metadata = entry.builder.inputSchema.fields[field.key];
      if (metadata) renderField(field, parameterList, [field.key], metadata.schema);
    });
    syncControls();
  };

  const scheduleBuild = (): void => {
    window.clearTimeout(rebuildTimer);
    buildStatus.textContent = 'REBUILDING MODEL…';
    rebuildTimer = window.setTimeout(() => {
      if (!selected || !selectedInput) return;
      try {
        const old = selected.root;
        mountEntry(selected, selectedInput);
        disposeObject(old);
        buildStatus.textContent = 'MODEL UPDATED';
      } catch (error) {
        buildStatus.textContent = error instanceof Error ? error.message : String(error);
      }
    }, 90);
  };

  const openDetail = (entry: ModelEntry): void => {
    try {
      entry.defaults ??= createSchemaSample(entry.builder.inputSchema, registry, new Set([entry.builder.id]));
    } catch (error) {
      buildStatus.textContent = error instanceof Error ? error.message : String(error);
      return;
    }
    selected = entry;
    if (entry.root) entry.root.rotation.set(0, 0, 0);
    selectedInput = cloneBuilderInput(entry.defaults);
    if (entry.builder.inputEditor) selectedInput = entry.builder.inputEditor.resolve(selectedInput);
    detailTitle.textContent = entry.builder.name;
    detailDescription.textContent = entry.builder.description;
    detailBuilder.textContent = entry.builder.id;
    detailKind.textContent = `${titleCase(entry.builder.builderType)} · ${entry.builder.outputType}`;
    detailTags.replaceChildren();
    [entry.builder.builderType, entry.builder.outputType].forEach((tag) => {
      const badge = document.createElement('span');
      badge.textContent = titleCase(tag);
      detailTags.append(badge);
    });
    detail.hidden = false;
    browse.hidden = true;
    currentZoom = 1;
    try {
      mountEntry(entry, selectedInput);
      updateCardState(entry);
      renderControls(entry);
      buildStatus.textContent = 'MODEL READY';
    } catch (error) {
      buildStatus.textContent = error instanceof Error ? error.message : String(error);
    }
  };

  required<HTMLButtonElement>('#showModelsButton').addEventListener('click', () => {
    if (!initialized) {
      initialized = true;
    }
    renderCards();
    dialog.showModal();
    if (animationFrame === 0) animationFrame = requestAnimationFrame(draw);
    requestAnimationFrame(() => {
      void renderer.domElement.offsetWidth;
    });
  });
  required<HTMLButtonElement>('#closeModelsButton').addEventListener('click', () => dialog.close());
  required<HTMLButtonElement>('#backToModelsButton').addEventListener('click', () => {
    detail.hidden = true;
    browse.hidden = false;
    selected = undefined;
    selectedInput = undefined;
    currentZoom = 1;
    if (canvas.parentElement !== grid) grid.prepend(canvas);
  });
  cardsSearch.addEventListener('input', renderCards);
  categoryFilter.addEventListener('change', renderCards);
  sortFilter.addEventListener('change', renderCards);
  document.querySelectorAll<HTMLButtonElement>('[data-model-light]').forEach((button) => {
    button.addEventListener('click', () => setLighting(button.dataset.modelLight as LightingMode));
  });
  detailViewport.addEventListener('pointerdown', (event) => {
    if (!selected || event.button !== 0) return;
    detailDragging = true;
    previousPointer = { x: event.clientX, y: event.clientY };
    detailViewport.setPointerCapture(event.pointerId);
  });
  detailViewport.addEventListener('pointermove', (event) => {
    if (!detailDragging || !selected?.root || !previousPointer) return;
    selected.root.rotation.y += (event.clientX - previousPointer.x) * 0.009;
    selected.root.rotation.x += (event.clientY - previousPointer.y) * 0.009;
    previousPointer = { x: event.clientX, y: event.clientY };
  });
  const endDrag = (): void => {
    detailDragging = false;
    previousPointer = undefined;
  };
  detailViewport.addEventListener('pointerup', endDrag);
  detailViewport.addEventListener('pointercancel', endDrag);
  detailViewport.addEventListener(
    'wheel',
    (event) => {
      if (!selected) return;
      event.preventDefault();
      currentZoom = Math.max(0.35, Math.min(2.5, currentZoom + Math.sign(event.deltaY) * 0.08));
    },
    { passive: false },
  );
  dialog.addEventListener('close', () => {
    previewObserver.disconnect();
    previewQueue = [];
    queuedPreviews.clear();
    window.clearTimeout(previewTimer);
    previewTimer = 0;
    detail.hidden = true;
    browse.hidden = false;
    selected = undefined;
    selectedInput = undefined;
    entries.forEach((entry) => {
      if (entry.builder.preview?.mode !== 'on-demand' || !entry.root) return;
      disposeObject(entry.root);
      entry.root = undefined;
      entry.bounds = undefined;
      entry.defaults = undefined;
      updateCardState(entry);
    });
    activePreviewRoot = undefined;
    if (canvas.parentElement !== grid) grid.prepend(canvas);
  });

  renderCards();
  setLighting('day');
  window.addEventListener('beforeunload', () => {
    cancelAnimationFrame(animationFrame);
    window.clearTimeout(rebuildTimer);
    window.clearTimeout(previewTimer);
    previewObserver.disconnect();
    entries.forEach((entry) => disposeObject(entry.root));
    previewStudio.dispose();
    renderer.dispose();
  });
}

function createSchemaSample(
  inputSchema: BuilderDefinition['inputSchema'],
  registry: BuilderRegistry,
  ancestry: ReadonlySet<string>,
): Record<string, unknown> {
  const output: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(inputSchema.fields) as [string, FieldMap[string]][]) {
    const path = [key];
    if (field.optional && field.defaultValue === undefined) continue;
    const value =
      field.schema.kind === 'builder-reference'
        ? createSchemaValue(field.schema, key, path, registry, ancestry)
        : field.defaultValue === undefined
          ? createSchemaValue(field.schema, key, path, registry, ancestry)
          : compactPreviewValue(field.defaultValue, key);
    if (value !== undefined) output[key] = value;
  }
  return output;
}

function createSchemaValue(
  valueSchema: AnySchema,
  key: string,
  path: readonly string[],
  registry: BuilderRegistry,
  ancestry: ReadonlySet<string>,
): unknown {
  if (valueSchema.kind === 'object') {
    const objectSchema = valueSchema as unknown as ObjectSchema<FieldMap>;
    const output: Record<string, unknown> = {};
    for (const [childKey, field] of Object.entries(objectSchema.fields) as [string, FieldMap[string]][]) {
      if (field.optional && field.defaultValue === undefined) continue;
      const childPath = [...path, childKey];
      output[childKey] =
        field.schema.kind === 'builder-reference'
          ? createSchemaValue(field.schema, childKey, childPath, registry, ancestry)
          : field.defaultValue === undefined
            ? createSchemaValue(field.schema, childKey, childPath, registry, ancestry)
            : compactPreviewValue(field.defaultValue, childKey);
    }
    return output;
  }
  if (valueSchema.kind === 'instance') {
    const description = valueSchema.description.toLowerCase();
    const outputKind = registry
      .list()
      .map((builder) => builder.outputType)
      .sort((left, right) => right.length - left.length)
      .find((kind) => description.includes(kind));
    const compatible = outputKind ? registry.find({ outputType: outputKind })[0] : undefined;
    if (!compatible || ancestry.has(compatible.id))
      throw new Error(`No acyclic preview builder supplies ${valueSchema.description}`);
    const nestedAncestry = new Set(ancestry).add(compatible.id);
    const input = createSchemaSample(compatible.inputSchema, registry, nestedAncestry);
    const seed = Number(input.seed ?? gallerySeed);
    return compatible.build(
      compatible.inputSchema.parse(input, `modelPreview.${compatible.id}`) as object,
      createBuildContext(seed, `model-library/fixture/${compatible.id}`, registry),
    );
  }
  if (valueSchema.kind === 'enum') return (valueSchema as unknown as { values: readonly string[] }).values[0];
  if (valueSchema.kind === 'array') return [];
  if (valueSchema.kind === 'boolean') return true;
  if (valueSchema.kind === 'builder-reference') {
    const builder = findBuilderReferences(valueSchema as BuilderReferenceSchema, registry)[0];
    if (!builder) throw new Error(`No registered builder matches the schema reference for ${key}.`);
    return builder.id;
  }
  if (valueSchema.kind === 'string') return createStringSample(key, valueSchema.description);
  if (valueSchema.kind === 'number')
    return createNumberSample(key, path, valueSchema as AnySchema & { minimum?: number; maximum?: number });
  return undefined;
}

function createNumberSample(
  key: string,
  path: readonly string[],
  numberSchema: AnySchema & { minimum?: number; maximum?: number },
): number {
  const normalizedKey = key.toLowerCase();
  if (normalizedKey === 'seed') return gallerySeed;
  let preferred = 1;
  if (/resolution/.test(normalizedKey)) preferred = 48;
  else if (/(count|number|tiers|segments|seats|windows)/.test(normalizedKey)) preferred = 2;
  else if (/(width|length)/.test(normalizedKey)) preferred = path.includes('landscape') ? 110 : 4;
  else if (/depth/.test(normalizedKey)) preferred = 8;
  else if (/height/.test(normalizedKey)) preferred = 6;
  else if (/thickness|radius/.test(normalizedKey)) preferred = 0.3;
  else if (/density|amplitude|slope|spacing|spread/.test(normalizedKey)) preferred = 0.5;
  const minimum = numberSchema.minimum;
  const maximum = numberSchema.maximum;
  if (minimum !== undefined) preferred = Math.max(minimum, preferred);
  if (maximum !== undefined) preferred = Math.min(maximum, preferred);
  return preferred;
}

function createStringSample(key: string, description: string): string {
  const normalizedKey = key.toLowerCase();
  const normalizedDescription = description.toLowerCase();
  if (normalizedKey === 'material') return 'oak';
  if (/color|colour/.test(normalizedKey) || /hexadecimal .*color/.test(normalizedDescription)) {
    if (/roof|shadow|dark/.test(normalizedKey)) return '#536058';
    if (/bark|wood/.test(normalizedKey)) return '#896444';
    return '#78936d';
  }
  return 'Generated';
}

function findBuilderReferences(
  reference: BuilderReferenceSchema,
  registry: BuilderRegistry,
): BuilderDefinition[] {
  return registry
    .list()
    .filter(
      (builder) =>
        (!reference.builderType || builder.builderType === reference.builderType) &&
        (!reference.outputType || builder.outputType === reference.outputType),
    );
}

function compactPreviewValue(value: unknown, key: string): unknown {
  if (typeof value === 'number') {
    if (key === 'seed') return gallerySeed;
    if (/(count|number|tiers|segments|seats|windows)/i.test(key)) return Math.min(value, 24);
    if (/resolution/i.test(key)) return Math.min(value, 48);
    if (/^width$/i.test(key) && value > 160) return 110;
    if (/^density$/i.test(key) && value > 0.25) return 0.2;
    return value;
  }
  if (Array.isArray(value)) return value.slice(0, 24).map((entry) => compactPreviewValue(entry, key));
  if (typeof value === 'object' && value !== null && !(value instanceof WorldObject))
    return Object.fromEntries(
      Object.entries(value).map(([childKey, child]) => [childKey, compactPreviewValue(child, childKey)]),
    );
  return cloneBuilderInput(value);
}

function cloneBuilderInput<T>(value: T): T {
  if (value instanceof WorldObject) return value.deepCopy('gallery-input') as T;
  if (Array.isArray(value)) return value.map((item) => cloneBuilderInput(item)) as T;
  if (typeof value === 'object' && value !== null)
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, cloneBuilderInput(item)]),
    ) as T;
  return value;
}

function getPath(source: Record<string, unknown>, path: readonly string[]): unknown {
  return path.reduce<unknown>(
    (value, key) =>
      typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined,
    source,
  );
}

function setPath(source: Record<string, unknown>, path: readonly string[], value: unknown): void {
  let current = source;
  for (const key of path.slice(0, -1)) {
    const child = current[key];
    if (typeof child !== 'object' || child === null || Array.isArray(child)) current[key] = {};
    current = current[key] as Record<string, unknown>;
  }
  current[path[path.length - 1]!] = value;
}

function titleCase(value: string): string {
  return value
    .split(/[\s-]+/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function applyWireframe(root: THREE.Object3D, enabled: boolean): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
      if ('wireframe' in material) (material as THREE.Material & { wireframe: boolean }).wireframe = enabled;
    }
  });
}

function required<T extends HTMLElement>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Required model gallery element was not found: ${selector}`);
  return element;
}
