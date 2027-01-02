export type Point = [number, number];

/**
 * Maps a point in the unit square (0,0 top left to 1,1 bottom right) into a
 * photo, given where the square's four corners appear in it: top left, top
 * right, bottom right, bottom left. This is a projective transform, so a bed
 * photographed at an angle comes out flat.
 */
export function squareToPhoto([p0, p1, p2, p3]: Point[]): (u: number, v: number) => Point {
  const dx1 = p1[0] - p2[0];
  const dx2 = p3[0] - p2[0];
  const dx3 = p0[0] - p1[0] + p2[0] - p3[0];
  const dy1 = p1[1] - p2[1];
  const dy2 = p3[1] - p2[1];
  const dy3 = p0[1] - p1[1] + p2[1] - p3[1];
  const det = dx1 * dy2 - dx2 * dy1;
  const g = (dx3 * dy2 - dx2 * dy3) / det;
  const h = (dx1 * dy3 - dx3 * dy1) / det;
  const a = p1[0] - p0[0] + g * p1[0];
  const b = p3[0] - p0[0] + h * p3[0];
  const d = p1[1] - p0[1] + g * p1[1];
  const e = p3[1] - p0[1] + h * p3[1];
  return (u, v) => {
    const w = g * u + h * v + 1;
    return [(a * u + b * v + p0[0]) / w, (d * u + e * v + p0[1]) / w];
  };
}

/** True when the corners go clockwise around a shape with no dents, crossings or flat corners. */
export function cornersValid(c: Point[]): boolean {
  return c.every((p, i) => {
    const q = c[(i + 1) % 4];
    const r = c[(i + 2) % 4];
    return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]) > 0.001;
  });
}
