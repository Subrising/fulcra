import { deflateRawSync, inflateRawSync } from "node:zlib";

// Keep the active page and its predecessor ready for tail reads. One extra page
// serves older cursors and late tool completions. Only use this for JSON facts,
// never live items. Callers must replace a changed entry with set().
export const JOURNAL_PAGE_SIZE = 256;
export class JournalPages<T> {
  private readonly packed: Uint8Array[] = [];
  private readonly recent: T[][] = [[]];
  private older?: { page: number; rows: T[]; dirty: boolean };
  length = 0;

  // A turn can cross several pages. Its display anchors never change on merge.
  private readonly bounds: { min: number; max: number }[] = [];
  constructor(private readonly anchor?: (row: T) => number) {}

  *inRange(start: number, end: number): IterableIterator<T> {
    for (const [page, bounds] of this.bounds.entries()) {
      if (bounds.max < start || bounds.min > end) continue;
      yield* this.pageAt(page);
    }
  }

  private pack(page: number, rows: T[]): void {
    const bytes = deflateRawSync(JSON.stringify(rows), { level: 4 });
    // A Buffer copy can pin an entire Node pool slab per page.
    this.packed[page] = new Uint8Array(bytes);
  }

  private pageAt(page: number): T[] {
    if (page >= this.packed.length) return this.recent[page - this.packed.length]!;
    if (this.older?.page !== page) {
      if (this.older?.dirty) this.pack(this.older.page, this.older.rows);
      this.older = {
        page,
        rows: JSON.parse(inflateRawSync(this.packed[page]!).toString("utf8")),
        dirty: false,
      };
    }
    return this.older.rows;
  }

  push(row: T): void {
    if (this.length && this.length % JOURNAL_PAGE_SIZE === 0) {
      if (this.recent.length === 2) this.pack(this.packed.length, this.recent.shift()!);
      this.recent.push([]);
    }
    if (this.anchor) {
      const seq = this.anchor(row);
      if (this.length % JOURNAL_PAGE_SIZE === 0) this.bounds.push({ min: seq, max: seq });
      else {
        const bounds = this.bounds.at(-1)!;
        bounds.min = Math.min(bounds.min, seq);
        bounds.max = Math.max(bounds.max, seq);
      }
    }
    this.recent.at(-1)!.push(row);
    this.length++;
  }

  set(index: number, row: T): void {
    const page = Math.floor(index / JOURNAL_PAGE_SIZE);
    this.pageAt(page)[index % JOURNAL_PAGE_SIZE] = row;
    if (this.older?.page === page) this.older.dirty = true;
  }

  at(index: number): T | undefined {
    if (index < 0) index += this.length;
    if (index < 0 || index >= this.length) return undefined;
    return this.pageAt(Math.floor(index / JOURNAL_PAGE_SIZE))[index % JOURNAL_PAGE_SIZE];
  }

  slice(start = 0, end = this.length): T[] {
    const result: T[] = [];
    for (let i = start; i < end; i++) result.push(this.at(i)!);
    return result;
  }

  *values(): IterableIterator<T> {
    for (let i = 0; i < this.length; i++) yield this.at(i)!;
  }
}
