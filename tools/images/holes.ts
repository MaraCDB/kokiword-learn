import type { Box } from '../../src/scene/box';

/**
 * Marks the pixels matching `isBackground` that are connected to the image border.
 */
export function floodFromEdges(
  width: number,
  height: number,
  isBackground: (pixel: number) => boolean,
): Uint8Array {
  const reached = new Uint8Array(width * height);
  const stack: number[] = [];
  for (let x = 0; x < width; x++) stack.push(x, (height - 1) * width + x);
  for (let y = 0; y < height; y++) stack.push(y * width, y * width + width - 1);
  while (stack.length) {
    const pixel = stack.pop()!;
    if (reached[pixel] || !isBackground(pixel)) continue;
    reached[pixel] = 1;
    const x = pixel % width;
    if (x > 0) stack.push(pixel - 1);
    if (x < width - 1) stack.push(pixel + 1);
    if (pixel >= width) stack.push(pixel - width);
    if (pixel < width * (height - 1)) stack.push(pixel + width);
  }
  return reached;
}

/**
 * Bounding boxes of the fully transparent regions that do not touch the image border, ordered from the top.
 */
export function enclosedHoles(rgba: Uint8Array, width: number, height: number): Box[] {
  const isTransparent = (pixel: number) => rgba[pixel * 4 + 3] === 0;
  const outside = floodFromEdges(width, height, isTransparent);
  const visited = new Uint8Array(width * height);
  const holes: Box[] = [];
  for (let start = 0; start < visited.length; start++) {
    if (visited[start] || outside[start] || !isTransparent(start)) continue;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    const stack = [start];
    while (stack.length) {
      const pixel = stack.pop()!;
      if (visited[pixel] || outside[pixel] || !isTransparent(pixel)) continue;
      visited[pixel] = 1;
      const x = pixel % width;
      const y = (pixel - x) / width;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      if (x > 0) stack.push(pixel - 1);
      if (x < width - 1) stack.push(pixel + 1);
      if (y > 0) stack.push(pixel - width);
      if (y < height - 1) stack.push(pixel + width);
    }
    holes.push({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 });
  }
  return holes.sort((a, b) => a.top - b.top);
}
