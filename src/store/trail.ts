/** One place in the app. Two routes with the same key are the same place. */
export interface Route { key: string; /** Sign-up or plan flow it belongs to */ flow: string | null; /** A drawer or menu over the place below it */ overlay: boolean }
export interface Entry<R extends Route> { route: R; scroll: number; epoch: string }

/** What moves the browser. `go` answers later through `arrived`. */
export interface Port<R extends Route> {
  push(at: number, entry: Entry<R>): void;
  replace(at: number, entry: Entry<R>): void;
  go(delta: number): void;
}

export interface Saved<R extends Route> { entries: (Entry<R> | null)[]; dead: string[]; epoch: string }

/**
 * The places a person went through, in step with the browser's history.
 * The app changes its state freely and calls `sync`; this decides whether that was a step forward,
 * a correction of the current place, or a way out of a flow that must not stay behind the back button.
 */
export class Trail<R extends Route> {
  entries: (Entry<R> | null)[] = [];
  at = 0;
  epoch: string;
  readonly dead = new Set<string>();
  private expected: number | null = null;

  constructor(private readonly port: Port<R>, epoch: string) { this.epoch = epoch; }

  get moving(): boolean { return this.expected !== null; }
  get current(): Entry<R> | null { return this.entries[this.at] ?? null; }
  get previous(): Entry<R> | null { return this.at > 0 ? this.entries[this.at - 1] ?? null : null; }

  start(route: R, at = 0, saved?: Saved<R>): void {
    if (saved) { this.entries = [...saved.entries]; this.epoch = saved.epoch; for (const d of saved.dead) this.dead.add(d); }
    this.at = at;
    this.put(route);
  }

  save(): Saved<R> { return { entries: Array.from(this.entries, (e) => e ?? null), dead: [...this.dead], epoch: this.epoch }; }

  /** Rewrites the current place without adding a step. */
  put(route: R): void {
    const entry: Entry<R> = { route, scroll: this.current?.scroll ?? 0, epoch: this.epoch };
    this.entries[this.at] = entry;
    this.port.replace(this.at, entry);
  }

  /** Returns true when the app is now somewhere new, so it should start from the top. */
  sync(next: R, replace = false): boolean {
    if (this.moving) return false;
    const here = this.current;
    if (!here) { this.put(next); return true; }
    if (here.epoch !== this.epoch) {
      // Signed out: nothing seen before stays behind the back button
      if (this.at > 0) return this.travel(0);
      this.entries = [];
      this.put(next);
      return true;
    }
    const now = here.route;
    if (now.key === next.key) { this.put(next); return false; }
    if (now.flow && next.flow !== now.flow) {
      this.dead.add(now.flow);
      const origin = this.findBack((e) => e.route.flow !== now.flow);
      if (origin >= 0) return this.travel(origin);
      const base = this.entries.findIndex((e) => e?.route.flow === now.flow);
      if (base >= 0 && base < this.at) return this.travel(base);
      this.put(next);
      return true;
    }
    if (now.overlay && this.previous?.route.key === next.key) return this.travel(this.at - 1);
    if (now.overlay || replace) { this.put(next); return true; }
    this.at += 1;
    const entry: Entry<R> = { route: next, scroll: 0, epoch: this.epoch };
    this.entries = [...this.entries.slice(0, this.at), entry];
    this.port.push(this.at, entry);
    return true;
  }

  /**
   * The browser stopped at an entry. "settled" means the trail asked for it and the app must sync again;
   * an entry means the person asked for it and the app must show it.
   */
  arrived(at: number, fallback: Entry<R> | null): Entry<R> | "settled" | "bounced" {
    if (this.expected !== null) { this.at = at; this.expected = null; return "settled"; }
    const entry = this.entries[at] ?? fallback;
    if (!entry || this.isDead(entry)) { this.expected = this.at; this.port.go(this.at - at); return "bounced"; }
    this.at = at;
    this.entries[at] = entry;
    return entry;
  }

  /** The browser never answered: carry on from where it is. */
  giveUp(): void { this.expected = null; }

  private isDead(e: Entry<R>): boolean { return this.dead.has(e.epoch) || (e.route.flow !== null && this.dead.has(e.route.flow)); }
  private findBack(ok: (e: Entry<R>) => boolean): number {
    for (let i = this.at - 1; i >= 0; i--) { const e = this.entries[i]; if (e && ok(e)) return i; }
    return -1;
  }
  private travel(to: number): boolean { this.expected = to; this.port.go(to - this.at); return false; }
}
