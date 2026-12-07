/** Sample the rotated footprint and derive a level house datum and buried foundation. */
export function sampleFoundation(
  elevationAt: (x: number, z: number) => number,
  x: number,
  z: number,
  yaw: number,
  width: number,
  depth: number,
): { datum: number; depth: number; slope: number } {
  const nx = Math.max(1, Math.ceil(width / 0.5));
  const nz = Math.max(1, Math.ceil(depth / 0.5));
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  let minimum = Infinity;
  let maximum = -Infinity;
  let slope = 0;
  let previous: number[] = [];
  for (let iz = 0; iz <= nz; iz++) {
    const row: number[] = [];
    for (let ix = 0; ix <= nx; ix++) {
      const lx = (ix / nx - 0.5) * width;
      const lz = (iz / nz - 0.5) * depth;
      const y = elevationAt(x + lx * cos + lz * sin, z - lx * sin + lz * cos);
      minimum = Math.min(minimum, y);
      maximum = Math.max(maximum, y);
      const dx = ix ? Math.abs(y - row[ix - 1]!) / (width / nx) : 0;
      const dz = iz ? Math.abs(y - previous[ix]!) / (depth / nz) : 0;
      slope = Math.max(slope, Math.hypot(dx, dz));
      row.push(y);
    }
    previous = row;
  }
  // Keep the floor above the uphill ground and bury the foundation below the downhill ground.
  const datum = maximum - 0.1;
  return { datum, depth: Math.max(0.17, datum - minimum + 0.25), slope };
}
