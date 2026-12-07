# Vector chair experiment

Open **Model Library → Vector chair** and expand **Feature vector** to edit normalized sliders. The existing wooden chair remains registered independently. The four-angle Builder Lab also exposes the profile as editable JSON and starts with the throne example.

The coordinate layout is versioned by `CHAIR_VECTOR_VERSION`; `CHAIR_VECTOR_KEYS` specifies the stable order. Named schema fields are the editor projection of the same vector, not a second generation system.

```ts
const a = chairProfileToVector(chairProfileExamples.rustic);
const b = chairProfileToVector(chairProfileExamples.throne);
const t = 0.5;
const blended = Float32Array.from(a, (value, i) => value * (1 - t) + b[i]! * t);
const chair = buildVectorChair(42, blended, context);
```

Import these helpers and examples from `vector-chair.schema.ts` and `vector-chair.builder.ts`. The registry input is `{ seed, profile }`, where `profile` is the named projection. The numeric API accepts any ArrayLike<number> with exactly the expected length and validates every coordinate against [0, 1]. Four example profiles (rustic, throne, futuristic, office) are exported as ordinary vectors; there are no epoch-specific builders.

## Coordinate semantics

- Shape: dimensions, taper, rounding, dish, back height, width, lean, wrap and crown.
- Construction: six base variants (four legs, sled, cantilever, pedestal, caster star, plinth), four back variants (panel, horizontal slats, vertical spindles, shell), turning, bracing and arms.
- Finish: upholstery, tuft buttons, piping, trim, ornament, fasteners, emissive accents and three HSL palettes.
- PBR: frame and upholstery use seeded albedo, bump and roughness maps; clearcoat, metalness, sheen and emissive material parameters remain independent.

Topology selectors are normalized categorical coordinates: base uses six equal intervals and back uses four. A value of one selects the final variant. These selectors and presence thresholds are intentionally discontinuous; not every coordinate applies to every topology. Hues are cyclic and should use shortest-arc interpolation for style blending. The linear example above is merely a baseline; the chair-specific high-level transformer is described below; a global world-context transformer is not implemented yet.

This is a visual experiment, not an engineering/physics validator. The seat anchor is a conservative approximation of the sculpted surface. Material maps are procedural, not scanned assets, and decorative details are geometric approximations. The seed controls surface variation and small handmade leg offsets; it does not override explicit feature settings.

## Semantic high profile

Enable **Use high profile** in Model Library. The fifteen semantic coordinates (including Sci-fi, Royalty, Poverty, Antiquity, Comfort, Office and Organic design) drive a pure transformation into the 73-coordinate geometry profile. The generated profile remains visible but locked. Turn the toggle off to edit that last effective profile directly; the semantic values are retained and ignored by geometry. With the toggle off, the numeric API remains fully manual.

Each semantic axis contributes to a sparse subset of low-level features. Conflicting continuous targets are blended by contribution weights, cyclic hues follow the shortest arc, and discrete support/back constructions compete by suitability. No geometry code reads high-level styles. This means a royal sci-fi hybrid is not a separate hardcoded chair builder.

Version 2 appends twelve coordinates to the original 61 without changing their indices. Version 1 numeric and named profiles receive defaults for appended coordinates. New geometry supports plank seats, elliptical seat outlines, deep aprons, tripod legs, rocker rails, crossed supports, slab sides, winged shield backs, split lumbar/shoulder shells, solid arm panels, raised crests, scrolling relief, mechanical panels and footrests. The alternate-support coordinate extends the original six base choices without renumbering them.

The controls do not guarantee literally every possible chair design: this is a procedural family, with finite construction primitives and conditional parameters. In Builder Lab the JSON editor still accepts both profiles, but the build always ignores the low-level input in high mode after schema validation.
