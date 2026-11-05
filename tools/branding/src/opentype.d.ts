/** Khai báo tối thiểu cho opentype.js (thư viện không kèm kiểu) — chỉ phần build.ts dùng. */
declare module 'opentype.js' {
  namespace opentype {
    interface PathCommand {
      type: string
      x?: number
      y?: number
      x1?: number
      y1?: number
      x2?: number
      y2?: number
    }
    class Path {
      commands: PathCommand[]
      extend(other: Path): void
      getBoundingBox(): { x1: number; y1: number; x2: number; y2: number }
      toPathData(decimalPlaces?: number): string
    }
    interface Glyph {
      advanceWidth?: number
      getPath(x: number, y: number, fontSize: number): Path
    }
    interface Font {
      unitsPerEm: number
      charToGlyph(ch: string): Glyph
    }
    function parse(buffer: ArrayBuffer): Font
  }
  export default opentype
}
