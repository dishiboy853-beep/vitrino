import type { Metadata } from "next";
import Script from "next/script";
import { notFound } from "next/navigation";
import { UUID, getConfig, isLive, movieStats, type BfBot, type BfItem } from "@/lib/bf";
import { list } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mini App", robots: { index: false, follow: false } };

const CSS = `
.tgapp{--bg:#0a0614;--card:rgb(255 255 255/.06);--line:rgb(170 140 255/.22);--pri:#7c4dff;--txt:#f3eeff;--mut:#b9acdf;max-width:560px;margin:0 auto;padding:18px 14px 48px;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:var(--txt);min-height:100dvh;background:radial-gradient(ellipse at 50% 0,#2a1466,var(--bg) 70%);-webkit-tap-highlight-color:transparent}
.tgapp *{box-sizing:border-box}
.tgapp h1{font-size:1.55rem;line-height:1.2;margin:4px 0 2px;font-weight:800}
.tgapp .ab{color:var(--mut);line-height:1.5;margin:4px 0 10px;font-size:.92rem}
.tgapp .sub{color:var(--mut);font-size:.8rem;margin:0 0 12px}
.tgapp .sr{position:sticky;top:0;z-index:5;padding:8px 0;background:linear-gradient(var(--bg) 70%,transparent)}
.tgapp .q{width:100%;padding:13px 14px;border-radius:14px;border:1px solid #6d4fd0;background:#150b2e;color:#fff;font-size:16px;outline:none}
.tgapp .q:focus{border-color:#a98bff;box-shadow:0 0 0 3px rgb(124 77 255/.25)}
.tgapp .ch{display:flex;gap:8px;overflow-x:auto;padding:10px 0 4px;scrollbar-width:none}
.tgapp .ch::-webkit-scrollbar{display:none}
.tgapp .ch button{flex:none;padding:9px 14px;border-radius:999px;border:1px solid var(--line);background:var(--card);color:var(--txt);font-size:.85rem;font-weight:600;cursor:pointer}
.tgapp .ch button.on{background:var(--pri);border-color:var(--pri)}
.tgapp .card{display:flex;gap:12px;padding:12px;margin-top:12px;border-radius:18px;background:var(--card);border:1px solid var(--line);cursor:pointer;animation:up .35s ease both;transition:transform .15s}
.tgapp .card:active{transform:scale(.985)}
@keyframes up{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
.tgapp .po{position:relative;flex:none;width:78px;height:104px;border-radius:12px;overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:2rem;font-weight:800;color:#fff}
.tgapp .po img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.tgapp .bd{flex:1;min-width:0;display:flex;flex-direction:column}
.tgapp .ti{font-weight:800;font-size:1.02rem;line-height:1.25;overflow-wrap:anywhere}
.tgapp .me{color:var(--mut);font-size:.82rem;margin-top:4px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-line}
.tgapp .tg{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.tgapp .tg span{font-size:.72rem;padding:3px 8px;border-radius:999px;background:rgb(124 77 255/.22);color:#d9c9ff}
.tgapp .ac{display:flex;gap:8px;margin-top:auto;padding-top:8px}
.tgapp .go{flex:1;text-align:center;padding:10px 12px;border-radius:12px;background:var(--pri);color:#fff;font-weight:700;font-size:.9rem;text-decoration:none}
.tgapp .hb{width:42px;border-radius:12px;border:1px solid var(--line);background:transparent;color:#fff;font-size:1.1rem;cursor:pointer}
.tgapp .hb.on{background:rgb(255 80 120/.2);border-color:#ff5078}
.tgapp .em{display:none;text-align:center;color:var(--mut);padding:36px 8px}
.tgapp .ct{display:block;margin-top:18px;padding:14px;text-align:center;border-radius:14px;background:var(--pri);color:#fff;font-weight:700;text-decoration:none}
.tgapp .ft{text-align:center;margin-top:28px;font-size:.75rem;opacity:.6}
.tgapp .ov{position:fixed;inset:0;z-index:20;background:rgb(0 0 0/.6);display:none;align-items:flex-end;justify-content:center}
.tgapp .ov.on{display:flex;animation:fd .2s}
@keyframes fd{from{opacity:0}to{opacity:1}}
.tgapp .sh{width:100%;max-width:560px;max-height:88dvh;overflow:auto;background:#150b2e;border-top:1px solid var(--line);border-radius:22px 22px 0 0;padding:16px 16px calc(20px + env(safe-area-inset-bottom));animation:sl .28s ease}
@keyframes sl{from{transform:translateY(40px);opacity:.4}to{transform:none;opacity:1}}
.tgapp .gr{width:42px;height:4px;border-radius:4px;background:#4b3a85;margin:0 auto 12px}
.tgapp .sh .hd{display:flex;gap:14px}
.tgapp .sh .po{width:96px;height:128px}
.tgapp .sh h2{margin:0;font-size:1.2rem;line-height:1.25}
.tgapp .sh .de{margin:14px 0;color:#e4dafc;line-height:1.55;white-space:pre-line;overflow-wrap:anywhere}
.tgapp .sh .cd{display:inline-block;margin-top:8px;font-family:ui-monospace,monospace;background:rgb(124 77 255/.25);padding:4px 10px;border-radius:8px}
.tgapp .rt{display:flex;gap:6px;margin:6px 0 14px}
.tgapp .rt a{flex:1;text-align:center;padding:10px 0;border-radius:10px;border:1px solid var(--line);color:#fff;text-decoration:none;font-size:.9rem}
.tgapp .row{display:flex;gap:8px}
.tgapp .row>*{flex:1;text-align:center;padding:13px 10px;border-radius:13px;font-weight:700;text-decoration:none;color:#fff;border:1px solid var(--line);background:var(--card);font-size:.92rem;cursor:pointer}
.tgapp .row .p{background:var(--pri);border-color:var(--pri)}
`;

const JS = `(function(){
var D=JSON.parse(document.getElementById('d').textContent),items=D.items,flt='all',qv='',favs=[];
try{favs=JSON.parse(localStorage.getItem('fav:'+D.id)||'[]')}catch(e){}
function W(){return window.Telegram&&window.Telegram.WebApp}
function init(n){var w=W();if(w){try{w.ready();w.expand();w.setHeaderColor&&w.setHeaderColor('#0a0614');w.setBackgroundColor&&w.setBackgroundColor('#0a0614')}catch(e){}}else if(n<10)setTimeout(function(){init(n+1)},300)}
init(0);
function hap(){try{W().HapticFeedback.impactOccurred('light')}catch(e){}}
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function hue(s){var h=0;for(var i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))%360;return h}
function poster(x,cls){var p=el('div','po'+(cls?' '+cls:''));var h=hue(x.t);p.style.background='linear-gradient(135deg,hsl('+h+' 70% 38%),hsl('+((h+50)%360)+' 70% 22%))';p.appendChild(el('span',null,(x.t||'?').trim().charAt(0).toUpperCase()));
if(x.u){var im=new Image();im.alt='';im.referrerPolicy='no-referrer';im.onload=function(){p.appendChild(im)};im.src=x.u}return p}
function isFav(x){return favs.indexOf(x.i)>-1}
function toggleFav(x){var k=favs.indexOf(x.i);if(k>-1)favs.splice(k,1);else favs.push(x.i);try{localStorage.setItem('fav:'+D.id,JSON.stringify(favs))}catch(e){}hap()}
function go(a){a.addEventListener('click',function(e){e.stopPropagation();var w=W();if(w&&w.openTelegramLink&&/^https:\\/\\/t\\.me\\//.test(a.href)){e.preventDefault();w.openTelegramLink(a.href)}})}
function dl(x,p){return 'https://t.me/'+D.bot+'?start='+p+x.c}
function match(x){if(qv&&(x.t+' '+(x.c||'')).toLowerCase().indexOf(qv)<0)return false;if(flt.indexOf('g:')===0)return x.g===flt.slice(2);if(flt==='fav')return isFav(x);if(flt==='new')return x.nw;if(flt==='hot')return x.h||x.r>0;return true}
var list=document.getElementById('ls'),emp=document.getElementById('em'),cnt=document.getElementById('cn');
function tags(x,box){if(x.c)box.appendChild(el('span',null,'🔑 '+x.c));if(x.g)box.appendChild(el('span',null,'🏷 '+x.g));if(x.r>0)box.appendChild(el('span',null,'⭐ '+x.r+' ('+x.n+')'));if(x.h)box.appendChild(el('span',null,'🔥 Mashhur'));if(x.nw)box.appendChild(el('span',null,'🆕 Yangi'));if(x.p)box.appendChild(el('span',null,x.p))}
function card(x,k){var c=el('div','card');c.style.animationDelay=Math.min(k,8)*40+'ms';c.appendChild(poster(x));var b=el('div','bd');b.appendChild(el('div','ti',x.t));if(x.b)b.appendChild(el('div','me',x.b));var tg=el('div','tg');tags(x,tg);if(tg.childNodes.length)b.appendChild(tg);
if(D.movie){var ac=el('div','ac');if(D.bot&&x.c){var a=el('a','go','▶ Ko‘rish');a.href=dl(x,'k');go(a);ac.appendChild(a)}var h=el('button','hb'+(isFav(x)?' on':''),isFav(x)?'❤️':'🤍');h.setAttribute('aria-label','Sevimli');h.addEventListener('click',function(e){e.stopPropagation();toggleFav(x);h.className='hb'+(isFav(x)?' on':'');h.textContent=isFav(x)?'❤️':'🤍';if(flt==='fav')render()});ac.appendChild(h);b.appendChild(ac)}
c.appendChild(b);c.addEventListener('click',function(){sheet(x)});return c}
function render(){list.textContent='';var n=0;items.forEach(function(x){if(match(x)){list.appendChild(card(x,n));n++}});emp.style.display=n?'none':'block';cnt.textContent=n+' / '+items.length+' ta'}
var ov=document.getElementById('ov'),sh=document.getElementById('sh');
function closeS(){ov.className='ov'}
ov.addEventListener('click',function(e){if(e.target===ov)closeS()});
function sheet(x){sh.textContent='';sh.appendChild(el('div','gr'));var hd=el('div','hd');hd.appendChild(poster(x));var r=el('div');r.appendChild(el('h2',null,x.t));if(x.c)r.appendChild(el('span','cd',x.c));var tg=el('div','tg');tags(x,tg);r.appendChild(tg);hd.appendChild(r);sh.appendChild(hd);
if(x.b)sh.appendChild(el('div','de',x.b));
if(D.movie&&D.bot&&x.c){sh.appendChild(el('div','me','Baho bering:'));var rt=el('div','rt');[['u','👍 Yoqdi'],['d','👎 Yoqmadi']].forEach(function(p){var a=el('a',null,p[1]);a.href=dl(x,p[0]);go(a);rt.appendChild(a)});sh.appendChild(rt);
var row=el('div','row');var a=el('a','p','▶ Botda ko‘rish');a.href=dl(x,'k');go(a);row.appendChild(a);var s=el('a',null,'📤 Ulashish');s.href='https://t.me/share/url?url='+encodeURIComponent('https://t.me/'+D.bot+'?start=k'+x.c)+'&text='+encodeURIComponent('🎬 '+x.t);go(s);row.appendChild(s);sh.appendChild(row)}
var cb=el('div','row');cb.style.marginTop='8px';var cl=el('a',null,'Yopish');cl.addEventListener('click',closeS);cb.appendChild(cl);sh.appendChild(cb);ov.className='ov on';hap()}
var q=document.getElementById('q');if(q)q.addEventListener('input',function(){qv=q.value.trim().toLowerCase();render()});
var chb=document.querySelector('.ch');if(chb){var gs=[];items.forEach(function(x){if(x.g&&gs.indexOf(x.g)<0)gs.push(x.g)});gs.sort();gs.forEach(function(g){var b=el('button',null,'🏷 '+g);b.setAttribute('data-f','g:'+g);chb.appendChild(b)})}
document.querySelectorAll('.ch button').forEach(function(b){b.addEventListener('click',function(){flt=b.getAttribute('data-f');document.querySelectorAll('.ch button').forEach(function(o){o.className=o===b?'on':''});hap();render()})});
render();
})();`;

// Telegram Mini App: mijoz botining katalogi. Faqat faol (sinov/to'langan) miniapp botlar uchun ochiladi.
export default async function MiniApp({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) return notFound();
  const [bot] = await list<Pick<BfBot, "id" | "name" | "kind" | "username" | "status" | "trial_ends_at" | "paid_until" | "deleted_at" | "running">>(`bf_bots?select=id,name,kind,username,status,trial_ends_at,paid_until,deleted_at,running&id=eq.${id}`, { service: true });
  if (!bot || !["miniapp", "movie"].includes(bot.kind) || !bot.running || !isLive(bot)) return notFound();
  const movie = bot.kind === "movie";
  const [cfg, items, stats] = await Promise.all([
    getConfig(id),
    list<BfItem>(`bf_items?select=*&bot_id=eq.${id}&kind=eq.${movie ? "movie" : "item"}&order=sort.asc,created_at.asc&limit=${movie ? 300 : 60}`, { service: true }),
    movie ? movieStats(id) : Promise.resolve(null),
  ]);
  const hot = new Set((stats?.top ?? []).map((x) => x.code.toLowerCase()));
  const fresh = new Set(items.slice(-6).map((x) => x.id));
  const data = {
    id, movie, bot: bot.username ?? "",
    items: items.map((x) => {
      const c = (x.code ?? "").toLowerCase();
      return { i: x.id, t: x.title, b: x.body ?? "", c: x.code ?? "", p: x.price ?? "", u: (x as BfItem & { thumb?: string | null }).thumb ? `/api/bf/${id}/cover/${x.id}` : x.url && /^https:\/\//.test(x.url) ? x.url : "", g: x.genre ?? "", h: movie && hot.has(c), r: 0, n: 0, nw: movie && items.length > 6 && fresh.has(x.id) };
    }),
  };
  const json = JSON.stringify(data).replace(/</g, "\\u003c").replace(/\u2028|\u2029/g, "");
  return (
    <main className="tgapp">
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="afterInteractive" />
      <style>{CSS}</style>
      <h1>{cfg.app_title || bot.name}</h1>
      {cfg.app_about && <p className="ab">{cfg.app_about}</p>}
      <p className="sub" id="cn">{items.length} ta</p>
      {movie && (
        <div className="sr">
          <input id="q" className="q" type="search" placeholder="🔍 Kino nomi yoki kodi…" aria-label="Qidirish" />
          <div className="ch">
            <button className="on" data-f="all">Hammasi</button>
            <button data-f="new">🆕 Yangi</button>
            <button data-f="hot">🔥 Mashhur</button>
            <button data-f="fav">❤️ Sevimli</button>
          </div>
        </div>
      )}
      <div id="ls" />
      <div id="em" className="em">{items.length === 0 ? (movie ? "Hozircha kinolar qo‘shilmagan." : "Hozircha katalog bo‘sh.") : "Hech narsa topilmadi 😕"}</div>
      {cfg.app_contact && /^https:\/\//.test(cfg.app_contact) && <a className="ct" href={cfg.app_contact} target="_blank" rel="noreferrer">Bog‘lanish</a>}
      <p className="ft"><a href="https://vitrino-nine.vercel.app" target="_blank" rel="noreferrer" style={{ color: "inherit" }}>⚡ VITRINO.UZ</a> orqali yaratilgan</p>
      <div id="ov" className="ov"><div id="sh" className="sh" /></div>
      <script id="d" type="application/json" dangerouslySetInnerHTML={{ __html: json }} />
      <Script id="tg-app" strategy="afterInteractive">{JS}</Script>
    </main>
  );
}
