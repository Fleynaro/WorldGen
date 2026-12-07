# City layout and geometry rework

## Problem

The original generator superimposes independent radial roads, circular roads, downtown grids, and arbitrary elevated ramps. Junction metadata does not describe actual intersections. River runs are detected independently, bridge rails are straight chords, and frontage allocation checks only distances between lot centers. These are structural defects, not material or model defects.

## Implementation sequence

1. Generate one connected, seeded, warped street graph. Its edges share exact junction endpoints, have realistic lane widths, and reserve physical block space. Remove arbitrary overlapping ramps and disconnected ring geometry. Keep curved routes, arterial hierarchy, and genuine elevated river crossings. Nodes close to waterways are excluded; north/south connectors may span omitted river nodes, while east/west streets terminate at actual retained junctions. Retain the largest connected network.
2. Use a common geometric contract for road corridors, junctions, oriented building envelopes, and river setbacks. Check the whole oriented footprint against all road segments and previously reserved footprints, not just centers. Assign frontage orientation toward the street and preserve downtown height falloff.
3. Render roads as continuous cross-sections with shared junction elevations, explicit paved junction patches and sidewalk transitions. Split the same cross-sections between ground roads and bridges. Merge overlapping river runs and avoid duplicate bridge decks. Construct bridge rails along the actual curved deck, with solid fascia, matching widths and supports.
4. Validate actual building geometry against reserved envelopes; use terrain-aware foundations and expose individual occupied lot anchors. Place street furniture only on clear pedestrian sites; never insert decorative medians in live traffic lanes.
5. Add deterministic tests across seeds and complexities, graph connectivity and crossings, rotated lot separation, bridge seam continuity, and street clearances. Run unit and browser tests and review screenshots where execution is available.

## Scope

The first goal is a structurally coherent, varied city, not maximal road count. Arbitrary highway ramps and decorative roundabouts are removed until a grade-separated interchange planner can prove connectivity, vertical clearance and adequate approach length. Genuine river bridges remain. No new dependencies or changes to the builder registry contract are required.
