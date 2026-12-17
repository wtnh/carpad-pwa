<script setup lang="ts">
import { ref, computed, nextTick, watch } from 'vue';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import type { CarRecord, CarArticle } from './types';
import menuData from './data/menu.json';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/legacy/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

const mods = import.meta.glob('./data/cars/*.json', { eager: true });
const cars: CarRecord[] = Object.values(mods).map((m: any) => m.default || m);
const R2 = import.meta.env.VITE_R2_URL || '';

const sort = ref('station-asc'), q = ref(''), open = ref<string|null>(null);
const menuOpen = ref(false), activeCat = ref<string|null>(null);
const gal = ref<{t:string,u:string[]}|null>(null), zIdx = ref<number|null>(null);
const docList = ref<{t:string,groups:Record<string,CarArticle[]>}|null>(null);
const doc = ref<{t:string,u:string}|null>(null);
const pdfZoom = ref(1);
const pdfPagesEl = ref<HTMLElement | null>(null);
const pdfLoading = ref(false);
const pdfError = ref('');

const refCats = Object.fromEntries((menuData.categories || []).map(c => [c.name, c.items]));
const extLinks = menuData.external_links || [];

const getSlug = (c: CarRecord) => c.slug || c.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

const list = computed(() => {
  const s = q.value.toLowerCase().trim();
  const f = s ? cars.filter(c =>
    [c.title, c.make, c.country, c.descr].some(v => v?.toLowerCase().includes(s))
  ) : [...cars];
  return f.sort((a, b) =>
    sort.value === 'station-asc' ? (a.station - b.station || a.gallery_seq - b.gallery_seq) :
    sort.value === 'station-desc' ? (b.station - a.station || a.gallery_seq - b.gallery_seq) :
    sort.value === 'year-asc' ? ((a.year??9999) - (b.year??9999)) :
    sort.value === 'year-desc' ? ((b.year??0) - (a.year??0)) :
    sort.value === 'make' ? a.make.localeCompare(b.make) :
    (a.country||'ZZZ').localeCompare(b.country||'ZZZ')
  );
});

const jump = (st: number) => {
  sort.value = 'station-asc'; q.value = '';
  requestAnimationFrame(() => {
    const car = list.value.find(c => c.station === st);
    if (car) document.getElementById(`c-${getSlug(car)}`)?.scrollIntoView({ behavior: 'smooth' });
  });
};
const showGal = (t: string, p: string[]) => {
  gal.value = { t, u: p.map(x => `${R2}/${x}`) };
  zIdx.value = p.length === 1 ? 0 : null;
};
const step = (d: number) => {
  if (gal.value && zIdx.value !== null)
    zIdx.value = (zIdx.value + d + gal.value.u.length) % gal.value.u.length;
};

const isAndroid = /Android/i.test(navigator.userAgent);
const isIOS = /iPad|iPhone|iPod/i.test(navigator.userAgent);

const showDoc = (t: string, p: string) => {
  if (/\.(jpg|jpeg|png|webp|gif)$/i.test(p)) { showGal(t, [p]); return; }
  const url = `${R2}/${p}`;
  if (isAndroid) { window.open(url, "_blank", "noopener"); return; }
  pdfZoom.value = 1;
  pdfError.value = '';
  doc.value = { t, u: url };
};

const closeDoc = () => {
  doc.value = null;
  pdfError.value = '';
  pdfLoading.value = false;
  if (pdfPagesEl.value) pdfPagesEl.value.innerHTML = '';
};

const renderIosPdf = async (url: string) => {
  pdfLoading.value = true;
  pdfError.value = '';
  await nextTick();
  const host = pdfPagesEl.value;
  if (!host) {
    pdfLoading.value = false;
    return;
  }
  host.innerHTML = '';

  try {
    const loadingTask = pdfjsLib.getDocument(url);
    const pdf = await loadingTask.promise;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      canvas.style.width = '100%';
      canvas.style.height = 'auto';
      canvas.style.display = 'block';
      canvas.style.marginBottom = '10px';

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        await page.render({ canvasContext: ctx, viewport }).promise;
      }
      host.appendChild(canvas);
    }
  } catch {
    pdfError.value = 'Could not display PDF inline on this device.';
  } finally {
    pdfLoading.value = false;
  }
};

watch(
  () => doc.value?.u,
  (url) => {
    if (url && isIOS) {
      void renderIosPdf(url);
    }
  }
);

const openArticles = (car: CarRecord) => {
  if (car.articles?.length === 1) { showDoc(car.articles[0].title, car.articles[0].path); return; }
  const groups: Record<string, CarArticle[]> = {};
  for (const a of car.articles || []) (groups[a.category || 'General'] ||= []).push(a);
  docList.value = { t: `${car.title} — Articles (${car.articles?.length || 0})`, groups };
};
</script>

<template>
  <div class="shell">
    <div class="top-wrap">
      <header class="bar">
        <button @click="menuOpen=!menuOpen;activeCat=null" class="mbtn">☰</button>
        <b>Revs CarPad ({{ list.length }})</b>
        <input v-model="q" placeholder="Filter..." class="in"/>
        <select v-model="sort" class="in">
          <option value="station-asc">Station 1→11</option>
          <option value="station-desc">Station 11→1</option>
          <option value="year-asc">Year ↑</option>
          <option value="year-desc">Year ↓</option>
          <option value="make">Make A-Z</option>
          <option value="country">Country</option>
        </select>
      </header>
      <nav class="st-bar">
        <span class="st-lbl">Jump to Station <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="12" x2="20" y2="12"/><polyline points="14 6 20 12 14 18"/></svg></span>
        <button v-for="s in 11" :key="s" @click="jump(s)" class="st">{{ s===11?'SHOP':s }}</button>
      </nav>
    </div>
    <div v-if="menuOpen" class="dbg" @click.self="menuOpen=false">
      <aside class="drw">
        <div class="dhead"><b>Reference & Tools</b><button @click="menuOpen=false">✕</button></div>
        <div v-if="!activeCat" class="dlist">
          <button v-for="(_,c) in refCats" :key="c" @click="activeCat=String(c)" class="dit">📁 {{ c }} ›</button>
          <hr/>
          <a v-for="l in extLinks" :key="l.label" :href="l.url" target="_blank" class="dit">🔗 {{ l.label }} ↗</a>
        </div>
        <div v-else class="dlist">
          <button @click="activeCat=null" class="dbk">‹ Back</button>
          <div class="dcat">{{ activeCat }}</div>
          <button v-for="it in refCats[activeCat]" :key="it.path"
            @click="showDoc(it.title,it.path);menuOpen=false" class="dit">📄 {{ it.title }}</button>
        </div>
      </aside>
    </div>
    <main class="list">
      <article v-for="c in list" :key="getSlug(c)" :id="`c-${getSlug(c)}`" class="card" :class="{ open: open===getSlug(c) }">
        <div class="row" @click="open=open===getSlug(c)?null:getSlug(c)">
          <img :src="c.thumbnail?.replace(/^\//, '')" class="th"/>
          <div class="info">
            <h3>{{ c.title }}</h3>
            <small>{{ c.station===11?'SHOP':`Station ${c.station}` }}<span v-if="c.gallery"> • {{ c.gallery }}</span></small>
            <small v-if="c.country" class="ctry">{{ c.country }}</small>
          </div>
          <span class="chev" :class="{ rot: open===getSlug(c) }">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
          </span>
        </div>
        <div v-if="open===getSlug(c)" class="det">
          <p v-if="c.descr" class="dsc">{{ c.descr }}</p>
          <ul><li v-for="(f,i) in c.facts" :key="i">{{ f }}</li></ul>
          <div class="btns">
            <button v-if="c.gallery_photos?.length" @click="showGal(c.title,c.gallery_photos)">Photos ({{ c.gallery_photos.length }})</button>
            <button v-if="c.dash_photos?.length" @click="showGal(c.title,c.dash_photos)">Dash/Engine ({{ c.dash_photos.length }})</button>
            <button v-if="c.articles?.length" @click="openArticles(c)" class="doc">Articles & Docs ({{ c.articles.length }})</button>
            <a v-if="c.links?.revs_website" :href="c.links.revs_website" target="_blank">Revs Web ↗</a>
            <a v-if="c.links?.visitor_app" :href="c.links.visitor_app" target="_blank">Visitor App ↗</a>
          </div>
        </div>
      </article>
    </main>
    <div v-if="docList" class="mod" @click.self="docList=null">
      <div class="mbox">
        <div class="mhead"><b class="mtitle">{{ docList.t }}</b><button @click="docList=null">✕ Close</button></div>
        <div class="alist">
          <div v-for="(items, cat) in docList.groups" :key="cat" class="agrp">
            <div class="acat">{{ cat }}</div>
            <button v-for="a in items" :key="a.path" @click="showDoc(a.title, a.path)" class="ait">📄 {{ a.title }} <span>›</span></button>
          </div>
        </div>
      </div>
    </div>
    <div v-if="gal" class="mod" @click.self="gal=null;zIdx=null">
      <div class="mbox full">
        <div class="mhead">
          <b class="mtitle">{{ gal.t }} <span v-if="zIdx!==null">({{ zIdx+1 }}/{{ gal.u.length }})</span></b>
          <div class="hb">
            <button v-if="zIdx!==null&&gal.u.length>1" @click="zIdx=null" class="bg">⊞ Grid</button>
            <button @click="gal=null;zIdx=null">✕ Close</button>
          </div>
        </div>
        <div v-if="zIdx===null" class="mgrid">
          <img v-for="(u,i) in gal.u" :key="u" :src="u" @click="zIdx=i" loading="lazy"/>
        </div>
        <div v-else class="zv">
          <button v-if="gal.u.length>1" @click="step(-1)" class="nb l">‹</button>
          <div class="zs"><img :src="gal.u[zIdx]" class="zi"/></div>
          <button v-if="gal.u.length>1" @click="step(1)" class="nb r">›</button>
        </div>
      </div>
    </div>
    <div v-if="doc" class="mod" @click.self="closeDoc">
      <div class="mbox full">
        <div class="mhead">
          <b class="mtitle">{{ doc.t }}</b>
          <div class="hb">
            <button @click="pdfZoom=Math.max(0.75,+(pdfZoom-0.25).toFixed(2))" class="zb">−</button>
            <button @click="pdfZoom=1" class="zb">{{ Math.round(pdfZoom*100) }}%</button>
            <button @click="pdfZoom=Math.min(3,+(pdfZoom+0.25).toFixed(2))" class="zb">+</button>
            <button @click="closeDoc">✕ Close</button>
          </div>
        </div>
        <div class="dscroll">
          <template v-if="isIOS">
            <p v-if="pdfLoading" style="padding:12px;color:#1a202c">Loading PDF…</p>
            <p v-else-if="pdfError" style="padding:12px;color:#b91c1c">
              {{ pdfError }} <a :href="doc.u" target="_blank" rel="noopener">Open in browser</a>
            </p>
            <div
              ref="pdfPagesEl"
              style="padding:10px"
              :style="{ transform: `scale(${pdfZoom})`, transformOrigin: '0 0' }"
            ></div>
          </template>
          <iframe
            v-else
            :src="doc.u"
            class="dframe"
            :style="{ width: `${100/pdfZoom}%`, height: `${100/pdfZoom}%`, transform: `scale(${pdfZoom})`, transformOrigin: '0 0' }"
          ></iframe>
        </div>
      </div>
    </div>
  </div>
</template>
<style>
*{box-sizing:border-box;margin:0;padding:0}body{font-family:sans-serif;background:#edf2f7;color:#1a202c}
.shell{max-width:900px;margin:0 auto}.in{padding:6px 8px;border-radius:5px;border:none}
.top-wrap{position:sticky;top:0;z-index:20;background:#1a202c}
.bar{background:#1a202c;color:#fff;padding:max(8px,env(safe-area-inset-top)) 8px 8px;display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.mbtn{background:#2d3748;color:#fff;border:none;border-radius:5px;padding:6px 10px;font-size:1.1rem;cursor:pointer}
.st-bar{background:#2d3748;padding:6px 8px;display:flex;gap:5px;align-items:center;overflow-x:auto;-webkit-overflow-scrolling:touch}
.st-lbl{color:#e2e8f0;font-size:.82rem;font-weight:600;display:inline-flex;align-items:center;gap:4px;white-space:nowrap;margin-right:2px}
.st{background:#4a5568;color:#fff;border:none;border-radius:4px;padding:5px 10px;font-size:.85rem;font-weight:600;cursor:pointer}
.dbg{position:fixed;inset:0;background:#0009;z-index:40;display:flex}
.drw{background:#fff;width:300px;max-width:85vw;height:100%;display:flex;flex-direction:column}
.dhead{background:#1a202c;color:#fff;padding:12px;display:flex;justify-content:space-between}
.dhead button,.mhead button{background:#e53e3e;color:#fff;border:none;border-radius:4px;padding:6px 12px;font-weight:600;cursor:pointer}
.dlist{padding:8px;overflow-y:auto;display:flex;flex-direction:column;gap:4px}
.dit{display:flex;justify-content:space-between;padding:10px;background:#f7fafc;border:none;border-radius:6px;text-align:left;text-decoration:none;color:#1a202c;cursor:pointer}
.dbk{background:#edf2f7;border:none;padding:8px;border-radius:6px;font-weight:600;text-align:left;cursor:pointer}
.dcat{font-weight:700;padding:6px 4px;color:#2b6cb0}
.list{padding:8px;display:flex;flex-direction:column;gap:8px}
.card{background:#fff;border-radius:8px;box-shadow:0 1px 3px #0002;scroll-margin-top:115px}
.card.open{box-shadow:0 4px 12px #0002}.row{display:flex;align-items:center;gap:12px;padding:8px 10px;cursor:pointer}
.th{width:105px;height:70px;object-fit:cover;border-radius:6px;background:#cbd5e0;flex-shrink:0}.info{flex:1}.ctry{display:block;color:#718096;margin-top:2px}
.chev{width:38px;height:38px;border-radius:50%;background:#edf2f7;color:#2d3748;display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:transform .22s,background .2s,color .2s}
.chev.rot{transform:rotate(180deg);background:#2b6cb0;color:#fff}
.det{padding:12px 14px;border-top:1px solid #e2e8f0;background:#f8fafc}
.dsc{font-weight:600;margin-bottom:8px}ul{padding-left:18px;margin-bottom:12px;display:flex;flex-direction:column;gap:5px}
.btns{display:flex;flex-wrap:wrap;gap:6px}
.btns button,.btns a{background:#2b6cb0;color:#fff;border:none;border-radius:5px;padding:8px 12px;text-decoration:none;font-size:.85rem;font-weight:600;cursor:pointer}
.btns .doc{background:#2f855a}
.alist{padding:12px;overflow-y:auto;max-height:75vh;display:flex;flex-direction:column;gap:12px;background:#f7fafc;color:#1a202c}
.agrp{display:flex;flex-direction:column;gap:6px}.acat{font-size:.8rem;font-weight:700;text-transform:uppercase;color:#4a5568;letter-spacing:.04em}
.ait{display:flex;justify-content:space-between;align-items:center;padding:12px;background:#fff;border:1px solid #e2e8f0;border-radius:6px;text-align:left;font-size:.95rem;color:#1a202c;cursor:pointer}
.mod{position:fixed;inset:0;background:#000e;z-index:50;display:flex;align-items:center;justify-content:center;padding:0;touch-action:none}
.mbox{background:#1a202c;color:#fff;width:100%;max-width:960px;border-radius:8px;display:flex;flex-direction:column;overflow:hidden}
.mbox.full{height:100vh;height:100dvh;max-width:100%;border-radius:0}
.mhead{background:#1a202c;padding:max(10px,env(safe-area-inset-top)) 12px 10px;display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #2d3748;flex-shrink:0}
.mtitle{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-right:8px;font-size:.9rem}
.hb{display:flex;gap:6px;flex-shrink:0}.hb .bg{background:#3182ce}.hb .zb{background:#4a5568;padding:6px 10px}
.mgrid{padding:12px;overflow-y:auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px}
.mgrid img{width:100%;border-radius:6px;cursor:zoom-in}.zv{position:relative;flex:1;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#000}
.zs{width:100%;height:100%;overflow:auto;display:flex;align-items:center;justify-content:center;touch-action:pinch-zoom pan-x pan-y}.zi{max-width:100%;max-height:100%;object-fit:contain}
.nb{position:absolute;top:50%;transform:translateY(-50%);background:#000a;color:#fff;border:1px solid #fff4;border-radius:50%;width:44px;height:44px;font-size:1.8rem;cursor:pointer;z-index:10}.nb.l{left:10px}.nb.r{right:10px}
.dscroll{flex:1;width:100%;overflow:auto;-webkit-overflow-scrolling:touch;background:#fff}
.dframe{width:100%;height:100%;border:none;background:#fff;display:block}
</style>
