import type { EventHandler } from '../types/index.js';

export class Emitter {
  private handlers = new Map<string, Set<EventHandler>>();

  on(event: string, fn: EventHandler): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(fn);
    return () => this.off(event, fn);
  }

  off(event: string, fn?: EventHandler): void {
    if (!fn) {
      this.handlers.delete(event);
      return;
    }
    const set = this.handlers.get(event);
    if (!set) return;
    set.delete(fn);
    if (set.size === 0) this.handlers.delete(event);
  }

  has(event: string): boolean {
    return this.handlers.has(event);
  }

  emit(event: string, ...args: unknown[]): void {
    const set = this.handlers.get(event);
    if (!set) return;
    // Snapshot so handlers that unsubscribe during emit don't skip siblings.
    for (const h of [...set]) {
      try {
        h(...args);
      } catch {
        // swallow handler errors; one bad listener shouldn't break the others
      }
    }
  }

  clear(): void {
    this.handlers.clear();
  }
}
