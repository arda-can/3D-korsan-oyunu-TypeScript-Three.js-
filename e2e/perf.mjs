// `npm run perf`: tekrarlanabilir performans ölçümü (üretim derlemesi, sabit sahne).
// Sabit: 1600x900, piksel oranı 1, 22 sabit gemi, sabit kamera/rüzgâr. Her varyant 3 tekrar.
// Çıktı: kare süresi ort./p95/p99 (rAF, oyuncunun gördüğü) + saf çizim maliyeti (gl.finish ile, vsync'ten bağımsız).
// `--check`: baseline p95 > 16,7 ms ise çıkış kodu 1.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { BASE, ROOT, ev, launchBrowser, newPage, openFresh, sleep, startNewGame, startServer } from './harness.mjs';

const CHECK = process.argv.includes('--check');
// Profiller: ref = 1600x900 @1 (referans), hidpi = 1920x1080 @2 (≈4K piksel; retina dizüstü/4K ekran)
const PROFILE = (process.argv.find((a) => a.startsWith('--profile=')) ?? '--profile=ref').split('=')[1];
const PROFILES = {
  ref: { width: 1600, height: 900, deviceScaleFactor: 1, variants: null },
  hidpi: { width: 1920, height: 1080, deviceScaleFactor: 2, variants: ['baseline', 'no-shadow', 'res-100', 'res-75', 'res-50'] },
};
const prof = PROFILES[PROFILE];
if (!prof) throw new Error(`Bilinmeyen profil: ${PROFILE}`);
const REPEATS = Number(process.env.PERF_REPEATS ?? 3);
const FRAMES = 300;
const BUDGET_MS = 1000 / 60;

const VARIANTS = [
  { id: 'baseline', label: 'mevcut hâl', apply: () => {} },
  { id: 'no-shadow', label: 'gölge kapalı', apply: (g) => (g.sun.sun.castShadow = false) },
  { id: 'no-ships', label: 'gemiler gizli', apply: (g) => g.enemies.forEach((e) => (e.view.root.visible = false)) },
  {
    id: 'no-sails',
    label: 'yelken/flok gizli',
    apply: (g) => g.enemies.forEach((e) => [...e.view.sails, ...e.view.jibs].forEach((m) => (m.visible = false))),
  },
  { id: 'no-islands', label: 'adalar gizli', apply: (g) => g.scene.children.forEach((c) => g.islands.some((i) => i.id === c.name) && (c.visible = false)) },
  { id: 'no-ocean', label: 'okyanus gizli', apply: (g) => (g.ocean.mesh.visible = false) },
  { id: 'res-100', label: 'çözünürlük %100 (yerel)', apply: (g) => { g.settings.quality.resolution = 100; g.applyQuality(); } },
  { id: 'res-75', label: 'çözünürlük %75', apply: (g) => { g.settings.quality.resolution = 75; g.applyQuality(); } },
  { id: 'res-50', label: 'çözünürlük %50', apply: (g) => { g.settings.quality.resolution = 50; g.applyQuality(); } },
  { id: 'no-aa', label: 'kenar yumuşatma kapalı (yalnızca bilgi)', skipIfUnsupported: true, apply: () => {} },
].filter((v) => v.id !== 'no-aa');

/** Sabit sahneyi kurar: aynı oyuncu konumu, 22 gemi ızgarası, sabit rüzgâr. */
async function setupScene(page) {
  await ev(page, () => {
    const g = window.game;
    g.wind.dir = 0; g.wind.target = 0; g.wind.timer = 1e9;
    g.spawnTimer = 1e9;
    for (const e of g.enemies) g.removeShip(e);
    g.enemies = [];
    g.player.teleport(0, 400, 0);
    g.player.kin.sail = 0;
    g.cam.snapTo(0, 400, 0);
    const types = ['merchantSloop', 'navyPatrol', 'merchantGalleon'];
    const rows = [4, 5, 4, 5, 4]; // 22 gemi
    let i = 0;
    rows.forEach((n, r) => {
      for (let c = 0; c < n; c++, i++) {
        g.debugSpawn(types[i % 3]);
        const e = g.enemies.at(-1);
        e.kin.x = 130 * (c - (n - 1) / 2);
        e.kin.z = 400 + 150 + r * 95;
        e.kin.heading = 0.3 * ((i % 5) - 2);
        e.kin.speed = 0;
        e.rudder = 0;
        e.handling.maxSpeed = 0;
        e.handling.turnRate = 0;
        e.ai = 'released';
        e.savePrev();
      }
    });
    // Sabit ölçüm: oyun mantığı akmaya devam eder ama gemiler yerinde
  });
  await sleep(2500); // shader derleme ve ısınma
}

async function measure(page) {
  return ev(
    page,
    async (FRAMES) => {
      const g = window.game;
      const gl = g.renderer.getContext();
      // 1) rAF: oyuncunun gördüğü kare süresi
      const deltas = [];
      await new Promise((resolve) => {
        let last = performance.now();
        let n = 0;
        const f = (t) => {
          if (n > 60) deltas.push(t - last); // ilk 60 kare ısınma
          last = t;
          if (++n < FRAMES + 60) requestAnimationFrame(f);
          else resolve();
        };
        requestAnimationFrame(f);
      });
      // 2) Saf çizim maliyeti: render + gl.finish, vsync'ten bağımsız
      const costs = [];
      for (let i = 0; i < 90; i++) {
        const t0 = performance.now();
        g.renderer.render(g.scene, g.cam.camera);
        gl.finish();
        if (i >= 15) costs.push(performance.now() - t0);
      }
      const info = g.renderer.info.render;
      const pct = (arr, p) => [...arr].sort((a, b) => a - b)[Math.min(arr.length - 1, Math.floor(arr.length * p))];
      const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
      return {
        frameAvg: avg(deltas),
        frameP95: pct(deltas, 0.95),
        frameP99: pct(deltas, 0.99),
        frameMax: Math.max(...deltas),
        costAvg: avg(costs),
        costP95: pct(costs, 0.95),
        calls: info.calls,
        tris: info.triangles,
      };
    },
    FRAMES,
  );
}

const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const fmt = (n) => n.toFixed(1).padStart(6);

const server = await startServer();
let browser;
const rows = [];
try {
  browser = await launchBrowser();
  const { page, problems } = await newPage(browser);
  await page.setViewport({ width: prof.width, height: prof.height, deviceScaleFactor: prof.deviceScaleFactor });
  await openFresh(page);
  await startNewGame(page);
  const gpu = await ev(page, () => {
    const gl = window.game.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'bilinmiyor';
  });
  const meta = await ev(page, () => ({ islands: window.game.islands.length, dpr: window.devicePixelRatio, w: innerWidth, h: innerHeight }));
  console.log(`Ekran kartı: ${gpu}`);
  console.log(`Sahne: ${meta.w}x${meta.h}, piksel oranı ${meta.dpr}, ${meta.islands} ada, 22 sabit gemi, ${REPEATS} tekrar\n`);

  console.log(`Profil: ${PROFILE}\n`);
  for (const v of VARIANTS) {
    if (prof.variants && !prof.variants.includes(v.id)) continue;
    const runs = [];
    for (let r = 0; r < REPEATS; r++) {
      // Her tekrarda sayfayı baştan kur: değişiklikler birbirine sızmasın
      await openFresh(page);
      await startNewGame(page);
      await setupScene(page);
      await ev(page, `(${v.apply.toString()})(window.game)`);
      await sleep(800);
      runs.push(await measure(page));
    }
    const m = (k) => median(runs.map((x) => x[k]));
    const row = {
      id: v.id,
      label: v.label,
      frameAvg: m('frameAvg'),
      frameP95: m('frameP95'),
      frameP99: m('frameP99'),
      costAvg: m('costAvg'),
      costP95: m('costP95'),
      calls: runs[0].calls,
      tris: runs[0].tris,
      spreadAvg: Math.max(...runs.map((x) => x.frameAvg)) - Math.min(...runs.map((x) => x.frameAvg)),
    };
    rows.push(row);
    console.log(
      `${v.label.padEnd(28)} kare ort ${fmt(row.frameAvg)} p95 ${fmt(row.frameP95)} p99 ${fmt(row.frameP99)} ms | saf çizim ort ${fmt(row.costAvg)} p95 ${fmt(row.costP95)} ms | çağrı ${String(row.calls).padStart(4)} üçgen ${String(row.tris).padStart(6)} | tekrarlar arası fark ${row.spreadAvg.toFixed(1)} ms`,
    );
  }
  if (problems.length) console.log('\nKonsol uyarıları:', problems.slice(0, 5).join(' | '));

  mkdirSync(path.join(ROOT, 'e2e', 'out'), { recursive: true });
  writeFileSync(path.join(ROOT, 'e2e', 'out', `perf-${PROFILE}.json`), JSON.stringify({ gpu, meta, profile: PROFILE, repeats: REPEATS, rows, at: new Date().toISOString() }, null, 2));
  console.log(`\nKaydedildi: e2e/out/perf-${PROFILE}.json (bütçe: ${BUDGET_MS.toFixed(1)} ms/kare)`);
} finally {
  await browser?.close();
  server.stop();
}

if (CHECK) {
  // Kapı: ekran yenileme hızından bağımsız göstergeler. Kare p95'i 144 Hz ekranda 6,9 ms basamaklarına
  // yuvarlandığı için yalnızca bilgi olarak raporlanır; kapı saf çizim p95'i ve kare ortalamasıdır.
  const base = rows.find((r) => r.id === 'baseline');
  const ok = base.costP95 <= BUDGET_MS && base.frameAvg <= BUDGET_MS;
  console.log(
    `${ok ? 'PERF: bütçe içinde' : 'PERF: bütçe AŞILDI'} (kare ort ${base.frameAvg.toFixed(1)} ms, saf çizim p95 ${base.costP95.toFixed(1)} ms, kare p95 ${base.frameP95.toFixed(1)} ms bilgi)`,
  );
  process.exit(ok ? 0 : 1);
}
