/**
 * Minimal 2D-affine DOMMatrix polyfill for pdfjs-dist (via pdf-parse), which
 * references the browser DOMMatrix API even for plain text extraction. It
 * has its own `if (!globalThis.DOMMatrix)` fallback to the `canvas` package
 * — but that package isn't installed (a native dependency, bad fit for
 * serverless), so without this the reference throws
 * "ReferenceError: DOMMatrix is not defined" the moment the module loads,
 * in some Node/serverless runtimes (never reproduced locally, only in
 * production — installing this ourselves sidesteps needing to know why).
 *
 * Only the 2D subset (a/b/c/d/e/f) and the handful of methods pdfjs
 * actually calls are implemented — this is not a spec-complete DOMMatrix.
 */
export class DOMMatrixPolyfill {
  a = 1;
  b = 0;
  c = 0;
  d = 1;
  e = 0;
  f = 0;

  constructor(init?: number[] | string) {
    if (Array.isArray(init) && init.length === 6) {
      [this.a, this.b, this.c, this.d, this.e, this.f] = init;
    }
    // A string (CSS transform) initializer isn't needed for text/table
    // extraction; falls through to the identity matrix set above.
  }

  multiply(other: DOMMatrixPolyfill): DOMMatrixPolyfill {
    return new DOMMatrixPolyfill([
      this.a * other.a + this.c * other.b,
      this.b * other.a + this.d * other.b,
      this.a * other.c + this.c * other.d,
      this.b * other.c + this.d * other.d,
      this.a * other.e + this.c * other.f + this.e,
      this.b * other.e + this.d * other.f + this.f,
    ]);
  }

  multiplySelf(other: DOMMatrixPolyfill): this {
    const r = this.multiply(other);
    Object.assign(this, r);
    return this;
  }

  translate(tx: number, ty = 0): DOMMatrixPolyfill {
    return this.multiply(new DOMMatrixPolyfill([1, 0, 0, 1, tx, ty]));
  }

  scale(sx: number, sy: number = sx): DOMMatrixPolyfill {
    return this.multiply(new DOMMatrixPolyfill([sx, 0, 0, sy, 0, 0]));
  }

  inverse(): DOMMatrixPolyfill {
    const det = this.a * this.d - this.b * this.c;
    if (!det) return new DOMMatrixPolyfill([1, 0, 0, 1, 0, 0]);
    const a = this.d / det;
    const b = -this.b / det;
    const c = -this.c / det;
    const d = this.a / det;
    const e = -(a * this.e + c * this.f);
    const f = -(b * this.e + d * this.f);
    return new DOMMatrixPolyfill([a, b, c, d, e, f]);
  }

  invertSelf(): this {
    const r = this.inverse();
    Object.assign(this, r);
    return this;
  }

  transformPoint(point: { x: number; y: number }): { x: number; y: number; z: number; w: number } {
    return {
      x: this.a * point.x + this.c * point.y + this.e,
      y: this.b * point.x + this.d * point.y + this.f,
      z: 0,
      w: 1,
    };
  }
}

export function installDOMMatrixPolyfill(): void {
  const target = globalThis as unknown as { DOMMatrix?: unknown };
  if (typeof target.DOMMatrix === "undefined") {
    target.DOMMatrix = DOMMatrixPolyfill;
  }
}
