# Underground networks

The cave builder separates the topology, volumetric rasterization, shell extraction and world integration.
The seeded depth-first spanning tree guarantees that chambers are connected; extra edges introduce cycles.
Curved, noisy capsules and flattened spheroidal rooms are unioned in a sparse voxel set. Exposed voxel
faces are welded and smoothed, so no tube wall remains at a junction. This is actual 3D geometry, not
a decal or an underground scene loaded on teleport.

The terrain is still a height field. Only the index triangles at each shaft are removed: original vertex
coordinates and the terrain elevation interpolation are preserved. The cave shaft boundary lies exactly
on the terrain grid and is stretched up to the existing surface elevations. Entrances are selected after
trails and buildings and before trees and grass, with exclusions for rivers, paths and occupied sites.
The underground network is placed below the minimum terrain height over its footprint.

In Woodland Retreat the Cave Systems slider sets a maximum of 0–3 networks. Explore Caves moves
the flight camera into the first entrance chamber; WASD and Space/Q explore the connected volume.
The flight controller samples the same occupancy representation to prevent moving through underground
rock, with small substeps and a reduced underground flight speed.

A connected district of up to four chambers far from the entrance is optionally generated on one level.
Rectangular rooms and flat-roofed corridors are part of the same air volume; their angular dressed stone
is distinct from smooth natural rock. The separate registered dungeon builder furnishes shrines, halls,
and crypts, including a treasure placement anchor. Natural chambers also contain off-center mineral
formations. Additional builders may use the chamber floor and entrance anchors. The network publishes
its graph and the landscape publishes serializable cave volumes for navigation.

Limitations: shafts are vertical and intended for the current free-flight editor; walking physics,
mining, dynamic terrain edits, flowing underground water and independently stacked maze layers
are not implemented. The terrain-bound network must be regenerated rather than copied independently.
The collision proxy is conservative voxel occupancy rather than an exact mesh collider; decorative props
are not separate flight colliders.
