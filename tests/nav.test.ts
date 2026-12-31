import { describe, expect, it } from "vitest";
import { Trail, type Entry, type Route } from "../src/store/trail";

type R = Route;
const at = (key: string, flow: string | null = null, overlay = false): R => ({ key, flow, overlay });

/** A browser history that answers later, as real ones do. */
function setup(first: R) {
  const history: Entry<R>[] = [];
  let pos = 0;
  const pending: number[] = [];
  const trail = new Trail<R>({
    push: (i, e) => { history.length = i; history[i] = e; pos = i; },
    replace: (i, e) => { history[i] = e; },
    go: (d) => { pending.push(d); },
  }, "one");
  let app = first;
  trail.start(first);
  const settle = () => {
    while (pending.length) {
      pos = Math.max(0, Math.min(history.length - 1, pos + pending.shift()!));
      const got = trail.arrived(pos, history[pos] ?? null);
      if (got === "settled") trail.sync(app);
      else if (got !== "bounced") { app = got.route; trail.put(app); }
    }
  };
  return {
    trail, history,
    go: (r: R, replace = false) => { app = r; trail.sync(r, replace); settle(); },
    back: () => { pending.push(-1); settle(); }, forward: () => { pending.push(1); settle(); },
    where: () => app.key, keys: () => history.map((e) => e.route.key), pos: () => pos,
  };
}

describe("back returns to the previous place", () => {
  it("walks back through views and forward again", () => {
    const t = setup(at("home"));
    t.go(at("guides")); t.go(at("guides/mri")); t.go(at("chat"));
    t.back(); expect(t.where()).toBe("guides/mri");
    t.back(); expect(t.where()).toBe("guides");
    t.forward(); expect(t.where()).toBe("guides/mri");
    t.go(at("visit")); expect(t.keys()).toEqual(["home", "guides", "guides/mri", "visit"]);
  });
  it("does not add a step when the place is the same", () => {
    const t = setup(at("home"));
    t.go(at("lab")); t.go(at("lab"));
    expect(t.keys()).toEqual(["home", "lab"]);
  });
  it("closes a drawer first, and choosing inside it leaves no trace of it", () => {
    const t = setup(at("home"));
    t.go(at("chat/a")); t.go(at("chat/a/list", null, true));
    t.back(); expect(t.where()).toBe("chat/a");
    t.go(at("chat/a/list", null, true)); t.go(at("chat/b"));
    expect(t.keys()).toEqual(["home", "chat/a", "chat/b"]);
    t.go(at("chat/b/list", null, true)); t.go(at("chat/b"));
    expect(t.pos()).toBe(2);
    t.back(); expect(t.where()).toBe("chat/a");
  });
});

describe("a plan or sign-up flow", () => {
  it("steps back inside it and returns to where it was opened", () => {
    const t = setup(at("home"));
    t.go(at("guides")); t.go(at("f/plan", "f")); t.go(at("f/pay", "f"));
    t.back(); expect(t.where()).toBe("f/plan");
    t.go(at("f/pay", "f")); t.go(at("f/ready", "f"));
    t.go(at("guides"));
    expect(t.pos()).toBe(1); expect(t.where()).toBe("guides");
    t.forward(); expect(t.where()).toBe("guides"); expect(t.pos()).toBe(1);
    t.back(); expect(t.where()).toBe("home");
  });
  it("continues to what the person was after", () => {
    const t = setup(at("home"));
    t.go(at("f/plan", "f")); t.go(at("f/ready", "f")); t.go(at("lab"));
    t.back(); expect(t.where()).toBe("home");
  });
  it("leaves no way back into the first sign-up", () => {
    const t = setup(at("w/welcome", "w"));
    t.go(at("w/account", "w")); t.go(at("w/space", "w")); t.go(at("home"));
    expect(t.pos()).toBe(0); expect(t.where()).toBe("home");
    t.forward(); expect(t.where()).toBe("home");
  });
});

it("hides everything seen before signing out", () => {
  const t = setup(at("home"));
  t.go(at("visit")); t.go(at("account"));
  t.trail.dead.add(t.trail.epoch); t.trail.epoch = "two";
  t.go(at("w/welcome", "w"));
  expect(t.pos()).toBe(0); expect(t.where()).toBe("w/welcome");
  t.forward(); expect(t.where()).toBe("w/welcome");
});
