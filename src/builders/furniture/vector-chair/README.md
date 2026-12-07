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

Topology selectors are normalized categorical coordinates: base uses six equal intervals and back uses four. A value of one selects the final variant. These selectors and presence thresholds are intentionally discontinuous; not every coordinate applies to every topology. Hues are cyclic and should use shortest-arc interpolation for style blending. The linear example above is merely a baseline; no world-context transformer is implemented yet.

This is a visual experiment, not an engineering/physics validator. The seat anchor is a conservative approximation of the sculpted surface. Material maps are procedural, not scanned assets, and decorative details are geometric approximations. The seed controls surface variation and small handmade leg offsets; it does not override explicit feature settings.
