export interface FeatheredBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
  feather: number;
}

/**
 * Builds a 0..1 mask that is 1 deep inside the box and fades linearly to 0 over `feather` pixels towards each edge. Boxes may extend beyond the image so that its borders are never feathered.
 */
export function featheredBoxMask(width: number, height: number, box: FeatheredBox): Float32Array {
  const mask = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const verticalDepth = Math.min(y + 0.5 - box.top, box.bottom - (y + 0.5));
    for (let x = 0; x < width; x++) {
      const depth = Math.min(verticalDepth, x + 0.5 - box.left, box.right - (x + 0.5));
      mask[y * width + x] = Math.min(Math.max(depth / box.feather, 0), 1);
    }
  }
  return mask;
}

/**
 * Combines masks by keeping the highest value at each pixel.
 */
export function unionMasks(masks: Float32Array[]): Float32Array {
  const union = new Float32Array(masks[0].length);
  for (const mask of masks) {
    for (let index = 0; index < union.length; index++) {
      if (mask[index] > union[index]) union[index] = mask[index];
    }
  }
  return union;
}

/**
 * Blends two same-size non-premultiplied RGBA buffers: `overlay` where the mask is 1, `base` where it is 0, a premultiplied mix in between.
 */
export function blendRgbaByMask(base: Uint8Array, overlay: Uint8Array, mask: Float32Array): Uint8Array {
  const result = new Uint8Array(base.length);
  for (let pixel = 0; pixel < mask.length; pixel++) {
    const offset = pixel * 4;
    const overlayWeight = mask[pixel] * overlay[offset + 3];
    const baseWeight = (1 - mask[pixel]) * base[offset + 3];
    const alpha = overlayWeight + baseWeight;
    if (alpha > 0) {
      for (let channel = 0; channel < 3; channel++) {
        result[offset + channel] = Math.round((overlay[offset + channel] * overlayWeight + base[offset + channel] * baseWeight) / alpha);
      }
    }
    result[offset + 3] = Math.round(alpha);
  }
  return result;
}
