import React, { useState } from 'react';
import CMS from 'decap-cms-app';

const h = React.createElement;
const OAUTH_URL = ["https:", "", "carpad-oauth.revscarpad.workers.dev"].join("/");

function getGithubToken(): string {
  try {
    const raw = localStorage.getItem("netlify-cms-user") || localStorage.getItem("decap-cms-user");
    return raw ? JSON.parse(raw).token || "" : "";
  } catch { return ""; }
}

function getCarFolder(d: any, slug: string): string {
  const sample = (d.gallery_photos?.[0] || d.dash_photos?.[0] || d.articles?.[0]?.path || "");
  if (sample.includes("/")) return sample.slice(0, sample.lastIndexOf("/"));
  return `cars/${slug || "uploads"}`;
}

const R2 = (import.meta as any).env?.VITE_R2_URL || '';

function CarPreview({ entry, getAsset }: any) {
  const [gal, setGal] = useState<{ t: string; u: string[] } | null>(null);
  const [zoom, setZoom] = useState<string | null>(null);
  const [artList, setArtList] = useState<Record<string, any[]> | null>(null);
  const [doc, setDoc] = useState<{ t: string; u: string } | null>(null);

  const d = entry.get('data').toJS();
  const facts: string[] = d.facts || [];
  const photos: string[] = d.gallery_photos || [];
  const dash: string[] = d.dash_photos || [];
  const arts: any[] = d.articles || [];
  const links = d.links || {};
  const thumb = d.thumbnail ? getAsset(d.thumbnail).toString() : '';

  const reset = () => { setGal(null); setZoom(null); setArtList(null); setDoc(null); };
  const openGal = (t: string, paths: string[]) => { reset(); setGal({ t, u: paths.map(p => `${R2}/${p}`) }); };
  const openDoc = (t: string, p: string) => {
    setGal(null); setZoom(null);
    if (/\.(jpg|jpeg|png|webp|gif)$/i.test(p)) setZoom(`${R2}/${p}`);
    else setDoc({ t, u: `${R2}/${p}` });
  };
  const openArticles = () => {
    reset();
    if (arts.length === 1) { openDoc(arts[0].title || 'Document', arts[0].path); return; }
    const groups: Record<string, any[]> = {};
    for (const a of arts) (groups[a.category || 'General'] ||= []).push(a);
    setArtList(groups);
  };

  return h('div', { className: 'card' },
    h('div', { className: 'row' },
      thumb ? h('img', { src: thumb, className: 'th' }) : null,
      h('div', { className: 'info' },
        h('h3', null, d.title || 'Untitled Car'),
        h('small', null, `${d.station === 11 ? 'SHOP' : `Station ${d.station ?? 11}`}${d.gallery ? ` • ${d.gallery}` : ''}`), d.country ? h('small', { className: 'ctry' }, d.country) : null
      )
    ),
    h('div', { className: 'det' },
      d.descr ? h('p', { className: 'dsc' }, d.descr) : null,
      facts.length ? h('ul', null, facts.map((f, i) => h('li', { key: i }, f))) : null,
      h('div', { className: 'btns' },
        photos.length ? h('button', { type: 'button', className: 'btn', onClick: () => openGal('Photos', photos) }, `Photos (${photos.length})`) : null,
        dash.length ? h('button', { type: 'button', className: 'btn', onClick: () => openGal('Dash & Engine', dash) }, `Dash/Engine (${dash.length})`) : null,
        arts.length ? h('button', { type: 'button', className: 'btn doc', onClick: openArticles }, `Articles & Docs (${arts.length})`) : null,
        links.revs_website ? h('a', { href: links.revs_website, target: '_blank', rel: 'noopener', className: 'btn ext' }, 'Revs Web ↗') : null,
        links.visitor_app ? h('a', { href: links.visitor_app, target: '_blank', rel: 'noopener', className: 'btn ext' }, 'Visitor App ↗') : null
      ),
      artList ? h('div', { className: 'pbox' },
        h('div', { className: 'phead' }, h('b', null, `Articles & Docs (${arts.length})`), h('button', { type: 'button', className: 'xbtn', onClick: () => setArtList(null) }, '✕ Close')),
        h('div', { className: 'alist' }, Object.entries(artList).map(([cat, items]) =>
          h('div', { key: cat, className: 'agrp' },
            h('div', { className: 'acat' }, cat),
            ...items.map((a, i) => h('button', { key: i, type: 'button', className: 'ait', onClick: () => openDoc(a.title || 'Document', a.path) }, `📄 ${a.title || 'Document'}`, h('span', null, '›')))
          )
        ))
      ) : null,
      gal ? h('div', { className: 'pbox' },
        h('div', { className: 'phead' }, h('b', null, gal.t), h('button', { type: 'button', className: 'xbtn', onClick: () => setGal(null) }, '✕ Close')),
        h('div', { className: 'pgrid' }, gal.u.map(u => h('img', { key: u, src: u, onClick: () => setZoom(u) })))
      ) : null,
      zoom ? h('div', { className: 'pbox' },
        h('div', { className: 'phead' }, h('b', null, 'Full Image Preview'), h('button', { type: 'button', className: 'xbtn', onClick: () => setZoom(null) }, '✕ Close')),
        h('img', { src: zoom, className: 'zfull' })
      ) : null,
      doc ? h('div', { className: 'pbox' },
        h('div', { className: 'phead' }, h('b', null, doc.t), h('button', { type: 'button', className: 'xbtn', onClick: () => setDoc(null) }, '✕ Close')),
        h('iframe', { src: doc.u, className: 'pframe' })
      ) : null
    )
  );
}
CMS.registerPreviewStyle(`
  .drw { background: #fff; border-radius: 8px; box-shadow: 0 1px 4px rgba(0,0,0,0.15); max-width: 480px; overflow: hidden; }
  .dhead { background: #1a202c; color: #fff; padding: 12px 14px; font-size: 0.95rem; }
  .dlist { padding: 10px; display: flex; flex-direction: column; gap: 6px; }
  .dit { display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; background: #f7fafc; border: 1px solid #e2e8f0; border-radius: 6px; text-align: left; text-decoration: none; color: #1a202c; font-size: 0.9rem; cursor: pointer; }
  .dbk { background: #edf2f7; border: none; padding: 8px 10px; border-radius: 6px; font-weight: 600; text-align: left; cursor: pointer; }
  .dcat { font-weight: 700; padding: 4px 2px; color: #2b6cb0; font-size: 0.95rem; }
  .r2bar { background: #1a202c; color: #fff; padding: 10px 12px; border-radius: 8px; margin-bottom: 12px; max-width: 720px; font-size: 0.85rem; }
  .r2top { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
  .r2btn { background: #2f855a; color: #fff; padding: 6px 12px; border-radius: 5px; font-weight: 600; cursor: pointer; display: inline-block; }
  .r2msg { margin-top: 8px; padding-top: 8px; border-top: 1px solid #2d3748; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .r2code { background: #2d3748; padding: 3px 6px; border-radius: 4px; font-family: monospace; color: #9ae6b4; }
  .r2copy { background: #3182ce; color: #fff; border: none; border-radius: 4px; padding: 4px 10px; font-weight: 600; cursor: pointer; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #edf2f7; color: #1a202c; padding: 14px; margin: 0; }
  .card { background: #fff; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.12); overflow: hidden; max-width: 720px; }
  .row { display: flex; align-items: center; gap: 12px; padding: 10px; }
  .th { width: 105px; height: 70px; object-fit: cover; border-radius: 6px; background: #cbd5e0; }
  .info h3 { margin: 0 0 4px; font-size: 1.05rem; }
  .info small { color: #4a5568; font-size: 0.85rem; display: block; } .info .ctry { color: #718096; margin-top: 2px; }
  .det { padding: 12px 16px; border-top: 1px solid #e2e8f0; background: #f8fafc; }
  .dsc { font-weight: 600; margin: 0 0 10px; line-height: 1.4; font-size: 0.92rem; }
  ul { padding-left: 18px; margin: 0 0 14px; display: flex; flex-direction: column; gap: 6px; font-size: 0.9rem; line-height: 1.4; }
  .btns { display: flex; flex-wrap: wrap; gap: 6px; }
  .btn { background: #2b6cb0; color: #fff; border: none; border-radius: 5px; padding: 7px 12px; font-size: 0.85rem; font-weight: 600; cursor: pointer; text-decoration: none; display: inline-block; }
  .btn.doc { background: #2f855a; }
  .btn.ext { background: #4a5568; }
  .pbox { margin-top: 12px; background: #1a202c; color: #fff; border-radius: 6px; overflow: hidden; }
  .phead { padding: 8px 10px; display: flex; justify-content: space-between; align-items: center; font-size: 0.85rem; }
  .xbtn { background: #e53e3e; color: #fff; border: none; border-radius: 4px; padding: 4px 8px; cursor: pointer; font-weight: 600; }
  .alist { padding: 10px; background: #f7fafc; color: #1a202c; display: flex; flex-direction: column; gap: 10px; }
  .agrp { display: flex; flex-direction: column; gap: 5px; }
  .acat { font-size: 0.75rem; font-weight: 700; text-transform: uppercase; color: #4a5568; }
  .ait { display: flex; justify-content: space-between; padding: 9px 10px; background: #fff; border: 1px solid #e2e8f0; border-radius: 5px; font-size: 0.88rem; cursor: pointer; text-align: left; }
  .pgrid { padding: 8px; display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 6px; }
  .pgrid img { width: 100%; border-radius: 4px; cursor: zoom-in; }
  .zfull { width: 100%; max-height: 520px; object-fit: contain; background: #000; display: block; }
  .pframe { width: 100%; height: 480px; border: none; background: #fff; display: block; }
`, { raw: true });


function MenuPreview({ entry }: any) {
  const [cat, setCat] = useState<string | null>(null);
  const [doc, setDoc] = useState<{ t: string; u: string } | null>(null);
  const d = entry.get("data").toJS();
  const cats: any[] = d.categories || [];
  const links: any[] = d.external_links || [];
  const active = cats.find(c => c.name === cat);

  return h("div", { className: "drw" },
    h("div", { className: "dhead" }, h("b", null, "Reference & Tools")),
    !active
      ? h("div", { className: "dlist" },
          ...cats.map((c, i) => h("button", { key: i, type: "button", className: "dit", onClick: () => { setCat(c.name); setDoc(null); } },
            `📁 ${c.name || "Untitled"} (${(c.items || []).length})`, h("span", null, "›")
          )),
          h("hr", { style: { border: "none", borderTop: "1px solid #e2e8f0", margin: "4px 0" } }),
          ...links.map((l, i) => h("a", { key: i, href: l.url, target: "_blank", rel: "noopener", className: "dit" },
            `🔗 ${l.label || "Link"}`, h("span", null, "↗")
          ))
        )
      : h("div", { className: "dlist" },
          h("button", { type: "button", className: "dbk", onClick: () => { setCat(null); setDoc(null); } }, "‹ Back to Menu"),
          h("div", { className: "dcat" }, active.name),
          doc ? h("div", { className: "pbox", style: { marginTop: 0, marginBottom: "8px" } },
            h("div", { className: "phead" }, h("b", null, doc.t), h("button", { type: "button", className: "xbtn", onClick: () => setDoc(null) }, "✕ Close")),
            /\.(jpg|jpeg|png|webp|gif)$/i.test(doc.u) ? h("img", { src: doc.u, className: "zfull" }) : h("iframe", { src: doc.u, className: "pframe" })
          ) : null,
          ...(active.items || []).map((it: any, i: number) => h("button", {
            key: i, type: "button", className: "dit",
            onClick: () => setDoc({ t: it.title, u: `${R2}/${it.path}` })
          }, `📄 ${it.title || "Document"}`, h("span", null, "›")))
        )
  );
}


function R2UploaderControl({ entry, forID }: any) {
  const [status, setStatus] = useState("");
  const [path, setPath] = useState("");
  const d = entry?.get("data")?.toJS?.() || {};
  const slug = entry?.get("slug") || "uploads";
  const folder = getCarFolder(d, slug);

  const onFile = async (e: any) => {
    const file: File | undefined = e.target?.files?.[0];
    if (!file) return;
    const token = getGithubToken();
    if (!token) { setStatus("Please log in to Decap CMS first."); return; }
    const cleanName = file.name.trim().normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").replace(/-+/g, "-");
    const targetPath = `${folder}/${cleanName}`;
    setStatus(`Uploading ${cleanName}...`);
    setPath("");
    try {
      const res = await fetch(`${OAUTH_URL}/upload?path=${encodeURIComponent(targetPath)}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": file.type || "application/octet-stream",
        },
        body: file,
      });
      if (!res.ok) throw new Error(await res.text());
      setStatus("Uploaded! Copy path and paste into a list below:");
      setPath(targetPath);
    } catch (err: any) {
      setStatus(`Upload failed: ${err.message || err}`);
    } finally {
      e.target.value = "";
    }
  };

  return h("div", {
    id: forID,
    style: {
      background: "#1a202c",
      color: "#fff",
      padding: "12px 14px",
      borderRadius: "6px",
      fontSize: "13px",
    }
  },
    h("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", flexWrap: "wrap" } },
      h("span", { style: { color: "#e2e8f0" } }, `Target R2 Folder: ${folder}/`),
      h("label", {
        style: {
          background: "#2f855a",
          color: "#fff",
          padding: "7px 14px",
          borderRadius: "5px",
          fontWeight: "600",
          cursor: "pointer",
          display: "inline-block"
        }
      },
        "⬆ Upload Photo / PDF to R2",
        h("input", { type: "file", accept: ".jpg,.jpeg,.png,.webp,.pdf", style: { display: "none" }, onChange: onFile })
      )
    ),
    status ? h("div", {
      style: {
        marginTop: "10px",
        paddingTop: "8px",
        borderTop: "1px solid #2d3748",
        display: "flex",
        alignItems: "center",
        gap: "8px",
        flexWrap: "wrap"
      }
    },
      h("span", null, status),
      path ? h("code", { style: { background: "#2d3748", padding: "3px 6px", borderRadius: "4px", color: "#9ae6b4" } }, path) : null,
      path ? h("button", {
        type: "button",
        onClick: () => { navigator.clipboard?.writeText(path); setStatus("Copied to clipboard!"); },
        style: { background: "#3182ce", color: "#fff", border: "none", borderRadius: "4px", padding: "4px 10px", fontWeight: "600", cursor: "pointer" }
      }, "Copy Path") : null
    ) : null
  );
}
CMS.registerWidget("r2_uploader", R2UploaderControl);

CMS.registerPreviewTemplate('cars', CarPreview);
CMS.registerPreviewTemplate('aux_menu', MenuPreview);
CMS.init();
