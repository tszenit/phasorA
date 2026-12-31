// Photographs the built app at each device size. Needs Playwright on the path.
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const { DEVICES, SPACES } = new Function(`${fs.readFileSync(path.join(__dirname, "devices.js"), "utf8")}; return { DEVICES, SPACES };`)();
const out = path.join(__dirname, "out");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const server = http.createServer((q, r) => {
  const f = path.join(out, path.normalize(decodeURIComponent(q.url.split("?")[0])));
  if (!f.startsWith(out) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
});
server.listen(0, "127.0.0.1", async () => {
  const at = `http://127.0.0.1:${server.address().port}/app.html#demo?lang=es&`;
  const b = await chromium.launch(); let failed = 0;
  const jobs = DEVICES.flatMap((d) => SPACES.map((s) => [d, s]));
  await Promise.all([0, 1, 2].map(async () => {
    for (let j; (j = jobs.shift());) {
      const [d, s] = j; const p = await b.newPage({ viewport: { width: d.w, height: d.h - d.top - d.bottom }, deviceScaleFactor: 2, hasTouch: d.kind === "phone" || d.kind === "tablet" });
      p.on("pageerror", (e) => { failed++; console.log(d.id, s.id, String(e)); });
      await p.goto(`${at}platform=${d.platform}&${s.q}`); await p.waitForTimeout(6500);
      if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) { failed++; console.log(d.id, s.id, "wider than the screen"); }
      await p.screenshot({ path: path.join(out, "shots", `${d.id}-${s.id}.png`) }); await p.close();
    }
  }));
  await b.close(); server.close(); console.log(failed ? `${failed} problems` : "30 photos"); process.exitCode = failed ? 1 : 0;
});
