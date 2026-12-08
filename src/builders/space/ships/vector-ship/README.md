# Vector starship

Open **Model Library → Vector starship**. Semantic mode starts enabled. The eighteen high-level axes drive seventy normalized geometry and material coordinates. Disable **Use high profile** to edit the last resolved vector directly. The same model is available in Builder Lab.

The high-level profile is not a collection of separate ship builders. A weighted transformer combines sparse per-axis effects and selects the hull silhouette by suitability. Geometry receives only the resolved profile and seed. For example, set all semantic axes to zero before trying these combinations:

| Intent                  | Semantic axes                                        |
| ----------------------- | ---------------------------------------------------- |
| Armed capital ship      | capital=1, military=0.8, armament=1, enginePower=0.8 |
| Heavy unarmed freighter | cargo=1, industrial=0.6, enginePower=1               |
| Interceptor             | fighter=1, enginePower=0.9, armament=0.5             |
| Carrier                 | carrier=1, capital=0.6, military=0.4                 |
| Luxury liner            | passenger=1, luxury=1                                |
| Exploration ship        | exploration=1, advanced=0.65                         |
| Alien ship              | alien=1, advanced=0.8                                |
| Early rocket            | retro=1                                              |
| Weathered scavenger     | cargo=0.7, improvised=1, age=1                       |

The hull loft supports six silhouette families and optional twin hulls, wings, fins, nacelles, rings, armor decks and keels. Independently generated modules include engine clusters, side thrusters, bridges, fictional weapon props, cargo containers, an external hangar frame, habitat decks, solar arrays, radiators and sensors. Surface plates, windows and mechanical fittings use instancing. Procedural PBR paint and roughness maps are deterministic and use studio environment reflections in the previews.

Use `SHIP_VECTOR_KEYS` and `SHIP_HIGH_KEYS` for stable coordinate order. `shipProfileToVector`, `shipProfileFromVector`, `shipHighProfileToVector`, and `shipHighProfileFromVector` convert between named profiles and Float32Array. `deriveShipProfile` maps the semantic profile to the geometry profile; `buildVectorShip(seed, vector, context)` bypasses semantic mode. Registered callers must set `useHighProfile: false` when supplying a manual profile.

Bow points along -Z and exhaust points along +Z. Anchors mark bridge, nominal bow/stern/center, engine exhausts and optional hangar entrance. Hull length ranges from 8 to 500 scene units; modules can extend beyond the hull. All shapes and weapon props are visual, with no physics, actual weapons or flight system. Modules can intersect in extreme mixed profiles; no engineering constraint solver or automatic interior generation is implemented. The semantic controls select a family of possible spacecraft, not every conceivable design.
