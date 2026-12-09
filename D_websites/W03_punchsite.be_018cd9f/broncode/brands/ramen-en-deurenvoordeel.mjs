// Ramen & Deuren Voordeel: pvc-ramen, pvc-ramen met aluminium buitenkant, schuifdeuren, terrasdeuren en voordeuren.
// Gamma = wat de fabriek (partner Tali Group) echt maakt: Duits ontwikkelde pvc-profielsystemen 76 en 88 mm,
// hybride pvc/alu, hef-schuifdeuren, balkondeuren en voordeuren. Geen hout en geen volledig aluminium.
// De leverancier en het profielmerk worden nergens op de site genoemd (regel van de eigenaar).
// Foto's = beelden van de fabriek (productdoorsneden, sfeer, productie), geen eigen realisaties.
// Beelden met "sfeerbeeld" zijn illustraties van de leverancier (vermoedelijk AI), geen echte gebouwen van ons.
// Er is GEEN fysieke showroom (eigenaar, 28 nov): nergens een showroom of bezoek beloven.
// Geen verzonnen prijzen, garanties, certificaten of referenties. Geen streepjes als scheidingsteken in teksten.
// Eigen startpagina en productpagina's (eigenaar: "veel beter, meer foto's, meer aanbod, professioneler"):
// home(), servicesIndex() en servicePage() hieronder + ramen-en-deurenvoordeel.css. B2B staat sterk in beeld (eigenaar, 28 nov).
// Ronde 28 nov avond (eigenaar: "saai, verkoopt zichzelf niet, 3D, oud raam eruit nieuw erin, beweging, ramen en deuren apart"):
// bewegende hero, ramen en deuren als aparte blokken, scrollscène, 3D-ring, kleurkiezer, tellers, fotobanden.

const ICON = {
  check: '<path d="M4 12.5l5 5L20 6.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  drag: '<path d="M8 9l-4 3 4 3M16 9l4 3-4 3M4 12h16"/>',
};
const icon = (n, s = 20) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;
const isRender = (src) => /^rdv-(profiel|76-|alu|deur-|schuif-|balkondeur)/.test(src);
// Ramen en deuren apart (eigenaar, 28 nov): schuifpuien horen bij ramen, balkon- en terrasdeuren bij deuren.
const CATS = [["ramen", "Ramen en schuifpuien"], ["deuren", "Deuren"], ["dienst", "Plaatsing"]];
const catLabel = (k) => (CATS.find(([c]) => c === k) || [, ""])[1];
const SEGMENTS = [["aannemers", "Aannemers"], ["projectontwikkelaars", "Projectontwikkelaars"], ["vastgoedinvesteerders", "Vastgoedinvesteerders"], ["vastgoedbeheerders-syndici", "Syndici en beheerders"], ["architecten", "Architecten"]];

const card = (s, e) => `<a class="rd-item rd-r rd-tilt" href="/diensten/${s.slug}"><div class="rd-item-img${isRender(s.image) ? " render" : ""}"><img src="/img/${s.image}" alt="${e(s.imageAlt || s.title)}" loading="lazy" decoding="async"></div><div class="rd-item-txt"><h3>${e(s.title)}</h3><p>${e(s.short)}</p><span class="rd-link">Meer info ${icon("arrow", 16)}</span></div></a>`;
const callbar = (b, e, q = "") => `<div class="rd-callbar"><a href="tel:${b.phone}">${icon("phone", 18)} Bellen</a><a class="go" href="/offerte${q}">Gratis opmeting</a></div>`;

// Zet "rd-js" op <html> zodat animaties alleen verbergen wat JavaScript ook weer toont.
const JSFLAG = `<script>document.documentElement.classList.add("rd-js")</script>`;

// Alle beweging in één klein script: onthullen bij scrollen, tellers, hero-wissel, scrollscène, 3D-ring,
// kleurkiezer, kantelende kaarten en klikbare productbeelden. Respecteert "minder beweging".
const SCRIPT = `<script>(function(){
var d=document,R=matchMedia("(prefers-reduced-motion: reduce)").matches,cl=function(v){return v<0?0:v>1?1:v};
var io="IntersectionObserver" in window?new IntersectionObserver(function(es){es.forEach(function(x){if(x.isIntersecting){x.target.classList.add("in");io.unobserve(x.target)}})},{threshold:.12,rootMargin:"0px 0px -40px 0px"}):null;
d.querySelectorAll(".rd-r").forEach(function(el){io?io.observe(el):el.classList.add("in")});
d.querySelectorAll("[data-count]").forEach(function(el){var go=function(){var t=parseFloat(el.dataset.count),dec=(el.dataset.count.split(".")[1]||"").length,s=performance.now();(function f(n){var k=R?1:cl((n-s)/1500);el.textContent=(t*(1-Math.pow(1-k,3))).toFixed(dec).replace(".",",");if(k<1)requestAnimationFrame(f)})(s)};if(!io)return go();var o=new IntersectionObserver(function(es){if(es[0].isIntersecting){o.disconnect();go()}});o.observe(el)});
var sl=d.querySelectorAll(".rd-x-slide"),si=0;if(sl.length>1&&!R)setInterval(function(){sl[si].classList.remove("on");si=(si+1)%sl.length;sl[si].classList.add("on")},5200);
var sc=d.querySelector(".rd-scene");if(sc){var stp=sc.querySelectorAll(".rd-scene-steps li"),seg=function(p,a,b){return cl((p-a)/(b-a))};var up=function(){var r=sc.getBoundingClientRect(),h=sc.offsetHeight-innerHeight,p=R?1:cl(-r.top/(h>0?h:1)),s=sc.style;s.setProperty("--b",seg(p,0,.1));s.setProperty("--o",seg(p,.14,.4));s.setProperty("--n",seg(p,.44,.7));s.setProperty("--s",seg(p,.72,.84));s.setProperty("--r",seg(p,.86,.96));var k=p<.14?0:p<.42?1:p<.71?2:p<.85?3:4;stp.forEach(function(li,j){li.classList.toggle("on",j===k)})};addEventListener("scroll",up,{passive:true});addEventListener("resize",up);up()}
var rg=d.querySelector(".rd-ring");if(rg){var it=rg.querySelectorAll(".rd-ring-item"),n=it.length,a=0,rad=300,dn=null,lx=0,mv=0,vel=0,box=rg.parentNode;var lay=function(){var w=box.offsetWidth,sz=Math.max(130,Math.min(220,w*.36));rad=Math.round(sz/2/Math.tan(Math.PI/n))+24;it.forEach(function(el,j){el.style.width=sz+"px";el.style.marginLeft=(-sz/2)+"px";el.style.transform="rotateY("+(j*360/n)+"deg) translateZ("+rad+"px)"})};lay();addEventListener("resize",lay);
box.addEventListener("pointerdown",function(ev){dn=ev.clientX;lx=ev.clientX;mv=0});addEventListener("pointermove",function(ev){if(dn===null)return;var dx=ev.clientX-lx;lx=ev.clientX;mv+=Math.abs(dx);a+=dx*.35;vel=dx*.02});addEventListener("pointerup",function(){dn=null});
box.addEventListener("click",function(ev){if(mv>6){ev.preventDefault();mv=0}},true);
(function spin(){if(dn===null){a+=(R?0:.11)+vel;vel*=.94}rg.style.transform="translateZ("+(-rad)+"px) rotateY("+a+"deg)";requestAnimationFrame(spin)})()}
var cp=d.querySelector(".rd-picker");if(cp){var big=cp.querySelector(".rd-picker-img img"),nm=cp.querySelector(".rd-picker-name"),bs=cp.querySelectorAll("button"),ci=0,auto=!R;var set=function(j){bs.forEach(function(x,k){x.classList.toggle("on",k===j);x.setAttribute("aria-pressed",k===j)});big.classList.add("fade");setTimeout(function(){big.src=bs[j].dataset.src;nm.textContent=bs[j].dataset.name;big.classList.remove("fade")},200);ci=j};bs.forEach(function(x,j){x.addEventListener("click",function(){auto=false;set(j)})});setInterval(function(){if(auto)set((ci+1)%bs.length)},2600)}
if(!R&&matchMedia("(hover:hover)").matches)d.querySelectorAll(".rd-tilt").forEach(function(c){c.addEventListener("pointermove",function(ev){var r=c.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width-.5,y=(ev.clientY-r.top)/r.height-.5;c.style.transform="perspective(800px) rotateY("+(x*8)+"deg) rotateX("+(-y*8)+"deg) translateY(-4px)"});c.addEventListener("pointerleave",function(){c.style.transform=""})});
var pm=d.querySelector(".rd-prod-main img");if(pm)d.querySelectorAll(".rd-variants figure").forEach(function(f){f.tabIndex=0;var go=function(){var im=f.querySelector("img");pm.src=im.src;pm.alt=im.alt;pm.parentNode.classList.toggle("render",f.classList.contains("render"));d.querySelectorAll(".rd-variants figure").forEach(function(g){g.classList.toggle("on",g===f)});pm.parentNode.scrollIntoView({behavior:R?"auto":"smooth",block:"center"})};f.addEventListener("click",go);f.addEventListener("keydown",function(ev){if(ev.key==="Enter")go()})});
var px=d.querySelectorAll("[data-par]");if(px.length&&!R){var pu=function(){px.forEach(function(el){var r=el.getBoundingClientRect();el.style.transform="translateY("+((r.top+r.height/2-innerHeight/2)*-parseFloat(el.dataset.par))+"px)"})};addEventListener("scroll",pu,{passive:true});pu()}
})();</script>`;

// Scène "oud raam eruit, nieuw erin": getekend in SVG, bewogen door scrollen (CSS-variabelen --o, --n, --s, --r).
const WALL = `<svg class="rd-wall" viewBox="0 0 800 560" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><pattern id="rdBrick" width="64" height="28" patternUnits="userSpaceOnUse"><rect width="64" height="28" fill="#a9583f"/><rect x="2" y="2" width="28" height="10" fill="#b6644a"/><rect x="34" y="16" width="28" height="10" fill="#9c4f39"/><path d="M0 13.5h64M0 27.5h64M16 0v13.5M48 13.5v14" stroke="#e3d6c8" stroke-width="2.5"/></pattern><linearGradient id="rdRoom" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16242a"/><stop offset="1" stop-color="#2d4249"/></linearGradient><radialGradient id="rdLamp" cx=".5" cy=".25" r=".6"><stop offset="0" stop-color="#f3c777" stop-opacity=".55"/><stop offset="1" stop-color="#f3c777" stop-opacity="0"/></radialGradient></defs><rect width="800" height="560" fill="url(#rdBrick)"/><rect x="232" y="92" width="336" height="376" fill="url(#rdRoom)"/><rect x="232" y="92" width="336" height="376" fill="url(#rdLamp)"/><path d="M232 92h336l-16 16H248z" fill="#000" opacity=".28"/><rect x="216" y="466" width="368" height="20" rx="2" fill="#d9d1c6"/><rect x="216" y="484" width="368" height="6" fill="#000" opacity=".2"/></svg>`;
const OLD = `<svg viewBox="0 0 336 376" aria-hidden="true"><rect width="336" height="376" fill="#e4d7b8"/><rect x="2" y="2" width="332" height="372" fill="none" stroke="#c9b88f" stroke-width="4"/><rect x="20" y="20" width="296" height="336" fill="#9fb2b4"/><rect x="20" y="20" width="296" height="336" fill="#fff" opacity=".18"/><rect x="160" y="20" width="16" height="336" fill="#e4d7b8"/><rect x="20" y="150" width="296" height="14" fill="#e4d7b8"/><g fill="#fff" opacity=".55"><circle cx="48" cy="330" r="4"/><circle cx="70" cy="338" r="3"/><circle cx="96" cy="326" r="5"/><circle cx="128" cy="340" r="3"/><circle cx="210" cy="334" r="4"/><circle cx="246" cy="342" r="3"/><circle cx="282" cy="328" r="5"/><circle cx="300" cy="340" r="3"/><circle cx="60" cy="312" r="2"/><circle cx="230" cy="316" r="2"/></g><path d="M200 40l18 34-10 22 22 40" fill="none" stroke="#fff" stroke-width="2" opacity=".8"/><g fill="#8f7c55" opacity=".6"><rect x="6" y="90" width="8" height="18" rx="3"/><rect x="322" y="230" width="8" height="24" rx="3"/><rect x="120" y="360" width="30" height="8" rx="3"/></g></svg>`;
const NEW = `<svg viewBox="0 0 336 376" aria-hidden="true"><defs><linearGradient id="rdGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fc3d6"/><stop offset=".55" stop-color="#3f7f97"/><stop offset="1" stop-color="#21495a"/></linearGradient></defs><rect width="336" height="376" rx="2" fill="#2f3539"/><rect x="16" y="16" width="304" height="344" fill="#3a4146"/><rect x="28" y="28" width="280" height="320" fill="url(#rdGlass)"/><rect class="rd-shine" x="-120" y="0" width="70" height="420" fill="#fff" opacity=".28" transform="skewX(-18)"/><g stroke="#cfe6ee" stroke-width="2" opacity=".7"><path d="M31 31h274v314H31z" fill="none"/></g><rect x="288" y="170" width="8" height="40" rx="4" fill="#c7ccd0"/><rect x="28" y="28" width="280" height="320" fill="none" stroke="#2f3539" stroke-width="2"/></svg>`;

const scene = (e) => `<section class="rd-scene" aria-label="Zo vervangen we uw ramen">
<div class="rd-scene-sticky"><div class="wrap rd-scene-in">
<div class="rd-stage">${WALL}
<div class="rd-heat" aria-hidden="true"><span></span><span></span><span></span></div>
<div class="rd-win rd-old">${OLD}</div><div class="rd-win rd-new">${NEW}</div><div class="rd-seal" aria-hidden="true"></div>
<span class="rd-badge bad b1">Enkel glas</span><span class="rd-badge bad b2">Tocht</span><span class="rd-badge bad b3">Condens</span>
<span class="rd-badge good g1">Driedubbel glas mogelijk</span><span class="rd-badge good g2">Luchtdicht aangesloten</span><span class="rd-badge good g3">Op maat uit de fabriek</span>
</div>
<div class="rd-scene-txt"><p class="eyebrow">Scroll en kijk mee</p><h2>Oud raam eruit, nieuw raam erin</h2>
<ol class="rd-scene-steps"><li class="on"><b>Uw oude raam</b><span>Tocht, condens en warmte die naar buiten lekt.</span></li><li><b>Eruit</b><span>We nemen het oude raam netjes weg.</span></li><li><b>Nieuw raam erin</b><span>Op maat gemaakt in de fabriek, precies volgens de opmeting.</span></li><li><b>Luchtdicht afgewerkt</b><span>Aansluitingen binnen en buiten netjes dicht.</span></li><li><b>Klaar</b><span>Meer comfort, minder lawaai en een strakke gevel.</span></li></ol>
<a class="button" href="/offerte">Gratis opmeting aanvragen</a></div>
</div></div></section>`;

// Startpagina: beweging en beeld eerst. Hero met wisselende foto's, ramen en deuren apart, scrollscène, 3D-ring,
// kleurkiezer, cijfers, fotobanden, waarom voordeliger, bouwpartners, vergelijking, werkwijze, vragen.
function home(b, h) {
  const e = h.esc, p = b.photos, sv = b.showroom;
  const slides = ["rdv-sfeer-woning-wit.webp", "rdv-sfeer-villa-avond.webp", "rdv-schuifpui-villa.webp", "rdv-sfeer-voordeur.webp"];
  const ramen = b.services.filter((s) => s.cat === "ramen"), deuren = b.services.filter((s) => s.cat === "deuren");
  const ringItems = b.services.filter((s) => s.cat !== "dienst");
  const half = (id, title, list, img, cta) => `<div class="rd-half" id="${id}"><div class="rd-half-bg" style="background-image:url(/img/${img})" data-par=".06"></div><div class="rd-half-in rd-r"><p class="rd-half-count">${list.length} producten</p><h2>${title}</h2><ul>${list.map((s) => `<li><a href="/diensten/${s.slug}">${e(s.title)} ${icon("arrow", 16)}</a></li>`).join("")}</ul><a class="button rd-light" href="/diensten#${id.replace("rd-", "")}">${cta}</a></div></div>`;
  const row = (list) => list.map((x) => `<a href="/${b.galleryPath}"><img src="/img/${x.src}" alt="${e(x.alt)}" loading="lazy" decoding="async"><span>${e(x.alt.split(": ")[0])}</span></a>`).join("");
  const rowA = p.slice(0, 10), rowB = p.slice(9).concat(p.slice(0, 2));
  return `${JSFLAG}
<section class="rd-x"><div class="rd-x-slides" aria-hidden="true">${slides.map((s, i) => `<div class="rd-x-slide${i === 0 ? " on" : ""}" style="background-image:url(/img/${s})"></div>`).join("")}</div><div class="rd-x-shade"></div>
<div class="wrap rd-x-in"><p class="rd-x-kicker">${e(b.eyebrow)}</p><h1 class="rd-x-title"><span>Kwaliteit aan</span><span>een voordelige</span><span>prijs.</span></h1>
<p class="rd-x-lead">Ramen en deuren op maat, rechtstreeks uit de fabriek en zonder tussenhandel. Voor uw woning en voor bouwprojecten.</p>
<div class="rd-x-ctas"><a class="button rd-big" href="/offerte">${e(sv.cta)}</a><a class="rd-x-ghost" href="/bedrijven">Ik ben professional ${icon("arrow", 18)}</a></div>
<div class="rd-x-pick"><a href="#rd-ramen">Ramen</a><a href="#rd-deuren">Deuren</a><a href="/diensten/schuifdeuren">Schuifpuien</a><a href="#rd-kleur">Kleuren</a></div></div>
<a class="rd-x-scroll" href="#rd-ramen" aria-label="Naar beneden"><span></span></a></section>
<section class="rd-split">${half("rd-ramen", "Ramen<br>en schuifpuien", ramen, "rdv-sfeer-woning-wit.webp", "Alle ramen")}${half("rd-deuren", "Deuren", deuren, "rdv-sfeer-voordeur.webp", "Alle deuren")}</section>
<section class="rd-facts"><div class="wrap rd-facts-in">
<div class="rd-r"><b><span data-count="76">76</span><small>mm</small></b><span>Veelzijdig profiel, ideaal bij renovatie</span></div>
<div class="rd-r"><b><span data-count="88">88</span><small>mm</small></b><span>Zeven kamers, tot passiefniveau</span></div>
<div class="rd-r"><b><span data-count="6.50">6,50</span><small>m</small></b><span>Breedte van een hef-schuifdeur</span></div>
<div class="rd-r"><b><span data-count="${b.colours.length}">${b.colours.length}</span><small>kleuren</small></b><span>In beeld, en nog meer op aanvraag</span></div>
</div></section>
${scene(e)}
<section class="rd-ring-sec"><div class="wrap"><div class="rd-head rd-r"><div><p class="eyebrow">Ons gamma in 3D</p><h2>Draai door onze profielen</h2><p class="rd-sub">Sleep om te draaien, klik op een profiel voor alle details.</p></div><span class="rd-drag">${icon("drag", 22)} Sleep</span></div></div>
<div class="rd-ring-box"><div class="rd-ring">${ringItems.map((s) => `<a class="rd-ring-item" href="/diensten/${s.slug}"><img src="/img/${s.image}" alt="${e(s.imageAlt || s.title)}" loading="lazy" decoding="async" draggable="false"><span>${e(s.title)}</span></a>`).join("")}</div></div></section>
<section class="section rd-picker-sec" id="rd-kleur"><div class="wrap rd-picker"><div class="rd-picker-img rd-r"><img src="/img/${b.colours[0][1]}" alt="Profiel in kleur" decoding="async"></div>
<div class="rd-r"><p class="eyebrow">Kies uw kleur</p><h2>Uw raam, <span class="rd-picker-name">${e(b.colours[0][0])}</span></h2><p class="rd-sub">Wit, houtnerf, effen of metallic. Buiten in kleur en binnen wit, of aan beide zijden in kleur. Klik op een kleur.</p>
<div class="rd-picker-btns">${b.colours.map(([name, src], i) => `<button type="button" class="${i === 0 ? "on" : ""}" aria-pressed="${i === 0}" data-src="/img/${src}" data-name="${e(name)}"><img src="/img/${src}" alt="" loading="lazy" decoding="async"><span>${e(name)}</span></button>`).join("")}</div>
<p class="note">Kleuren op een scherm wijken af van de werkelijkheid; de definitieve kleur kiest u bij de offerte.</p></div></div></section>
<section class="rd-marquee" aria-label="Ramen en deuren in beeld"><div class="rd-mq"><div class="rd-mq-track">${row(rowA)}${row(rowA)}</div></div><div class="rd-mq rev"><div class="rd-mq-track">${row(rowB)}${row(rowB)}</div></div><p class="wrap"><a class="rd-link" href="/${b.galleryPath}">Alle beelden bekijken ${icon("arrow", 16)}</a></p></section>
<section class="section rd-why"><div class="wrap"><p class="eyebrow">Kwaliteit aan een voordelige prijs</p><h2>Waarom voordeliger?</h2><div class="rd-why-grid">${b.cheaper.map(([t, d], i) => `<div class="rd-r rd-tilt"><span>${String(i + 1).padStart(2, "0")}</span><h3>${e(t)}</h3><p>${e(d)}</p></div>`).join("")}</div></div></section>
<section class="rd-b2b"><div class="rd-b2b-bg" style="background-image:url(/img/rdv-sfeer-kantoorgebouw.webp)" data-par=".08"></div><div class="wrap rd-b2b-in rd-r">
<div><p class="eyebrow">Voor bouwpartners</p><h2>U bouwt.<br>Wij leveren de ramen en deuren.</h2><p>${e(b.b2bText)}</p>
<ul class="rd-checks">${b.b2bWhy.map((w) => `<li>${icon("check", 18)}${e(w)}</li>`).join("")}</ul><p style="margin-top:22px"><a class="button rd-light" href="/offerte">Project bespreken</a></p></div>
<div class="rd-segs">${SEGMENTS.map(([slug, label]) => `<a href="/bedrijven/${slug}">${e(label)} ${icon("arrow", 15)}</a>`).join("")}</div></div></section>
<section class="section rd-compare"><div class="wrap rd-r"><p class="eyebrow">Vergelijk</p><h2>Welk raam past bij uw woning?</h2><p class="lead">Drie profielsystemen naast elkaar. Twijfelt u, dan adviseren we bij de gratis opmeting.</p>
<div class="rd-table-wrap" tabindex="0" role="region" aria-label="Vergelijking van de profielsystemen"><table class="rd-table"><thead><tr><th scope="col"><span class="rd-sr">Kenmerk</span></th>${b.compare.cols.map((c) => `<th scope="col">${e(c)}</th>`).join("")}</tr></thead>
<tbody>${b.compare.rows.map(([label, ...vals]) => `<tr><th scope="row">${e(label)}</th>${vals.map((v) => `<td>${e(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
<p class="note">Waarden volgens de systeemfiches van de profielfabrikant.</p></div></section>
<section class="rd-measure"><div class="wrap"><div class="rd-measure-head rd-r"><div><p class="eyebrow">${e(sv.designKicker)}</p><h2>${e(sv.designTitle)}</h2><p>${e(sv.designText)}</p></div><a class="button rd-light" href="/offerte">${e(sv.cta)}</a></div>
<ol class="rd-steps">${b.steps.map(([t, d], i) => `<li class="rd-r"><span>${i + 1}</span><b>${e(t)}</b><p>${e(d)}</p></li>`).join("")}</ol></div></section>
<section class="section alt"><div class="wrap prose"><p class="eyebrow">Veelgestelde vragen</p><h2>Goed om te weten</h2>${h.faqBlock(b.faq)}</div></section>${h.cta(b, sv.ctaTitle)}${callbar(b, e)}${SCRIPT}`;
}

// Overzicht /diensten: ramen en deuren als twee aparte blokken met eigen beeld (ankers #ramen en #deuren).
function servicesIndex(b, h) {
  const e = h.esc;
  const block = (k, label, img, text) => { const list = b.services.filter((s) => s.cat === k); return list.length ? `<section class="rd-cathero" id="${k}"><div class="rd-cathero-bg" style="background-image:url(/img/${img})" data-par=".06"></div><div class="wrap rd-r"><p class="eyebrow">${list.length} ${list.length > 1 ? "producten" : "dienst"}</p><h2>${e(label)}</h2><p>${e(text)}</p></div></section><section class="section"><div class="wrap"><div class="rd-range">${list.map((s) => card(s, e)).join("")}</div></div></section>` : ""; };
  return `${JSFLAG}${h.crumbs([[null, b.servicesLabel]])}
<section class="rd-prod"><div class="wrap" style="padding-top:34px;padding-bottom:40px"><p class="eyebrow">Ons gamma</p><h1>${e(b.servicesHeading)}</h1><p class="lead" style="max-width:760px">${e(b.intro)}</p><div class="rd-x-pick dark"><a href="#ramen">Ramen en schuifpuien</a><a href="#deuren">Deuren</a><a href="#dienst">Plaatsing</a></div></div></section>
${block("ramen", "Ramen en schuifpuien", "rdv-sfeer-woning-wit.webp", "PVC-ramen in 76 en 88 mm, ramen met aluminium buitenkant en grote hef-schuifdeuren.")}
${block("deuren", "Deuren", "rdv-sfeer-voordeur.webp", "Voordeuren in pvc of met aluminium buitenkant, en balkon- en terrasdeuren in hetzelfde systeem als uw ramen.")}
${block("dienst", "Plaatsing", "rdv-productie.webp", "Plaatsing afgestemd op uw aannemer, isolatie en afwerking.")}
<section class="section"><div class="wrap"><div class="rd-aside"><p class="eyebrow">Twijfelt u tussen 76 mm, 88 mm of aluminium buitenkant?</p><h3>Bekijk de vergelijking of vraag gratis advies</h3><p><a class="rd-link" href="/kennisbank/76-of-88-mm-pvc-ramen">76 of 88 mm ${icon("arrow", 16)}</a> &nbsp; <a class="rd-link" href="/kennisbank/pvc-of-aluminium-ramen">PVC of aluminium ${icon("arrow", 16)}</a></p><a class="button" href="/offerte">Gratis opmeting aanvragen</a></div></div></section>${h.cta(b)}${callbar(b, e)}${SCRIPT}`;
}

// Productpagina: groot beeld (klik een uitvoering om het te wisselen), kenmerken, uitleg, vragen, verwante producten.
function servicePage(b, s, h) {
  const e = h.esc;
  const related = [...b.services.filter((x) => x.cat === s.cat && x.slug !== s.slug), ...b.services.filter((x) => x.cat !== s.cat && x.cat !== "dienst")].slice(0, 3);
  const pics = s.gallery || [];
  return `${JSFLAG}${h.crumbs([["/diensten", b.servicesLabel], [null, s.title]])}
<section class="rd-prod"><div class="wrap rd-prod-in">
<div><div class="rd-prod-main${isRender(s.image) ? " render" : ""}"><img src="/img/${s.image}" alt="${e(s.imageAlt || s.title)}" fetchpriority="high"></div>${pics.length ? `<p class="rd-hint">Klik op een uitvoering hieronder om ze hier groot te zien.</p>` : ""}</div>
<div class="rd-prod-txt"><p class="eyebrow">${e(catLabel(s.cat))}</p><h1>${e(s.h1 || s.title)}</h1><p class="lead">${e(s.short)}</p>
${s.specs ? `<table class="rd-specs"><tbody>${s.specs.map(([k, v]) => `<tr><th scope="row">${e(k)}</th><td>${e(v)}</td></tr>`).join("")}</tbody></table>` : ""}
<div class="rd-prod-ctas"><a class="button" href="/offerte?dienst=${s.slug}">Gratis opmeting en offerte</a><a class="rd-link" href="tel:${b.phone}">${icon("phone", 16)} ${e(b.phoneLabel)}</a></div>
<ul class="rd-trust">${b.usps.map((u) => `<li>${icon("check", 16)}${e(u)}</li>`).join("")}</ul></div></div></section>
${pics.length ? `<section class="section rd-variants-sec"><div class="wrap"><p class="eyebrow">In beeld</p><h2>Uitvoeringen en kleuren</h2><div class="rd-variants">${pics.map(([src, cap]) => `<figure class="rd-r ${isRender(src) ? "render" : "photo"}"><img src="/img/${src}" alt="${e(cap)}" loading="lazy" decoding="async"><figcaption>${e(cap)}</figcaption></figure>`).join("")}</div><p class="note">Beelden ter illustratie van het gamma.</p></div></section>` : ""}
<section class="section"><div class="wrap rd-prod-body"><div class="prose">${s.body.map((t) => `<p>${e(t)}</p>`).join("")}<h2>${e(b.includesHeading)}</h2><ul>${s.includes.map((i) => `<li>${e(i)}</li>`).join("")}</ul></div>
<aside class="rd-aside"><p class="eyebrow">Voor bouwpartners</p><h3>Een project met meerdere woningen?</h3><p>We maken een offerte op plan en aantallen, en leveren per woning, per bouwlaag of per fase. De technische fiche van dit product krijgt u op aanvraag.</p><p><a class="rd-link" href="/offerte?dienst=${s.slug}">Technische fiche aanvragen ${icon("arrow", 16)}</a></p><a class="rd-link" href="/bedrijven">Samenwerken ${icon("arrow", 16)}</a></aside></div></section>
${s.faq ? `<section class="section alt"><div class="wrap prose"><h2>Vragen over ${e(s.title.toLowerCase())}</h2>${h.faqBlock(s.faq)}</div></section>` : ""}
<section class="section"><div class="wrap"><div class="rd-head"><div><p class="eyebrow">Ook interessant</p><h2>Meer uit ons gamma</h2></div><a class="rd-link" href="/diensten">Alle producten ${icon("arrow", 16)}</a></div><div class="rd-range">${related.map((x) => card(x, e)).join("")}</div></div></section>${h.cta(b)}${callbar(b, e, "?dienst=" + s.slug)}${SCRIPT}`;
}

export default {
  home, servicePage, servicesIndex, css: "brands/ramen-en-deurenvoordeel.css",
  icon: "raam", wordmark: ["Ramen & Deuren","Voordeel"], id: "ramen-en-deurenvoordeel", name: "Ramen & Deuren Voordeel", domain: "ramen-en-deurenvoordeel.be", mark: "R", short: "Ramen en deuren",
  tagline: "Kwaliteit aan een voordelige prijs.", color: "#0f6f7c", tint: "#e6f2f3", live: true,
  logoStyle: "modern",
  phone: "+32470987076", phoneLabel: "0470 98 70 76", email: "info@ramen-en-deurenvoordeel.be",
  description: "Ramen & Deuren Voordeel levert pvc-ramen, ramen met aluminium buitenkant, schuifdeuren, terrasdeuren en voordeuren rechtstreeks uit de fabriek, voor bouwpartners en particulieren.",
  homeTitle: "PVC-ramen, schuifdeuren en voordeuren rechtstreeks uit de fabriek | Ramen & Deuren Voordeel",
  homeDescription: "PVC-ramen in 76 en 88 mm, ramen met aluminium buitenkant, hef-schuifdeuren, terrasdeuren en voordeuren rechtstreeks uit de fabriek. Voor aannemers, ontwikkelaars en particulieren. Gratis opmeting.",
  eyebrow: "Ramen · schuifdeuren · voordeuren", h1: "Ramen en deuren rechtstreeks uit de fabriek",
  intro: "PVC-ramen, ramen met een aluminium buitenkant, grote schuifdeuren en voordeuren, op maat gemaakt in de fabriek en zonder tussenhandel geleverd. Voor bouwprojecten en voor uw eigen woning: kwaliteit aan een voordelige prijs.",
  usps: ["Rechtstreeks uit de fabriek", "Gratis opmeting en advies", "Op maat gemaakt", "Voor bouwpartners én particulieren"],
  showroom: {
    cta: "Gratis opmeting aanvragen",
    designKicker: "Gratis en vrijblijvend", designTitle: "Opmeting en offerte op maat",
    designText: "We meten uw ramen en deuren op, bij u thuis of op de werf, en bespreken welk profiel, welke kleur en welke beglazing passen. U krijgt een duidelijke offerte, zonder verplichting.",
    ctaTitle: "Nieuwe ramen of deuren nodig?",
  },
  steps: [
    ["Aanvraag", "U vertelt welke ramen of deuren u zoekt, met foto's of plannen als u die hebt."],
    ["Opmeting en advies", "We meten op en bespreken profiel, kleur, beglazing en sluiting."],
    ["Offerte", "U krijgt een duidelijke offerte per raam en deur, zonder verplichting."],
    ["Productie op maat", "Na uw akkoord worden uw ramen en deuren op maat gemaakt in de fabriek."],
    ["Levering en plaatsing", "Levering en plaatsing volgens de afgesproken planning."],
  ],
  quickChoices: [["Ramen", "/diensten/pvc-ramen-76", "rdv-76-wit.webp"], ["Schuifdeuren", "/diensten/schuifdeuren", "rdv-schuif-76-wit.webp"], ["Voordeuren", "/diensten/voordeuren", "rdv-deur-76-paneel.webp"], ["Voor bedrijven", "/bedrijven", "rdv-sfeer-rijwoningen.webp"]],
  compare: {
    cols: ["PVC 76 mm", "PVC 88 mm", "PVC + aluminium"],
    rows: [
      ["Bouwdiepte", "76 mm", "88 mm", "76 mm"],
      ["Kamers", "5", "7", "Meerkamerkern in pvc"],
      ["Dichting", "Aanslag- of middendichting", "Middendichting", "Op aanvraag"],
      ["Isolatie", "Goed", "Tot passiefhuisniveau (Uf 0,95)", "Goed"],
      ["Buitenkant", "PVC in kleur of houtnerf", "PVC in kleur of houtnerf", "Aluminium in kleur"],
      ["Ideaal voor", "Renovatie", "Nieuwbouw en zeer zuinige woningen", "Strakke, moderne gevel"],
    ],
  },
  // Waarom voordeliger (idee uit onderzoek van Belgische ramensites, 28 nov). Alleen wat waar is: geen prijzen of percentages.
  cheaper: [
    ["Rechtstreeks uit de fabriek", "Er zit geen tussenhandel tussen de fabriek en u. Wat een tussenpersoon zou verdienen, zit niet in uw prijs."],
    ["Een beperkt, beproefd gamma", "We werken met enkele vaste profielsystemen. Dat houdt de productie efficiënt en de prijs scherp, zonder in te leveren op kwaliteit."],
    ["Een duidelijke offerte", "Per raam en per deur, met maat, type, kleur en glas. U ziet precies wat u betaalt."],
    ["Ook voor grote aantallen", "Voor projecten met meerdere woningen rekenen we per eenheid, per bouwlaag of per fase."],
  ],
  colours: [["Wit", "rdv-76-wit.webp"], ["Agaatgrijs", "rdv-76-agaatgrijs.webp"], ["Noten", "rdv-profiel-76.webp"], ["Golden oak", "rdv-profiel-schuif.webp"], ["Brons metallic", "rdv-76-brons.webp"], ["Titanium metallic", "rdv-76-titanium.webp"], ["IJzer metallic", "rdv-76-ijzer.webp"], ["Zilver metallic", "rdv-76-zilver.webp"], ["Blauwgrijs", "rdv-76-donkerblauw.webp"], ["Donkerrood", "rdv-schuif-76-rood.webp"], ["Antraciet aluminium", "rdv-profiel-alu.webp"], ["Terracotta aluminium", "rdv-alu-vlak-terracotta.webp"]],
  servicesLabel: "Ramen en deuren",
  servicesHeading: "Ons gamma ramen en deuren",
  includesHeading: "Wat u krijgt",
  privateHeading: "Uw woning comfortabeler en zuiniger", privateText: "Oude ramen laten warmte, tocht en lawaai door. Wij bekijken welke ramen bij uw woning passen, wat ze opleveren en hoe we ze netjes plaatsen met minimale hinder.",
  b2bHeading: "Ramen en deuren voor aannemers en ontwikkelaars", b2bText: "Voor renovatie- en nieuwbouwprojecten leveren we ramen en deuren rechtstreeks uit de fabriek, per woning, per bouwlaag of per fase, met één aanspreekpunt en duidelijke afspraken.",
  b2bWhy: ["Rechtstreeks uit de fabriek, zonder tussenhandel", "Offerte op plan en aantallen", "Eén profielsysteem over het hele project", "Eén vast aanspreekpunt"],
  regionIntro: (r) => `Ramen & Deuren Voordeel levert pvc-ramen, schuifdeuren en voordeuren in ${r.name}, onder meer in ${r.towns.slice(0, 5).join(", ")}.`,
  b2bRegion: (r) => `Bent u aannemer, projectontwikkelaar of beheerder in ${r.name}? We leveren ramen en deuren per project, ook in fases, en stemmen af met uw werfplanning.`,
  galleryLabel: "In beeld", galleryPath: "in-beeld", galleryHeading: "Ramen en deuren in beeld",
  galleryIntro: "Een greep uit het gamma: pvc-ramen, ramen met aluminium buitenkant, schuifdeuren en voordeuren, en een blik op de productie in de fabriek. Dit zijn beelden van het gamma en sfeerbeelden, geen werven van ons.",
  galleryDescription: "Beelden van pvc-ramen, schuifdeuren en voordeuren uit het gamma van Ramen & Deuren Voordeel.",
  storyLine: "Benieuwd wat dit voor uw woning of project betekent? We meten gratis op en maken een voorstel op maat.",
  // Volgorde telt in home(): 0 = hero, 1 tot 8 = fotomozaïek. Alle foto's staan op /in-beeld.
  photos: [
    { src: "rdv-sfeer-woning-wit.webp", alt: "Witte woning: grote ramen en een glazen terrasgevel (sfeerbeeld)" },
    { src: "rdv-sfeer-villa-avond.webp", alt: "Villa bij avond: raampartijen en terrasdeuren over twee verdiepingen (sfeerbeeld)" },
    { src: "rdv-schuifpui-villa.webp", alt: "Hef-schuifdeuren: grote glaspartijen naar tuin en terras" },
    { src: "rdv-sfeer-voordeur.webp", alt: "Voordeur met zijlicht: strak paneel in antraciet (sfeerbeeld)" },
    { src: "rdv-woning-glas.webp", alt: "Moderne woning: grote ramen en glazen gevel in antraciet" },
    { src: "rdv-terras-schuifpui.webp", alt: "Schuifpui op het terras: binnen en buiten lopen in elkaar over" },
    { src: "rdv-sfeer-rijwoningen.webp", alt: "Nieuwbouwproject: rij woningen met ramen in antraciet (sfeerbeeld)" },
    { src: "rdv-voordeur.webp", alt: "Voordeur in antraciet: met glasstrook en grote trekker" },
    { src: "rdv-woning-terras.webp", alt: "Zuinige nieuwbouw: grote ramen met veel licht en een vlotte overgang naar buiten" },
    { src: "rdv-woning-gevel.webp", alt: "Woning met gevelbekleding: raampartijen over drie verdiepingen" },
    { src: "rdv-sfeer-kantoorgebouw.webp", alt: "Kantoorgebouw: grote glasgevel voor bedrijfspanden (sfeerbeeld)" },
    { src: "rdv-woning-wit.webp", alt: "Witte gezinswoning: pvc-ramen in een frisse gevel" },
    { src: "rdv-voordeur-zijlicht.webp", alt: "Voordeur met zijlichten: helder inkomportaal in antraciet en wit" },
    { src: "rdv-ramen-binnen.webp", alt: "Strak in antraciet: ramen en deuren met slanke profielen" },
    { src: "rdv-voordeur-paneel.webp", alt: "Voordeur met zijlicht: strak paneel in antraciet" },
    { src: "rdv-sfeer-winkelpand.webp", alt: "Winkelpand: grote glaspartijen op de verdieping (sfeerbeeld)" },
    { src: "rdv-profielhoek.webp", alt: "Profiel in doorsnede: meerkamerprofiel met driedubbele beglazing" },
    { src: "rdv-productie.webp", alt: "Productie: profielen worden op maat verwerkt in de fabriek" },
    { src: "rdv-productie-machine.webp", alt: "Productie: geautomatiseerde verwerking van de profielen" },
  ],
  services: [
    { slug: "pvc-ramen-76", cat: "ramen", title: "PVC-ramen 76 mm", seoTitle: "PVC-ramen 76 mm, voor renovatie en nieuwbouw", short: "Vijfkamerprofiel, slank en goed isolerend. Ideaal bij renovatie.",
      image: "rdv-76-wit.webp", imageAlt: "Doorsnede van een 76 mm pvc-raam in wit, met driedubbele beglazing",
      specs: [["Bouwdiepte", "76 mm"], ["Kamers", "5"], ["Dichting", "Aanslagdichting of middendichting"], ["Beglazing", "Tot 50 mm, ook driedubbel glas"], ["Profielvormen", "Verspringend, half verspringend of designvleugel"], ["Kleuren", "Wit, houtnerf, effen en metallic"], ["Materiaal", "Loodvrij pvc"]],
      gallery: [["rdv-76-wit.webp", "Standaard in wit"], ["rdv-76-agaatgrijs.webp", "Agaatgrijs"], ["rdv-profiel-76.webp", "Houtnerf noten"], ["rdv-76-brons.webp", "Brons metallic, buiten in kleur"], ["rdv-76-titanium.webp", "Titanium metallic, buiten in kleur"], ["rdv-76-donkerblauw.webp", "Blauwgrijs, buiten in kleur"], ["rdv-76-half-verspringend.webp", "Half verspringende vleugel"], ["rdv-76-designvleugel.webp", "Designvleugel"]],
      body: ["Het 76 mm-profiel is ons veelzijdigste raam. Het vijfkamerprofiel isoleert goed, terwijl de beperkte bouwdiepte en slanke lijnen het bijzonder geschikt maken voor renovatie.", "U kiest tussen een uitvoering met dubbele aanslagdichting of met middendichting. Het profiel neemt dubbel, driedubbel of speciaal functieglas op tot 50 mm dik.", "Kies uit verschillende profielvormen, zoals verspringend, half verspringend of een designvleugel, en uit wit, houtnerf, effen of metallic kleuren. Buiten in kleur en binnen wit, of aan beide zijden in kleur.", "De profielen zijn gemaakt van loodvrij pvc met stabilisatoren op basis van calcium en zink."],
      includes: ["Gratis opmeting en advies", "Keuze uit profielvorm, kleur en beglazing", "Draai-kip-, draai- en vaste ramen", "Productie op maat in de fabriek", "Levering en plaatsing volgens afspraak"],
      faq: [["Is 76 mm geschikt voor renovatie?", "Ja. Door de beperkte bouwdiepte en de slanke profielen is dit systeem net ontwikkeld om oude ramen vlot te vervangen."], ["Kan ik driedubbel glas kiezen?", "Ja. Het profiel neemt glas tot 50 mm dik op, dus ook driedubbele beglazing of speciaal functieglas."]] },
    { slug: "pvc-ramen-88", cat: "ramen", title: "PVC-ramen 88 mm, passiefniveau", seoTitle: "PVC-ramen 88 mm met middendichting, tot passiefhuisniveau", short: "Zevenkamerprofiel met middendichting, voor de strengste isolatie-eisen.",
      image: "rdv-profielhoek.webp", imageAlt: "Hoek van een pvc-raam in doorsnede, met meerkamerprofiel en driedubbele beglazing",
      specs: [["Bouwdiepte", "88 mm"], ["Kamers", "7"], ["Dichting", "Middendichting"], ["Isolatie", "Uf 0,95 W/(m²K) in de standaarduitvoering"], ["Geschikt voor", "Nieuwbouw, tot passiefhuisniveau"], ["Versterking", "Staal, ook voor grote ramen en in kleur"], ["Materiaal", "Loodvrij pvc"]],
      gallery: [["rdv-profielhoek.webp", "Hoekdoorsnede met driedubbele beglazing"], ["rdv-woning-terras.webp", "Zuinige nieuwbouw met grote ramen"], ["rdv-woning-wit.webp", "Gezinswoning met pvc-ramen"], ["rdv-sfeer-villa-avond.webp", "Villa met grote raampartijen (sfeerbeeld)"]],
      body: ["Het 88 mm-systeem is het meest isolerende raam uit ons gamma. Het zevenkamerprofiel met middendichting is ontwikkeld voor nieuwbouw en voor woningen met hoge energie-eisen, tot passiefhuisniveau.", "Volgens de systeemfiche van de profielfabrikant haalt de standaarduitvoering een Uf-waarde van 0,95 W/(m²K), ook met stalen versterking voor grote ramen en ook in kleur.", "Net als bij het 76 mm-systeem kiest u uit wit, houtnerf en effen kleuren, en zijn de profielen gemaakt van loodvrij pvc."],
      includes: ["Gratis opmeting en advies", "Advies over beglazing voor uw energiedoel", "Stalen versterking voor grote ramen", "Productie op maat in de fabriek", "Levering en plaatsing volgens afspraak"],
      faq: [["76 of 88 mm: wat kies ik?", "Bij renovatie volstaat 76 mm meestal en past het vaak beter in de bestaande opening. Bouwt u nieuw of mikt u op een zeer zuinige woning, dan is 88 mm de betere keuze. We adviseren u bij de opmeting."]] },
    { slug: "pvc-alu-ramen", cat: "ramen", title: "PVC-ramen met aluminium buitenkant", seoTitle: "PVC-ramen met aluminium buitenkant (hybride ramen)", short: "Binnen een isolerende pvc-kern, buiten een strakke aluminium schaal.",
      image: "rdv-profiel-alu.webp", imageAlt: "Doorsnede van een hybride raam: pvc-kern binnen, aluminium schaal buiten",
      specs: [["Opbouw", "Meerkamerkern in pvc, aluminium buitenschaal"], ["Bouwdiepte", "76 mm"], ["Opening", "Draai-kip, naar binnen"], ["Buitenkant", "Aluminium in kleur"], ["Geschikt voor", "Nieuwbouw en renovatie, ook grote formaten"]],
      gallery: [["rdv-profiel-alu.webp", "Antraciet aluminium"], ["rdv-alu-zilver.webp", "Zilver aluminium"], ["rdv-alu-grijsbeige.webp", "Grijsbeige mat"], ["rdv-alu-blauw-geel.webp", "Twee kleuren: buiten en binnen verschillend"], ["rdv-sfeer-kantoorgebouw.webp", "Strakke glasgevel voor bedrijfspanden (sfeerbeeld)"]],
      body: ["Wilt u de uitstraling van aluminium, maar de isolatie en prijs van pvc? Dan is een hybride raam een goede keuze. Een meerkamerkern in pvc zorgt voor de isolatie, een doorlopende aluminium buitenkant beschermt tegen weer en wind en geeft een strakke gevel.", "Dit is de klassieke uitvoering: een naar binnen draaiend draai-kipraam. Wilt u een vlakke buitenkant waarbij de vleugel van buiten niet te zien is, kijk dan bij de vlakke ramen met aluminium buitenkant.", "De grote bouwdiepte laat grote formaten toe. Geschikt voor nieuwbouw en renovatie."],
      includes: ["Gratis opmeting en advies", "Aluminium buitenkant in kleur", "Binnenkant in pvc", "Productie op maat in de fabriek", "Levering en plaatsing volgens afspraak"] },
    { slug: "vlakke-ramen-aluminium", cat: "ramen", title: "Vlakke ramen met aluminium buitenkant", seoTitle: "Vlakke ramen met aluminium buitenkant, vleugel onzichtbaar", short: "Van buiten één vlak, zonder zichtbare vleugel. Meer glas, meer licht.",
      image: "rdv-profiel-alu-vlak.webp", imageAlt: "Doorsnede van een vlak raam met aluminium buitenkant in antraciet",
      specs: [["Opbouw", "Meerkamerkern in pvc, aluminium buitenschaal"], ["Uitzicht", "Vleugel van buiten niet zichtbaar"], ["Opening", "Draai-kip, naar binnen"], ["Voordeel", "Groter glasaandeel, meer daglicht"], ["Buitenkant", "Aluminium in kleur"]],
      gallery: [["rdv-profiel-alu-vlak.webp", "Antraciet"], ["rdv-alu-vlak-ijzergrijs.webp", "IJzergrijs"], ["rdv-alu-vlak-zwart-eik.webp", "Zwart buiten, eikenlook binnen"], ["rdv-alu-vlak-terracotta.webp", "Terracotta mat"], ["rdv-woning-glas.webp", "Moderne gevel met grote ramen"]],
      body: ["Bij dit raam is de buitenkant volledig vlak: de vleugel zit van buiten onzichtbaar achter het kader. Zo krijgt u een rustige, egale gevel met strakke lijnen.", "Omdat er minder profiel in beeld is, is het glasaandeel groter. Dat betekent meer daglicht binnen en een lichte, open ruimte.", "Binnen zorgt een meerkamerkern in pvc voor de isolatie en de stabiliteit van het profiel. Buiten beschermt het aluminium tegen weer en wind."],
      includes: ["Gratis opmeting en advies", "Aluminium buitenkant in kleur", "Binnenkant in pvc of in houtlook", "Productie op maat in de fabriek", "Levering en plaatsing volgens afspraak"] },
    { slug: "schuifdeuren", cat: "ramen", title: "Hef-schuifdeuren tot 6,5 m", seoTitle: "Hef-schuifdeuren in pvc tot 6,50 m breed", short: "Grote glaspartijen die licht en vlot openschuiven, tot 6,50 m breed.",
      image: "rdv-schuif-76-wit.webp", imageAlt: "Doorsnede van een hef-schuifdeur in wit met driedubbele beglazing",
      specs: [["Systeem", "76 mm"], ["Maximale breedte", "6,50 m"], ["Maximale hoogte", "2,60 m"], ["Drempel", "Standaard of lage comfortdrempel"], ["Kleuren", "Wit, grijs, metallic, houtnerf en meer"], ["Materiaal", "Loodvrij pvc"]],
      gallery: [["rdv-schuif-76-wit.webp", "Standaard in wit"], ["rdv-schuif-76-grijs.webp", "Grijs"], ["rdv-schuif-76-ijzer.webp", "IJzer metallic"], ["rdv-schuif-76-rood.webp", "Donkerrood"], ["rdv-schuif-76-middenstijl.webp", "Middenpartij waar twee delen samenkomen"], ["rdv-schuif-76-drempel.webp", "Lage comfortdrempel"], ["rdv-schuifpui-villa.webp", "Hef-schuifdeuren naar het terras"], ["rdv-terras-schuifpui.webp", "Schuifpui op het terras"]],
      body: ["Een hef-schuifdeur verbindt uw leefruimte met tuin of terras. Het schuifdeel wordt met de kruk licht opgetild en schuift dan zonder moeite open, ook bij grote en zware glaspartijen.", "Met dit 76 mm-systeem kunnen deuren tot 6,50 meter breed en 2,60 meter hoog worden gemaakt. Het houdt wind, slagregen en lawaai buiten.", "Kies uit vele kleuren en houtnerfafwerkingen, en eventueel een lage comfortdrempel voor een vlotte overgang naar buiten."],
      includes: ["Gratis opmeting en advies", "Kleur en beglazing naar keuze", "Standaard of lage drempel", "Productie op maat in de fabriek", "Levering en plaatsing volgens afspraak"],
      faq: [["Hoe groot kan een hef-schuifdeur worden?", "Met dit systeem tot 6,50 meter breed en 2,60 meter hoog. Wat haalbaar is in uw opening, bekijken we bij de opmeting."]] },
    { slug: "schuifdeuren-88", cat: "ramen", title: "Hef-schuifdeuren 88 mm", seoTitle: "Hef-schuifdeuren 88 mm, extra isolerend", short: "Diepere bouw voor nog betere isolatie en glas tot 56 mm dik.",
      image: "rdv-schuif-88-wit.webp", imageAlt: "Doorsnede van een 88 mm hef-schuifdeur met driedubbele beglazing",
      specs: [["Systeem", "88 mm"], ["Beglazing", "Tot 56 mm, ook speciaal functieglas"], ["Dichting", "Afdichting op drie niveaus"], ["Geschikt voor", "Grote glasvlakken met hoge isolatie-eisen"], ["Materiaal", "Loodvrij pvc"]],
      gallery: [["rdv-schuif-88-wit.webp", "88 mm in wit"], ["rdv-profiel-schuif.webp", "Houtnerf golden oak"], ["rdv-schuif-88-middenstijl.webp", "Middenpartij"], ["rdv-sfeer-villa-avond.webp", "Grote glaspartijen naar de tuin (sfeerbeeld)"]],
      body: ["Wilt u een grote schuifdeur en tegelijk de beste isolatie? Dan is het 88 mm-systeem de keuze. De grote bouwdiepte geeft stabiliteit en ruimte voor dik functieglas tot 56 mm.", "Een afdichting op drie niveaus houdt slagregen, wind en lawaai buiten. De deur schuift licht en vlot, ook bij grote afmetingen."],
      includes: ["Gratis opmeting en advies", "Advies over beglazing", "Kleur naar keuze", "Productie op maat in de fabriek", "Levering en plaatsing volgens afspraak"] },
    { slug: "balkon-en-terrasdeuren", cat: "deuren", title: "Balkon- en terrasdeuren", seoTitle: "Balkondeuren en terrasdeuren in pvc", short: "Draaideuren naar terras of balkon, ook met een lage drempel.",
      image: "rdv-balkondeur.webp", imageAlt: "Doorsnede van een balkondeur met aansluiting op de vloer",
      specs: [["Systeem", "76 mm"], ["Opening", "Draai of draai-kip, enkel of dubbel"], ["Drempel", "Ook lage drempel mogelijk"], ["Kleuren", "Zoals de 76 mm-ramen"]],
      gallery: [["rdv-balkondeur.webp", "Balkondeur met vloeraansluiting"], ["rdv-76-lage-drempel.webp", "Lage drempel"], ["rdv-sfeer-woning-wit.webp", "Terrasdeuren in een witte gevel (sfeerbeeld)"]],
      body: ["Een balkon- of terrasdeur is een deur in hetzelfde profielsysteem als uw ramen. Zo past ze naadloos bij de rest van de gevel, in dezelfde kleur en afwerking.", "Kies een enkele of dubbele deur, en eventueel een lage drempel zodat u vlot naar buiten stapt."],
      includes: ["Gratis opmeting en advies", "Zelfde kleur als uw ramen", "Lage drempel mogelijk", "Productie op maat in de fabriek", "Levering en plaatsing volgens afspraak"] },
    { slug: "voordeuren", cat: "deuren", title: "PVC-voordeuren", seoTitle: "PVC-voordeur op maat, met zijlicht of bovenlicht", short: "Stevig, goed geïsoleerd en het visitekaartje van uw woning.",
      image: "rdv-deur-76-paneel.webp", imageAlt: "Doorsnede van een pvc-voordeur met geïsoleerd paneel",
      specs: [["Systeem", "76 mm, vijf kamers"], ["Kader", "Grote stalen versterkingen, gelaste hoekverbinders"], ["Opening", "Naar binnen, enkel of dubbel"], ["Extra", "Zijlicht, bovenlicht of boog"], ["Vulling", "Paneel, glas of glasroeden"]],
      gallery: [["rdv-deur-76-paneel.webp", "Wit met geïsoleerd paneel"], ["rdv-profiel-deur.webp", "Houtnerf golden oak"], ["rdv-deur-76-grijs.webp", "Grijs"], ["rdv-deur-76-wit.webp", "Deurprofiel in wit"], ["rdv-sfeer-voordeur.webp", "Voordeur met zijlicht (sfeerbeeld)"], ["rdv-voordeur.webp", "Antraciet met glasstrook"], ["rdv-voordeur-zijlicht.webp", "Met twee zijlichten"], ["rdv-voordeur-paneel.webp", "Strak paneel met zijlicht"]],
      body: ["De voordeur is het visitekaartje van uw woning en moet tegelijk veilig zijn en goed isoleren. Onze pvc-deuren hebben een vijfkamerprofiel met grote stalen versterkingen, zodat een sterk en gesloten kader ontstaat.", "De hoeken worden versterkt met gelaste hoekverbinders, en speciaal deurbeslag verhoogt de inbraakwerendheid.", "U kiest een enkele of dubbele deur, met bovenlicht of zijlichten, en zelfs een gebogen vorm. Afwerken kan met paneel, functioneel of decoratief glas, of met glasroeden. Ook achterdeuren en bijdeuren maken we in hetzelfde systeem."],
      includes: ["Keuze uit paneel, glas en kleur", "Enkel of dubbel, met zij- of bovenlicht", "Versterkt kader en veiligheidsbeslag", "Productie op maat in de fabriek", "Levering en plaatsing volgens afspraak"],
      faq: [["Kan ik een zijlicht of bovenlicht laten maken?", "Ja. De deur kan enkel of dubbel worden uitgevoerd, met een bovenlicht of zijlichten, en zelfs met een boog."]] },
    { slug: "voordeuren-aluminium", cat: "deuren", title: "Voordeuren met aluminium buitenkant", seoTitle: "Voordeur met aluminium buitenkant en pvc-kern", short: "De uitstraling van aluminium, met de isolatie van een pvc-kern.",
      image: "rdv-profiel-deur-alu.webp", imageAlt: "Doorsnede van een voordeur met aluminium buitenkant, antraciet en wit",
      specs: [["Opbouw", "Meerkamerkern in pvc, aluminium buitenschaal"], ["Bouwdiepte", "76 mm"], ["Buitenkant", "Aluminium in kleur"], ["Binnenkant", "Eigen kleur mogelijk"], ["Past bij", "Ramen met aluminium buitenkant"]],
      gallery: [["rdv-profiel-deur-alu.webp", "Antraciet buiten, wit binnen"], ["rdv-deur-alu-zwart.webp", "Zwart"], ["rdv-deur-alu-terracotta.webp", "Terracotta mat"], ["rdv-deur-alu-groen.webp", "Olijfgroen mat"]],
      body: ["Deze voordeur hoort bij de ramen met aluminium buitenkant. Buiten ziet u strak aluminium in de kleur van uw keuze, binnen zorgt een meerkamerkern in pvc voor isolatie.", "Zo krijgt uw gevel één doorlopende uitstraling, van ramen tot voordeur."],
      includes: ["Gratis opmeting en advies", "Aluminium buitenkant in kleur", "Paneel en glas naar keuze", "Productie op maat in de fabriek", "Levering en plaatsing volgens afspraak"] },
    { slug: "renovatieplaatsing", cat: "dienst", title: "Plaatsing bij renovatie en nieuwbouw", seoTitle: "Ramen plaatsen bij renovatie of nieuwbouw", short: "Plaatsing afgestemd op uw aannemer, isolatie en afwerking.",
      image: "rdv-productie.webp", imageAlt: "Productie van ramen op maat in de fabriek",
      specs: [["Voor", "Renovatie en nieuwbouw"], ["Afstemming", "Met aannemer of architect"], ["Planning", "Per woning, per bouwlaag of per fase"], ["Aansluiting", "Luchtdicht afgewerkt"]],
      gallery: [["rdv-productie.webp", "Profielen op maat verwerkt"], ["rdv-productie-machine.webp", "Geautomatiseerde productie"], ["rdv-sfeer-rijwoningen.webp", "Nieuwbouwproject (sfeerbeeld)"]],
      body: ["Bij een renovatie of nieuwbouw moet het plaatsen van ramen passen in de rest van de werken: isolatie, gevelafwerking en binnenafwerking.", "We stemmen af met uw aannemer of architect zodat aansluitingen correct en luchtdicht zijn. Werkt u met GevelZorg aan uw gevel, dan stemmen we beide werven op elkaar af."],
      includes: ["Afstemming met aannemer of architect", "Planning per fase", "Luchtdichte aansluitingen", "Oplevering per eenheid"] },
  ],
  b2b: {
    "aannemers": { h1: "Ramen en deuren voor aannemers", meta: "Ramen & Deuren Voordeel levert pvc-ramen, schuifdeuren en voordeuren rechtstreeks uit de fabriek aan aannemers en renovatiebedrijven.",
      body: ["Als aannemer wilt u een partner die levert wat is afgesproken, op het afgesproken moment. Ramen & Deuren Voordeel levert ramen en deuren rechtstreeks uit de fabriek, op maat van uw werf.", "We werken volgens uw planning en communiceren rechtstreeks met uw werfleider."],
      points: ["Opmeting op de werf", "Prijs per woning of per project", "Levering volgens werfplanning", "Rechtstreeks uit de fabriek"] },
    "projectontwikkelaars": { h1: "Ramen en deuren voor projectontwikkeling", meta: "Seriematige levering van pvc-ramen en deuren voor appartementen en woonprojecten, rechtstreeks uit de fabriek.",
      body: ["Voor appartementen en woonprojecten leveren we ramen en deuren per bouwlaag of per fase, in één profielsysteem over het hele project.", "U krijgt een offerte op basis van plannen en aantallen, met een planning die past bij uw ruwbouw en afwerking."],
      points: ["Offerte op plan en aantallen", "Levering per fase", "Uniforme afwerking over het hele project", "Eén aanspreekpunt"] },
    "vastgoedbeheerders-syndici": { h1: "Ramen vervangen in beheerde gebouwen", meta: "Ramen en deuren vervangen in appartementsgebouwen en beheerd vastgoed, met heldere offertes voor syndici.",
      body: ["In appartementsgebouwen vraagt raamvervanging goede afspraken: gemeenschappelijke delen, bewoners, toegang en een duidelijke offerte voor de algemene vergadering.", "We maken een overzichtelijke offerte die u kunt voorleggen, en plannen de werken met zo weinig mogelijk hinder voor bewoners."],
      points: ["Offerte bruikbaar voor de algemene vergadering", "Planning met bewoners en beheerder", "Gemeenschappelijke en private delen apart begroot"] },
    "architecten": { h1: "Ramen en deuren voor uw ontwerp", meta: "Technische informatie over pvc-profielen 76 en 88 mm, hybride ramen en hef-schuifdeuren in de ontwerpfase.",
      body: ["In de ontwerpfase helpt een realistische inschatting van ramen en deuren om budget en ontwerp op elkaar af te stemmen.", "We geven technische informatie over de profielsystemen van 76 en 88 mm, de hybride ramen met aluminium buitenkant en de hef-schuifdeuren, en een indicatieve prijs op basis van uw plannen."],
      points: ["Technische fiches op aanvraag", "Indicatieve prijs op plan", "Overleg over aansluitdetails"] },
  },
  faq: [
    ["Welke materialen leveren jullie?", "PVC-ramen en -deuren, en ramen en deuren met een pvc-kern en een aluminium buitenkant. Houten ramen en volledig aluminium ramen hebben we op dit moment niet in ons gamma."],
    ["Wat betekent rechtstreeks uit de fabriek?", "Uw ramen en deuren worden op maat gemaakt door de fabriek waarmee we samenwerken, zonder tussenhandel. Dat houdt de prijs voordelig."],
    ["Werken jullie ook voor bedrijven?", "Ja. We werken voor aannemers, projectontwikkelaars, syndici en architecten, en ook voor particulieren."],
    ["Is een offerte vrijblijvend?", "Ja. Opmeting en offerte zijn gratis en zonder verplichting."],
    ["In welke regio's werken jullie?", "In Oost-Vlaanderen, Antwerpen, West-Vlaanderen, Brussel en Henegouwen."],
    ["Bestaan er premies voor nieuwe ramen?", "Voor energiebesparende renovaties bestaan in België soms premies of fiscale voordelen. Die voorwaarden veranderen geregeld; we bekijken samen wat op het moment van uw aanvraag van toepassing kan zijn."],
  ],
  articles: [
    { slug: "76-of-88-mm-pvc-ramen", title: "PVC-ramen van 76 of 88 mm: wat past bij uw woning?", meta: "Het verschil tussen pvc-profielen van 76 en 88 mm in isolatie, bouwdiepte en toepassing.",
      sections: [[null, ["Bij pvc-ramen hoort u vaak een getal: 76 of 88 mm. Dat is de bouwdiepte van het profiel. Hoe dieper het profiel, hoe meer kamers erin passen en hoe beter het meestal isoleert."]],
        ["76 mm: de veelzijdige keuze", ["Een profiel van 76 mm met vijf kamers isoleert goed en neemt ook driedubbel glas op. Door de beperkte bouwdiepte past het vaak vlot in bestaande openingen, wat het een logische keuze maakt bij renovatie."]],
        ["88 mm: voor de strengste eisen", ["Een profiel van 88 mm met zeven kamers en middendichting isoleert nog beter en is ontwikkeld voor nieuwbouw en zeer zuinige woningen, tot passiefhuisniveau."]],
        ["Wat kiest u?", ["Kijk naar uw type werk (renovatie of nieuwbouw), uw energiedoel en uw budget. Bij de gratis opmeting tonen we wat elk profiel voor uw woning betekent."]]] },
    { slug: "pvc-of-aluminium-ramen", title: "PVC, aluminium of allebei: welk raam past bij uw woning?", meta: "De verschillen tussen pvc-ramen, aluminium ramen en hybride ramen met aluminium buitenkant.",
      sections: [[null, ["PVC en aluminium zijn de twee meest gekozen materialen bij nieuwe ramen. Een derde optie wint aan populariteit: een pvc-raam met een aluminium buitenkant."]],
        ["PVC-ramen", ["PVC is onderhoudsvriendelijk, isoleert goed en heeft meestal de gunstigste prijs. Er bestaan veel kleuren en houtnerfafwerkingen."]],
        ["Aluminium ramen", ["Aluminium laat slanke profielen en grote glasoppervlakken toe en wordt vaak gekozen bij moderne architectuur. Voor goede isolatie is een thermisch onderbroken profiel nodig, en de prijs ligt doorgaans hoger."]],
        ["Het beste van beide", ["Een hybride raam combineert een isolerende pvc-kern binnen met een strakke aluminium schaal buiten. U krijgt de uitstraling van aluminium aan de gevel, met de isolatie en de prijs van pvc."]]] },
    { slug: "wanneer-ramen-vervangen", title: "Wanneer moet u uw ramen vervangen?", meta: "Tekenen dat uw ramen aan vervanging toe zijn: tocht, condens, lawaai en moeilijk sluiten.",
      sections: [[null, ["Ramen gaan lang mee, maar na verloop van tijd verliezen ze hun isolerende en dichtende werking. Enkele duidelijke signalen helpen u beslissen."]],
        ["Signalen", ["Tocht langs de ramen, condens tussen de glasbladen, veel lawaai van buiten, ramen die moeilijk sluiten of rot en vervorming bij houten kaders zijn tekenen dat vervanging het overwegen waard is."]],
        ["Combineer met andere werken", ["Plant u gevelwerken, isolatie of een renovatie? Dan is het vaak slim om ramen tegelijk te vervangen, zodat aansluitingen meteen goed en luchtdicht worden afgewerkt."]]] },
  ],
  about: ["Ramen & Deuren Voordeel is het merk voor ramen en deuren binnen dezelfde familie als GevelZorg en de andere Voordeel-merken. Via onze partner werken we rechtstreeks met een fabriek die al meer dan twintig jaar pvc-ramen en -deuren maakt.", "Zo leveren we ramen en deuren op maat zonder tussenhandel, aan bouwpartners die een betrouwbare leverancier zoeken en aan particulieren die hun woning comfortabeler willen maken.", "We houden het eenvoudig: duidelijk advies, een heldere offerte en kwaliteit aan een voordelige prijs."],
};
