// `npm run sim`: ekonomi simülasyonunu çalıştırır ve docs/economy-sim.md raporunu yazar.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { SHIPS, SHIP_ORDER } from '../src/data/ships';
import { BOT_LIKE, BUNDLES, POLICIES, expectedRaid, percentile, simulate, type SimResult, type Strategy } from '../src/sim/economySim';

const SEEDS = Number(process.env.SIM_SEEDS ?? 12);
const MAX_MIN = 600;
const STRATEGIES: Strategy[] = ['trader', 'raider', 'mixed'];
const STRAT_NAME: Record<Strategy, string> = { trader: 'Tüccar', raider: 'Yağmacı', mixed: 'Karma' };
const BUNDLE_NAMES = ['pessimistic', 'central', 'optimistic'] as const;
const BUNDLE_TR = { pessimistic: 'kötümser', central: 'merkez', optimistic: 'iyimser' } as const;

const cache = new Map<string, SimResult[]>();
function runs(strategy: Strategy, policyIdx: number, bundle: (typeof BUNDLE_NAMES)[number]): SimResult[] {
  const key = `${strategy}|${policyIdx}|${bundle}`;
  let r = cache.get(key);
  if (!r) {
    r = Array.from({ length: SEEDS }, (_, i) => simulate({ strategy, policy: POLICIES[policyIdx], assumptions: BUNDLES[bundle], seed: i + 1, maxMinutes: MAX_MIN }));
    cache.set(key, r);
  }
  return r;
}

const fmt = (n: number, d = 0) => (Number.isFinite(n) ? n.toFixed(d) : '—');
/** Ortanca [p10–p90]; ulaşılamayan tohumlar sonsuz sayılır, çoğunluk ulaşamazsa ">600". */
function timeCell(rs: SimResult[], ship: keyof typeof SHIPS): string {
  const vals = rs.map((r) => r.shipMinutes[ship] ?? Infinity);
  const reached = vals.filter(Number.isFinite).length;
  const med = percentile(vals, 0.5);
  if (!Number.isFinite(med)) return `>${MAX_MIN} (${reached}/${rs.length})`;
  const lo = percentile(vals, 0.1);
  const hi = percentile(vals, 0.9);
  return `${fmt(med)} [${fmt(lo)}–${Number.isFinite(hi) ? fmt(hi) : '>' + MAX_MIN}]`;
}
const med = (rs: SimResult[], f: (r: SimResult) => number) => percentile(rs.map(f), 0.5);

const out: string[] = [];
const w = (s = '') => out.push(s);

w('# Ekonomi simülasyonu (otomatik üretilir: `npm run sim`)');
w();
w(`Tohum sayısı: ${SEEDS} (her hücre ortanca [p10–p90], dakika). Üst süre: ${MAX_MIN} dk. Fiyat/denge değerleri **değiştirilmedi**; bu rapor mevcut \`src/data\` tablolarını ölçer.`);
w();
w('> **DOĞRULANMAMIŞ TAHMİN.** Bu rapordaki süreler (ör. yağmacı için "merkez" Brigantin ≈ 11 dk) simülatörün **varsayımlarına** bağlıdır; insan oynanışıyla ölçülmedi. Bot sonucu (bölüm 5) kesin bir alt ya da üst sınır DEĞİLDİR: insan hızının botla simülatör arasında kalacağı da henüz bilinmiyor. İnsan verisi için oyundaki **Oynanış kaydı** (Ayarlar, varsayılan kapalı) kullanılacak; fiyat/denge kararı bu ölçümden sonra.');
w();
w('## Ne modelleniyor, ne ölçülmedi');
w();
w('Gerçek mantık modülleri kullanıldı: pazar fiyatları (günlük dalgalanma, satış baskısı, %15 makas), ganimet tabloları, tersane (gemi alımı, %50 iade, geliştirmelerin silinmesi, ambar kontrolü), onarım ve ölüm cezası. **Ölçülmemiş** olan savaş/ölüm/arama süreleri varsayımdır ve üç pakette aralık olarak verilir:');
w();
w('| Varsayım | kötümser | merkez | iyimser |');
w('|---|---|---|---|');
const rows: [string, keyof (typeof BUNDLES)['central']][] = [
  ['Yağma hedefini bulma (sn)', 'findSec'], ['Salvo isabet oranı', 'hitRate'], ['Düşman isabet oranı', 'enemyHitRate'], ['Yağma başı ölüm olasılığı (silahlı hedef)', 'deathPerRaid'],
  ['Savaş dışı hasar (azami canın oranı)', 'incidentalDamageFrac'], ['Ortalama rüzgâr çarpanı', 'windAvg'], ['Liman işlemi (sn)', 'dockSec'], ['Yeniden doğma + dönüş (sn)', 'respawnSec'],
];
for (const [label, k] of rows) w(`| ${label} | ${BUNDLES.pessimistic[k]} | ${BUNDLES.central[k]} | ${BUNDLES.optimistic[k]} |`);
w();
w('Sınırlamalar: ticaret tek mal/tek yön planlanır (en iyi altın/sn); yağmacı yalnızca ticaret gemilerini (şalupa, kalyon) avlar, donanmayı değil; ölüm olasılığı gemi büyüdükçe azalır (tahmin); geliştirme alımı Kızıl Liman\'da varsayılır.');
w();

w('## 1. İlk Brigantin\'e kadar süre (dk) — politika: sırayla');
w();
w('| Strateji | kötümser | merkez | iyimser |');
w('|---|---|---|---|');
for (const s of STRATEGIES) w(`| ${STRAT_NAME[s]} | ${BUNDLE_NAMES.map((b) => timeCell(runs(s, 0, b), 'brigantine')).join(' | ')} |`);
w();
w(`⚠ Yağmacı "merkez" (${timeCell(runs('raider', 0, 'central'), 'brigantine')} dk) **doğrulanmamış tahmindir**; gerçek insan süresi bu tablonun neresine düşeceği ölçülmedi.`);
w();

w('## 2. Her gemiye ulaşma süresi (dk), merkez varsayım, politika: sırayla');
w();
w(`| Strateji | ${SHIP_ORDER.slice(1).map((id) => SHIPS[id].name).join(' | ')} |`);
w(`|---|${SHIP_ORDER.slice(1).map(() => '---').join('|')}|`);
for (const s of STRATEGIES) w(`| ${STRAT_NAME[s]} | ${SHIP_ORDER.slice(1).map((id) => timeCell(runs(s, 0, 'central'), id)).join(' | ')} |`);
w();
w('Aralık (ortanca): Amiral Gemisi\'ne ulaşma, kötümser ↔ iyimser');
w();
w('| Strateji | kötümser | iyimser |');
w('|---|---|---|');
for (const s of STRATEGIES) w(`| ${STRAT_NAME[s]} | ${timeCell(runs(s, 0, 'pessimistic'), 'flagship')} | ${timeCell(runs(s, 0, 'optimistic'), 'flagship')} |`);
w();

w('## 3. Net kazanç hızı (altın/dk), tüm süre boyunca');
w();
w('Net kazanç = yağma altını + satış gelirleri − ticaret alış maliyeti. Onarım, geliştirme, gemi ve ölüm kaybı ayrı sütunlar (merkez, toplam).');
w();
w('| Strateji | kötümser | merkez | iyimser | onarım (merkez) | ölüm kaybı (merkez) | ölüm sayısı (merkez) |');
w('|---|---|---|---|---|---|---|');
for (const s of STRATEGIES) {
  const c = runs(s, 0, 'central');
  w(`| ${STRAT_NAME[s]} | ${BUNDLE_NAMES.map((b) => fmt(med(runs(s, 0, b), (r) => r.goldPerMin), 1)).join(' | ')} | ${fmt(med(c, (r) => r.repairs))} | ${fmt(med(c, (r) => r.deathLoss))} | ${fmt(med(c, (r) => r.deaths), 1)} |`);
}
w();
w('Gemi basamağı başına net kazanç (altın/dk), merkez, politika: sırayla (basamakta ≥1 dk geçirilenler):');
w();
w(`| Strateji | ${SHIP_ORDER.map((id) => SHIPS[id].name).join(' | ')} |`);
w(`|---|${SHIP_ORDER.map(() => '---').join('|')}|`);
for (const s of STRATEGIES) {
  const c = runs(s, 0, 'central');
  const cells = SHIP_ORDER.map((id) => {
    const v = c.map((r) => r.tierRates[id]).filter((x): x is { goldPerMin: number; minutes: number } => !!x && x.minutes >= 1).map((x) => x.goldPerMin);
    return v.length ? fmt(percentile(v, 0.5)) : '—';
  });
  w(`| ${STRAT_NAME[s]} | ${cells.join(' | ')} |`);
}
w();

w('## 4. Gemi politikaları: sırayla mı, atlayarak mı? (Amiral/son gemiye ulaşma, dk)');
w();
w('Merkez varsayım. "Hedef gemi" politikanın son gemisidir (atlayarak politikalarda bazı gemiler hiç alınmaz).');
w();
w('| Strateji | Politika | Brigantin | Fırkateyn | Kalyon | Hat Gemisi | Amiral Gemisi |');
w('|---|---|---|---|---|---|---|');
for (const s of ['raider', 'mixed'] as Strategy[]) {
  POLICIES.forEach((p, i) => {
    const c = runs(s, i, 'central');
    w(`| ${STRAT_NAME[s]} | ${p.name} | ${(['brigantine', 'frigate', 'galleon', 'manowar', 'flagship'] as const).map((id) => (p.ships.includes(id) ? timeCell(c, id) : 'atlanır')).join(' | ')} |`);
  });
}
w();
w('Gemi harcamaları: tüm gemileri sırayla almanın iadeler sonrası toplam bedeli 188.250 altın (geliştirme ve onarım hariç); tek seferlik bir bakiye değil, zamana yayılan gider.');
w();

const botPath = 'e2e/out/bot-raw.json';
if (existsSync(botPath)) {
  const bot = JSON.parse(readFileSync(botPath, 'utf8')) as { minutesPerSeed: number; runs: { seed: number; deaths: number; simMinutes: number; repairGold: number; raids: { outcome: string; find: number; fight: number; dmg: number; value: number }[] }[] };
  const all = bot.runs.flatMap((r) => r.raids);
  const boarded = all.filter((r) => r.outcome === 'boarded');
  const simMin = bot.runs.reduce((s, r) => s + r.simMinutes, 0);
  const deaths = bot.runs.reduce((s, r) => s + r.deaths, 0);
  const m = (xs: number[]) => percentile(xs, 0.5);
  const cyc = simMin * 60 / Math.max(1, boarded.length);
  const botValue = boarded.reduce((s, r) => s + r.value, 0);
  w('## 5. Gerçek oynanışla kontrol (tarayıcı botu, şalupa)');
  w();
  w(`\`npm run bot\`: gerçek oyunda, gerçek doğma sistemiyle, ${bot.runs.length} tohum × ${bot.minutesPerSeed} dk, yağmacı bot (ticaret gemilerini kovalar, bordadan ateş eder, teslim olanı borda eder). Bot basit bir betiktir (ör. kaçan hedefi 300 sn sonra bırakır). Sonucu insan için **kesin bir sınır oluşturmaz**: insanın botla simülatör arasında kalacağı varsayımı henüz doğrulanmadı. Bot yalnızca simülatörün varsayımlarını gerçek oyunla karşılaştırmak içindir.`);
  w();
  w('| Ölçüt | Bot (gerçek oyun) | Sim kötümser | Sim merkez | Sim iyimser |');
  w('|---|---|---|---|---|');
  const ex = BUNDLE_NAMES.map((b) => expectedRaid('sloop', BUNDLES[b]));
  w(`| Yağma denemesi | ${all.length} (${boarded.length} borda, ${all.filter((r) => r.outcome === 'aborted').length} vazgeçilen, ${all.filter((r) => r.outcome === 'sunk').length} batırılan) | | | |`);
  w(`| Başarılı yağma başına döngü süresi (sn) | ${fmt(cyc)} | ${ex.map((e) => fmt(e.cycleSec)).join(' | ')} |`);
  w(`| Bulma süresi, başarılı (sn, ortanca) | ${fmt(m(boarded.map((r) => r.find)))} | ${BUNDLE_NAMES.map((b) => BUNDLES[b].findSec).join(' | ')} |`);
  w(`| Savaş süresi, başarılı (sn, ortanca) | ${fmt(m(boarded.map((r) => r.fight)))} | ${ex.map((e) => fmt(e.fightSec)).join(' | ')} |`);
  w(`| Yağma başına ganimet değeri (altın) | ${fmt(botValue / Math.max(1, boarded.length))} | ${ex.map((e) => fmt(e.lootValue)).join(' | ')} |`);
  w(`| Değer/dk (onarım öncesi) | ${fmt((botValue / Math.max(1, simMin)), 0)} | ${ex.map((e) => fmt(e.valuePerMin)).join(' | ')} |`);
  w(`| Ölüm / 100 dk | ${fmt((deaths / Math.max(1, simMin)) * 100, 1)} | | | |`);
  w();
  const botRuns = Array.from({ length: SEEDS }, (_, i) => simulate({ strategy: 'raider', policy: POLICIES[0], assumptions: BOT_LIKE, seed: i + 1, maxMinutes: MAX_MIN }));
  w('**Duyarlılık (bir ölçüm değil, "bot kadar yavaş olsaydı" senaryosu): bot hızında yağmacı** (findSec = ' + BOT_LIKE.findSec + ', diğerleri kötümser), ortanca [p10–p90] dk:');
  w();
  w('| Brigantin | Fırkateyn | Kalyon | Hat Gemisi | Amiral Gemisi |');
  w('|---|---|---|---|---|');
  w('| ' + (['brigantine', 'frigate', 'galleon', 'manowar', 'flagship'] as const).map((id) => timeCell(botRuns, id)).join(' | ') + ' |');
  w();
  w('Yorum: ganimet değeri tahminle uyumlu mu, süreler hangi paketin aralığında — rakamlara bakarak okunur; botun vazgeçtiği denemeler "kaçan hedef" sorununu gösterir (düşman şalupa oyuncudan yavaş ama kovalama zaman alır). Sim\'in `findSec` değeri bu kovalamayı da kapsar.');
  w();
}
mkdirSync('docs', { recursive: true });
writeFileSync('docs/economy-sim.md', out.join('\n') + '\n', 'utf8');
console.log(out.join('\n'));
