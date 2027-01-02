// AXO • QT3. Only the selected page owns the list and the active requests.
const icons={"Search":"<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>","X":"<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>","ArrowUpDown":"<path d=\"m21 16-4 4-4-4\"/><path d=\"M17 20V4\"/><path d=\"m3 8 4-4 4 4\"/><path d=\"M7 4v16\"/>","ListFilter":"<path d=\"M2 5h20\"/><path d=\"M6 12h12\"/><path d=\"M9 19h6\"/>","RotateCw":"<path d=\"M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/>","Ellipsis":"<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/><circle cx=\"5\" cy=\"12\" r=\"1\"/>","ExternalLink":"<path d=\"M15 3h6v6\"/><path d=\"M10 14 21 3\"/><path d=\"M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6\"/>","Download":"<path d=\"M12 15V3\"/><path d=\"M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4\"/><path d=\"m7 10 5 5 5-5\"/>","Check":"<path d=\"M20 6 9 17l-5-5\"/>","ChevronLeft":"<path d=\"m15 18-6-6 6-6\"/>","ChevronRight":"<path d=\"m9 18 6-6-6-6\"/>","ZoomIn":"<circle cx=\"11\" cy=\"11\" r=\"8\"/><line x1=\"21\" x2=\"16.65\" y1=\"21\" y2=\"16.65\"/><line x1=\"11\" x2=\"11\" y1=\"8\" y2=\"14\"/><line x1=\"8\" x2=\"14\" y1=\"11\" y2=\"11\"/>","ZoomOut":"<circle cx=\"11\" cy=\"11\" r=\"8\"/><line x1=\"21\" x2=\"16.65\" y1=\"21\" y2=\"16.65\"/><line x1=\"8\" x2=\"14\" y1=\"11\" y2=\"11\"/>","Copy":"<rect width=\"14\" height=\"14\" x=\"8\" y=\"8\" rx=\"2\" ry=\"2\"/><path d=\"M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2\"/>","FileText":"<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 9H8\"/><path d=\"M16 13H8\"/><path d=\"M16 17H8\"/>","ArrowLeft":"<path d=\"m12 19-7-7 7-7\"/><path d=\"M19 12H5\"/>","ArrowRight":"<path d=\"M5 12h14\"/><path d=\"m12 5 7 7-7 7\"/>","FolderSearch":"<path d=\"M10.7 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v4.1\"/><path d=\"m21 21-1.9-1.9\"/><circle cx=\"17\" cy=\"17\" r=\"3\"/>","Link":"<path d=\"M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71\"/><path d=\"M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71\"/>","Code":"<path d=\"m16 18 6-6-6-6\"/><path d=\"m8 6-6 6 6 6\"/>","Expand":"<path d=\"m15 15 6 6\"/><path d=\"m15 9 6-6\"/><path d=\"M21 16v5h-5\"/><path d=\"M21 8V3h-5\"/><path d=\"M3 16v5h5\"/><path d=\"m3 21 6-6\"/><path d=\"M3 8V3h5\"/><path d=\"M9 9 3 3\"/>","Shrink":"<path d=\"m15 15 6 6m-6-6v4.8m0-4.8h4.8\"/><path d=\"M9 19.8V15m0 0H4.2M9 15l-6 6\"/><path d=\"M15 4.2V9m0 0h4.8M15 9l6-6\"/><path d=\"M9 4.2V9m0 0H4.2M9 9 3 3\"/>","CircleAlert":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><line x1=\"12\" x2=\"12\" y1=\"8\" y2=\"12\"/><line x1=\"12\" x2=\"12.01\" y1=\"16\" y2=\"16\"/>","Eye":"<path d=\"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","ScanLine":"<path d=\"M3 7V5a2 2 0 0 1 2-2h2\"/><path d=\"M17 3h2a2 2 0 0 1 2 2v2\"/><path d=\"M21 17v2a2 2 0 0 1-2 2h-2\"/><path d=\"M7 21H5a2 2 0 0 1-2-2v-2\"/><path d=\"M7 12h10\"/>","Loader":"<path d=\"M12 2v4\"/><path d=\"m16.2 7.8 2.9-2.9\"/><path d=\"M18 12h4\"/><path d=\"m16.2 16.2 2.9 2.9\"/><path d=\"M12 18v4\"/><path d=\"m4.9 19.1 2.9-2.9\"/><path d=\"M2 12h4\"/><path d=\"m4.9 4.9 2.9 2.9\"/>","CircleCheck":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"m9 12 2 2 4-4\"/>","MapPin":"<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\"/><circle cx=\"12\" cy=\"10\" r=\"3\"/>"}

const snapshot=[{"url": "https://www.o2.cz/osobni/podpora/ceniky-a-dokumenty/cenik-zakladnich-sluzeb/platnost-od-28.-12.-2026/Cenik_zakladnich_sluzeb_28_12_2026.pdf?_linka=a1697027", "title": "Ceník základních služeb", "size": "1021 kB"}, {"url": "https://www.o2.cz/osobni/podpora/ceniky-a-dokumenty/cenik-volitelnych-sluzeb/platnost-od-1.-12.-2026/Cenik_volitelnych_sluzeb_01_12_2026.pdf?_linka=a1625589", "title": "Ceník volitelných služeb", "size": "660 kB"}, {"url": "https://www.o2.cz/osobni/podpora/ceniky-a-dokumenty/cenik-predplacenych-sluzeb/platnost-od-1.-12.-2026/Cenik_predplacenych_sluzeb_01_12_2026.pdf?_linka=a1625591", "title": "Ceník předplacených služeb", "size": "297 kB"}, {"url": "https://www.o2.cz/osobni/podpora/ceniky-a-dokumenty/cenik-predplacene-sluzby-oneplay/platnost-od-15.-5.-2025/Cenik_predplacene_sluzby_Oneplay_15_05_2025.pdf?_linka=a1200349", "title": "Ceník předplacené služby Oneplay", "size": "172 kB"}, {"url": "https://www.o2.cz/osobni/podpora/ceniky-a-dokumenty/cenik-mobilnich-telefonu-a-dalsich-zarizeni/platnost-od-29-12-2026/cenik_hw_z1_ext-2026-12-29_05-30.pdf?_linka=a1697113", "title": "Veřejný ceník mobilních telefonů a dalších zařízení", "size": "525 kB"}, {"url": "https://www.o2.cz/osobni/podpora/ceniky-a-dokumenty/cenik-zarizeni-a-prislusenstvi-pro-pevnou-linku-internet-a-televizi/platnost-od-16.-12.-2026/Cenik_fixniho_zarizeni_a_prislusenstvi_16_12_2026.pdf?_linka=a1693565", "title": "Ceník zařízení a příslušenství pro pevnou linku, internet a televizi", "size": "366 kB"}, {"url": "https://www.o2.cz/osobni/-a127645?field=data&_linka=a1192985", "title": "Všeobecné podmínky poskytování služeb", "size": "346 kB"}, {"url": "https://www.o2.cz/osobni/-a49130?field=data&_linka=a1192991", "title": "Všeobecné podmínky pro poskytování O2 předplacené služby", "size": "231 kB"}, {"url": "https://www.o2.cz/osobni/-a287333?field=data&_linka=a1204479", "title": "Všeobecné obchodní podmínky pro předplacenou audiovizuální službu Oneplay", "size": "226 kB"}, {"url": "https://www.o2.cz/osobni/-a175169?field=data&_linka=a1494465", "title": "Nákupní řád O2 eShopu", "size": "117 kB"}, {"url": "https://www.o2.cz/osobni/-a21735?field=data&_linka=a1204433", "title": "Reklamační řád", "size": "75 kB"}, {"url": "https://www.o2.cz/osobni/-a102514?field=data&_linka=a1494469", "title": "Obchodní podmínky pro poskytování služby O2 Smart Box", "size": "153 kB"}, {"url": "https://www.o2.cz/osobni/-a91527?field=data&_linka=a1236983", "title": "Informace o paušálních náhradách", "size": "70 kB"}, {"url": "https://www.o2.cz/osobni/-a127647?field=data&_linka=a453616", "title": "Poučení o registrech sdružení SOLUS", "size": "115 kB"}, {"url": "https://www.o2.cz/osobni/-a127649?field=data&_linka=a1236985", "title": "Seznam zemí pro SMS na zahraniční čísla", "size": "207 kB"}, {"url": "https://www.o2.cz/osobni/-a15962?field=data&_linka=a245958", "title": "Informace o zpracování osobních údajů pro zákazníky produktu Pojištění chytrých zařízení", "size": "127 kB"}, {"url": "https://www.o2.cz/osobni/-a152469?field=data&_linka=a533034", "title": "Detailní podmínky využití akce „Set-top box zdarma za sledování O2 TV“", "size": "116 kB"}, {"url": "https://www.o2.cz/osobni/-a314881?field=data&_linka=a1195787", "title": "Informace o přístupnosti služeb elektronických komunikací", "size": "339 kB"}, {"url": "https://www.o2.cz/osobni/-a372013?field=data&_linka=a1376831", "title": "Pravidla výhody Výhodně k tarifu slevové kupóny", "size": "69 kB"}, {"url": "https://www.o2.cz/osobni/-a445361?field=data&_linka=a1553473", "title": "Podmínky uplatnění slevy 200 Kč", "size": "33 kB"}, {"url": "https://www.o2.cz/osobni/-a461845?field=data&_linka=a1619669", "title": "Pravidla Black Friday 2026", "size": "47 kB"}, {"url": "https://www.o2.cz/osobni/-a459393?field=data&_linka=a1619663", "title": "Pravidla marketingové akce Vánoce 2026", "size": "47 kB"}, {"url": "https://www.o2.cz/osobni/-a461819?field=data&_linka=a1625317", "title": "Pravidla akce Adventní kalendář 2026", "size": "282 kB"}, {"url": "https://www.o2.cz/osobni/-a459357?field=data&_linka=a1611291", "title": "Podmínky akce 500Kč zpět na roamingový balíček na Mauriciu a Maledivách", "size": "223 kB"}, {"url": "https://www.o2.cz/osobni/-a459367?field=data&_linka=a1611303", "title": "Podmínky akce 500Kč zpět na roamingový balíček placený kartou na Mauriciu a Maledivách", "size": "217 kB"}, {"url": "https://www.o2.cz/osobni/-a441183?field=data&_linka=a1594131", "title": "Pravidla akce Doporuč kamaráda", "size": "57 kB"}, {"url": "https://www.o2.cz/osobni/-a407981?field=data&_linka=a1489211", "title": "Pravidla akce Letní kalendář 2026", "size": "56 kB"}, {"url": "https://www.o2.cz/osobni/-a406385?field=data&_linka=a1480195", "title": "Pravidla akce O₂ Beam za 1 Kč za dobití kreditu", "size": "174 kB"}, {"url": "https://www.o2.cz/osobni/-a406317?field=data&_linka=a1479595", "title": "Podmínky akce 200Kč zpět na roamingový balíček na MS 2026", "size": "55 kB"}, {"url": "https://www.o2.cz/osobni/-a406319?field=data&_linka=a1479599", "title": "Podmínky akce 200Kč zpět na roamingový balíček placený kartou na MS 2026", "size": "54 kB"}, {"url": "https://www.o2.cz/osobni/-a342819?field=data&_linka=a1276665", "title": "Pravidla akce Zimní odměny", "size": "33 kB"}, {"url": "https://www.o2.cz/osobni/-a372159?field=data&_linka=a1444343", "title": "Pravidla akce Kalendář překvapení v aplikaci Moje O₂", "size": "261 kB"}, {"url": "https://www.o2.cz/osobni/-a245923?field=data&_linka=a1371441", "title": "Pravidla akce Eco bonus 2026", "size": "108 kB"}, {"url": "https://www.o2.cz/osobni/-a127682?field=data&_linka=a1387635", "title": "Pravidla marketingové akce Vánoce 2025", "size": "300 kB"}, {"url": "https://www.o2.cz/osobni/-a198407?field=data&_linka=a722313", "title": "Podmínky akce Sleva 200 Kč na vybrané tarify NEO+", "size": "118 kB"}, {"url": "https://www.o2.cz/osobni/-a189317?field=data&_linka=a723235", "title": "Pravidla vánoční akce 2023", "size": "133 kB"}, {"url": "https://www.o2.cz/osobni/-a181103?field=data&_linka=a657623", "title": "Podmínky akce Internet za 1 Kč měsíčně na 6 měsíců", "size": "120 kB"}, {"url": "https://www.o2.cz/osobni/-a171449?field=data&_linka=a616019", "title": "Pravidla Soutěž o PlayStation 5", "size": "138 kB"}, {"url": "https://www.o2.cz/osobni/-a149802?field=data&_linka=a1484639", "title": "Pravidla Unity", "size": "253 kB"}, {"url": "https://www.o2.cz/osobni/-a87898?field=data&_linka=a431056", "title": "Sklo za 1 Kč - podmínky akce", "size": "261 kB"}, {"url": "https://www.o2.cz/osobni/-a46938?field=data&_linka=a203956", "title": "Podmínky akce Doporuč a získej", "size": "144 kB"}, {"url": "https://www.o2.cz/osobni/-a38244?field=data&_linka=a203957", "title": "Pravidla akce Doporuč a získej", "size": "144 kB"}, {"url": "https://www.o2.cz/osobni/-a76254?field=data&_linka=a297698", "title": "Pravidla akce Sleva 50 % na vybraná příslušenství Sony", "size": "129 kB"}, {"url": "https://www.o2.cz/osobni/-a243245?field=data&_linka=a886573", "title": "Podmínky pro získaní slev na novou a stávající službu.", "size": "91 kB"}, {"url": "https://www.o2.cz/osobni/-a127685?field=data&_linka=a453741", "title": "Všeobecné podmínky pro poskytování služeb elektronických komunikací účinné od 15. 9. 2018", "size": "744 kB"}, {"url": "https://www.o2.cz/osobni/-a127686?field=data&_linka=a453743", "title": "Ceník základních a volitelných služeb O2 Mobilní hlasová služba a O2 Mobilní internetové připojení", "size": "1 MB"}, {"url": "https://www.o2.cz/osobni/-a127687?field=data&_linka=a453746", "title": "Ceník O2 Internetové připojení - základní a volitelné služby", "size": "1 MB"}, {"url": "https://www.o2.cz/osobni/-a127688?field=data&_linka=a453748", "title": "Ceník O2 Fiber", "size": "1016 kB"}, {"url": "https://www.o2.cz/osobni/-a127704?field=data&_linka=a453783", "title": "Ceník služby O2 TV", "size": "772 kB"}, {"url": "https://www.o2.cz/osobni/-a127706?field=data&_linka=a453788", "title": "Ceník O2 Hlasových služeb (vnitrostátní i mezinárodní)", "size": "1 MB"}, {"url": "https://www.o2.cz/osobni/-a127707?field=data&_linka=a453790", "title": "Ceník O2 Hlasových služeb (vnitrostátní i mezinárodní) platný do 21.1.2016", "size": "1 MB"}]
const glyph=k=>'<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+icons[k]+'</svg>'
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
const statusNames=['Neověřeno','Dostupné PDF','Nedostupné nebo neplatné','Nelze ověřit']
const statuses=['Všechny stavy',...statusNames],sizes=['Všechny velikosti','Do 1 MB','1 až 5 MB','Od 5 MB','Neznámá velikost']
const orders=['Pořadí na stránce','Název A–Z','Název Z–A','Největší první','Nejmenší první']
const dots='<span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>'
const iconBtn=(action,k,label)=>'<button type="button" class="sq" '+(['actions','more','sort'].includes(action)?'aria-haspopup="menu" aria-controls="menu" aria-expanded="false" ':'')+'data-go="'+action+'" aria-label="'+esc(label)+'" title="'+esc(label)+'">'+glyph(k)+'</button>'
const catalog='https://www.o2.cz/osobni/ceniky-a-dokumenty'
const demoMap={'/osobni/oneplay':[3,8],'/osobni/oneplay/tarify':[3,8],'/osobni/oneplay/hbo-max':[],'/osobni/oneplay/sport':[],'/osobni/mobilni-tarify':[0,1,4,34],'/osobni/internet':[5,46,47]}
const pathName=u=>{try{return decodeURIComponent(new URL(u).pathname.split('/').pop())}catch{return ''}}
const countText=n=>n+' '+(n===1?'dokument':n>1&&n<5?'dokumenty':'dokumentů')
const nameOf=d=>d.title||d.file||'PDF bez názvu'
const stateOf=d=>d.reason||statusNames[d.state]
const statusDot=d=>'<button class="statusdot s'+d.state+'" data-go="status" aria-label="'+esc(stateOf(d))+'" title="'+esc(stateOf(d))+'"><i></i></button>'
const download=(blob,file)=>{
 const a=parent.document.createElement('a');a.href=parent.URL.createObjectURL(blob);a.download=file
 a.hidden=true;parent.document.body.append(a);a.click();a.remove()
 parent.setTimeout(()=>parent.URL.revokeObjectURL(a.href),60000)
}
let pdfModule
async function renderer(base){
 if(!pdfModule)pdfModule=import(new URL('pdf.min.mjs',base).href).then(m=>{
  m.GlobalWorkerOptions.workerSrc=new URL('pdf.worker.min.mjs',base).href
  return m
 })
 return pdfModule
}
export function mount({app,host,root,base,core,zip,mountFilter,format,downloadButton,downloadBytes,active,select,explorer}){
 const {fileLimit,archiveLimit,pdfName,sizeBytes,pdfTargets}=core
 const sample=new URL('ukazka.html',base).href
 const sampleBytes=new Map([["kontrola.pdf", 25223], ["obrazky.pdf", 23986], ["odkazy.pdf", 24024]].map(([name,n])=>[new URL(name,base).href,n]))
 const filename=(d,rename)=>pdfName(d.url,rename||d.file||nameOf(d))
 function uniqueName(names,d,rename){
  const first=filename(d,rename)
  let key=first,j=1
  while(names.has(key.toLowerCase()))key=first.slice(0,-4)+' ('+(++j)+').pdf'
  names.add(key.toLowerCase());return key
 }
 function attachDownload(button,label,items){
  const names=new Set()
  const known=items.length>0&&items.every(d=>Number.isFinite(d.bytes))
  const bytes=known?downloadBytes(items,d=>d.bytes,d=>uniqueName(names,d)):undefined
  downloadButton(button,label,bytes)
  const hint=known?(items.some(d=>!d.exact)?'Přibližně ':'')+format(bytes):'Velikost zatím není známá'
  button.dataset.axTip=hint
  const accessible=label+', '+hint
  if(button.getAttribute('aria-label')!==accessible)button.setAttribute('aria-label',accessible)
 }
 const $=id=>root.getElementById(id)
 root.innerHTML=`<main class="quick-intro">
 <section><h1>PDF dokumenty</h1><p>Na jednom místě najdeš všechna PDF ze stránky. Můžeš si je prohlédnout a stáhnout jednotlivě nebo v ZIPu.</p></section>
 <article id="intro"><svg class="art" viewBox="0 0 160 136" aria-hidden="true"><rect x="36" y="24" width="82" height="99" rx="13" fill="#ede7ff" stroke="#8156ef" stroke-width="1.6" transform="rotate(-14 77 73)"/><rect x="44" y="24" width="82" height="99" rx="13" fill="#ecf3ff" stroke="#306bfa" stroke-width="1.6" transform="rotate(13 85 73)"/><path d="M49 10h47l27 27v69q0 12-12 12H49q-12 0-12-12V22q0-12 12-12" fill="white" stroke="#dddcec"/><path d="M96 10v17q0 10 10 10h17" fill="#ede8ff"/><path d="M55 41h24M55 52h49M55 63h36" stroke="#c4b5fb" stroke-width="4" stroke-linecap="round"/><rect x="52" y="76" width="56" height="27" rx="6" fill="#ef233c"/><text x="80" y="95" font-size="16" letter-spacing="1" font-weight="bold" text-anchor="middle" fill="white">PDF</text><path class="beam" d="M14 20h132" stroke="#6237eb" stroke-width="3" stroke-linecap="round"/></svg><h2 id="pageName"></h2><span id="page" data-raw></span>
 <button id="start" class="primary">Najít PDF dokumenty</button>
 <div id="notice" role="status"></div>
 <div class="examples"><button id="prices" class="link">Prohlédnout 51 dokumentů O2</button><button class="link" id="samples">Vyzkoušet na vzorových PDF</button></div>
 </article>
 <article id="results" data-pdf-results hidden>
 <div class="tools">
 <div class="heading"><b id="count" aria-live="polite"></b><small id="source"></small></div>
 ${iconBtn('refresh','RotateCw','Načíst dokumenty znovu')}
 <label id="find">${glyph("Search")}<input type="search" placeholder="Název, URL nebo Asset ID" aria-label="Vyhledat dokument"></label>
 <button id="filters" data-go="filters" aria-expanded="false" aria-controls="pdfFields">${glyph('ListFilter')}<span>Filtry</span></button>
 ${iconBtn('sort','ArrowUpDown','Seřadit dokumenty')}${iconBtn('actions','Ellipsis','Další akce')}
 </div>
 <div id="pdfFields" role="group" aria-label="Filtry dokumentů" inert>
  <div class="acFilters">
   <div class="acField" id="field-state"><b>Stav</b></div>
   <div class="acField" id="field-size"><b>Velikost</b></div>
   <div class="acField" id="field-place"><b>Umístění</b></div>
   <div class="resetBox"><button type="button" class="sq" data-go="resetFilters" aria-label="Zrušit filtry" title="Zrušit filtry">${glyph('RotateCw')}</button></div>
  </div>
 </div>
 <div class="selection">
 <label><input id="all" type="checkbox"><b id="alltext">Vybrat vše</b></label>
 <button id="chosen" class="link" aria-pressed="false"></button>
 <span id="bytes"></span><button id="clear" class="link">Zrušit výběr</button>
 <button id="batch" class="primary"></button>
 </div>
 <div class="grid cap"><span></span><b>Dokument</b><b>Velikost</b><b>Výskyty</b><b>Stav</b><b>Akce</b></div>
 <div id="list" aria-label="Seznam PDF"></div>
 <div id="progress" hidden><div id="message" role="status"></div><div id="recovery"></div><span id="percent"></span><div id="meter" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-label="Průběh zpracování" hidden><i></i></div></div>
 <div class="foot"><button class="link" id="verify">Ověřit dostupnost</button><span id="verified"></span><span class="limits">Jedno PDF může mít až 32 MiB a celý ZIP až 96 MiB.</span></div>
 </article>
 </main>
 <dialog id="detail" aria-labelledby="dTitle"></dialog>
 <dialog id="confirm" aria-labelledby="confirmTitle"></dialog>
 <div id="menu" role="menu" popover="auto"></div><div id="toast" role="status" hidden>${glyph('Check')}<span></span></div>`
 root.append(...['quick-layout','axo-controls'].map(id=>document.getElementById(id).cloneNode(true)))
 const style=document.createElement('style');style.textContent=`:host{display:block;height:100dvh;overflow:hidden;--purple:#6d29d9;--line:#dedee3;--dim:#585861;--blue:#0050ff;font:14px/1.4 AxInter,Arial,sans-serif;color:#161617}
*{box-sizing:border-box}
[hidden]{display:none!important}
h2,h3,p,dl,dd{margin:0}
main.quick-intro{height:100%;min-height:0}
button,input,.button,#menu,dialog{font:inherit;color:inherit}
button,.button,.sq{display:inline-flex;justify-content:center;align-items:center;gap:8px;cursor:pointer;background:white;text-decoration:none;padding:0 14px;border:1px solid var(--line);border-radius:11px;min-height:40px;font-weight:600;transition:var(--ax-control-motion)}
button:hover:enabled,.button:hover,.sq:hover,button.on{color:var(--purple);background:#f5f5f7;border-color:var(--purple)}
button:disabled{cursor:not-allowed;opacity:.5}
:host(#pdf-tool) :is(button,.button,.sq,.link){transition:var(--ax-control-motion)}
:host(#pdf-tool) :is(button:enabled,.button,.sq,.link):active{scale:.98}
:host(#pdf-tool) .row{transition:background-color .26s var(--ax-soft)}
:host(#pdf-tool) input[type=checkbox]{transition:var(--ax-control-motion)}
:host(#pdf-tool) input[type=checkbox]::before{transition:scale .22s var(--ax-soft)}
button.primary{font-size:14px;background:var(--purple);color:white;border:0;padding:0 18px;min-height:44px}
button.primary:enabled:hover{background:#4b13bf;color:white}
:focus-visible{outline:2px solid var(--purple);outline-offset:2px}
.link,button.link{border:none;background:none;min-height:30px;border-radius:6px;color:var(--purple);text-decoration:underline transparent;text-underline-offset:3px;font-weight:600;cursor:pointer;padding:0}
.link:hover,button.link:enabled:hover{background:none;color:#4b13bf;text-decoration-color:currentColor}
.sq,.statusdot,.occ,#scale{background:none;padding:0;width:36px;height:36px;min-height:36px;flex:none;border:0;color:#464650}
.sq:hover,.sq:enabled:hover,.sq.on{background:var(--purple);color:white}
.sq svg{width:18px;height:18px}
#intro{display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:20px;overflow:auto;gap:9px}
#intro .art{width:clamp(85px,19vh,156px);flex:none;filter:drop-shadow(0 10px 12px #29105917);animation:float 4s ease-in-out infinite alternate}
@keyframes float{to{transform:translateY(-5px) rotate(2deg)}}
.beam{display:none}
#intro[aria-busy=true] .beam{display:block;animation:scan 1.1s ease-in-out infinite alternate}
@keyframes scan{to{transform:translateY(90px)}}
#intro h2{font-size:24px;letter-spacing:-.03em;margin-top:8px}
#page{max-width:85%;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;color:var(--dim)}
#start{margin:13px 0 3px;padding-inline:22px;min-height:46px}
#notice,.examples,.foot,.muted,.heading small{font-size:13px;color:var(--dim)}
.examples,.tools,.selection,.selection label,.foot,.actions,#progress,#recovery,.dh,.df,#paging,.place,#confirm div,#find{display:flex;align-items:center;gap:10px}
.examples{margin-top:14px;flex-wrap:wrap;justify-content:center;gap:6px 24px}
#results{display:flex;flex-direction:column;padding:0 18px;overflow:hidden}
.tools,.selection,.foot{flex:none;padding:11px 0}
.tools{border-bottom:1px solid var(--line);gap:8px}
.heading b{font-size:17px}
.heading small{display:block}
#find{margin-left:auto;width:clamp(245px,31%,440px);padding:0 11px}
#find input{outline:none!important;box-shadow:none;background:none;border:none;width:100%;padding:0}
#filters{height:44px;font-size:14px}
.tools .sq{width:40px;height:40px}
.selection{padding-left:12px;gap:14px;min-height:62px;font-size:14px;white-space:nowrap}
.selection label,.row input{cursor:pointer}
#batch{margin-left:auto}
#chosen[aria-pressed=true]{color:var(--blue)}
#bytes:empty{display:none}
#bytes,#verified{color:var(--dim)}
.grid{display:grid;grid-template-columns:37px minmax(0,1fr) 100px 86px 66px 180px;align-items:center;padding:0 12px;text-align:center;font-size:14px}
.grid>:nth-child(2){text-align:left}
.grid>:nth-child(3){text-align:right;padding-right:10px}
.grid>:last-child{justify-self:end}
.grid b:last-child{padding-right:10px}
.cap{background:#f5f5f7;border-radius:9px;min-height:39px;font-size:13px;color:#575762}
#list{overflow:auto;min-height:0;flex:1;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#aaaab4 transparent}
.row{height:60px;border-bottom:1px solid #e8e8ec}
.row:last-child{border-bottom:0}
:host(#pdf-tool) #list .row.chosen{box-shadow:none}
#list .row.chosen .doc strong{font-weight:700}
#list .row .doc strong{text-decoration:underline transparent;text-underline-offset:2px;transition:text-decoration-color .26s var(--ax-soft)}
.row input,.selection input{margin:0}
.doc{background:none;border:none;justify-content:flex-start;padding:0;gap:12px;min-width:0;height:52px;font-weight:400;border-radius:6px}
.doc:enabled:hover{background:none}
.doc strong{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;font-weight:500;line-height:1.35}
.doc span{min-width:0}
.doc span:has(small:not(:empty)) strong,.doc small{display:block;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.doc small{color:var(--dim);font-size:12px}
.doc small:empty{display:none}
.row:has(.s2,.s3) small{color:#ae1631}
#list .row .doc:hover strong{text-decoration-color:currentColor}
.paper{width:26px;height:32px;flex:none;color:#ef233c}
.actions{gap:4px}
.size,.occ{font-variant-numeric:tabular-nums;color:var(--dim);font-size:13px}
.occ,.statusdot{justify-self:center}
.statusdot i{display:block;border-radius:100%;width:11px;height:11px;background:#a0a0a9;box-shadow:inset 0 0 0 1px #0001}
.s1 i{background:#1ee308}.s2 i{background:#ef233c}.s3 i{background:#faa307}
.empty{min-height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:14px}
.empty svg{width:34px;height:34px;color:var(--purple)}
.foot{border-top:1px solid var(--line);padding:7px 0;gap:15px}
.limits{margin-left:auto}
#progress{position:relative;min-height:46px;padding:7px 0;justify-content:space-between;border-top:1px solid var(--line);font-size:13px}
#progress.warn #message{color:#aa1632}
#message{min-width:0;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
#recovery{flex:none;gap:12px}
#meter{height:7px;flex-basis:100%;border-radius:8px;overflow:hidden;background:#e8e8ec;margin-bottom:8px}
#meter i{height:100%;display:block;background:var(--blue);border-radius:inherit;transition:width .2s linear}
#percent{font-weight:600;font-variant-numeric:tabular-nums}
#percent:empty{display:none}
#recovery{flex-wrap:wrap}
#menu{margin:0;position:fixed;inset:auto;width:max-content;min-width:225px;max-width:min(360px,92vw);border:1px solid #e6e4ee;border-radius:15px;padding:6px;box-shadow:0 10px 32px #21154d22;background:white;font-size:14px;overflow:auto;overscroll-behavior:contain;transform-origin:top right;--offset:-4px;opacity:0;transform:scale(.978) translateY(var(--offset));transition:opacity .2s var(--ax-soft),transform .23s var(--ax-soft),display .23s allow-discrete,overlay .23s allow-discrete}
#menu.up{transform-origin:bottom right;--offset:4px}
#menu:popover-open{opacity:1;transform:none}
@starting-style{#menu:popover-open{opacity:0;transform:scale(.978) translateY(var(--offset))}}
#menu button{display:flex;width:100%;text-align:left;justify-content:flex-start;gap:11px;min-height:42px;font-weight:600;border:none;border-radius:9px;padding:8px 12px;overflow-wrap:anywhere}
#menu.order button{font-weight:400}
#menu button[aria-checked=true]{color:var(--blue);font-weight:600}
#menu [aria-checked=true] svg:last-child{margin-left:auto}
#menu button:enabled:is(:hover,:focus-visible){background:var(--purple);color:white;outline:none}
#menu [role=separator]{margin:5px 8px;border-top:1px solid #e6e4ee}
#menu svg{width:18px;height:18px;flex:none}
[data-go=actions],[data-go=more]{--ax-round:50%}
dialog{background:white;color:#161617;border:0;box-shadow:0 20px 70px #16161738;overscroll-behavior:contain}
dialog::backdrop{background:#10101869;backdrop-filter:blur(3px);opacity:0;transition:opacity .23s var(--ax-soft),display .23s allow-discrete,overlay .23s allow-discrete}
dialog[open]::backdrop{opacity:1}
@starting-style{dialog[open]::backdrop{opacity:0}}
#detail{padding:0;border-left:1px solid var(--line);height:100%;max-height:100%;width:clamp(435px,43vw,680px);margin:0 0 0 auto;overflow:hidden}
#detail[open]{display:flex;flex-direction:column;animation:slide .3s var(--ax-soft)}
@keyframes slide{from{transform:translateX(36px);opacity:0}}
#detail.large{width:85vw}
.large #viewer{height:calc(100vh - 190px)}
.dh,.df,.place{justify-content:space-between}
.dh,.df{padding:14px 20px;flex:none}
.dh{border-bottom:1px solid var(--line)}
.dh h2{font-size:19px;letter-spacing:-.025em;max-height:76px;overflow:auto;overflow-wrap:anywhere}
.df{border-top:1px solid var(--line);justify-content:flex-end}
.df .button{min-height:44px}
#body{position:relative;overflow:auto;overscroll-behavior:contain;padding:18px 20px;flex:1}
#viewer{height:clamp(215px,44vh,540px);display:flex;flex-direction:column;border:1px solid var(--line);border-radius:14px;overflow:hidden}
#sheet{flex:1;min-height:0;background:radial-gradient(#16161724 1px,transparent 1.1px) center/16px 16px,#f6f6f8;overflow:auto;display:flex;padding:14px}
#sheet canvas{flex:none;align-self:start;margin:auto;box-shadow:0 2px 10px #0002}
#hint{margin:auto;max-width:300px;text-align:center;padding:15px;background:white;border-radius:14px}
#paging{justify-content:center;gap:4px;padding:5px;border-top:1px solid var(--line);font-size:13px;font-variant-numeric:tabular-nums}
#paging i{height:20px;border-left:1px solid var(--line);margin:0 6px}
#scale{width:58px}
dl{display:grid;grid-template-columns:83px 1fr;gap:12px;margin:17px 0}
dt,.muted{color:var(--dim)}
dd{display:flex;align-items:center;gap:6px;overflow-wrap:anywhere}
dd .sq{height:30px;min-height:30px;width:30px}
#explore{margin-left:auto;font-size:13px}
#where{font-size:16px;border-top:1px solid var(--line);padding-top:16px}
.place{margin:10px 0;flex-wrap:wrap;font-size:13px}
.place b{overflow-wrap:anywhere}
summary{cursor:pointer;color:var(--purple);font-weight:600;list-style:none;padding:9px 0;width:fit-content}
details[open] summary span:first-child,details:not([open]) summary span:last-child{display:none}
summary:hover{color:#4b13bf;text-decoration:underline;text-underline-offset:4px}
pre{white-space:pre-wrap;overflow-wrap:anywhere;color:#b9eaff;padding:16px;margin:0;font:13px/1.65 ui-monospace,Menlo,monospace;text-align:left;background:#1b1b20;border-radius:12px}
#confirm{border-radius:18px;padding:24px 26px;width:min(500px,calc(100vw - 40px));max-height:calc(100dvh - 40px);opacity:0;transform:translateY(8px) scale(.985);transition:opacity .22s var(--ax-soft),transform .26s var(--ax-soft),display .26s allow-discrete,overlay .26s allow-discrete}
#confirm[open]{opacity:1;transform:none}
@starting-style{#confirm[open]{opacity:0;transform:translateY(8px) scale(.985)}}
#confirm h2{font:700 32px/1.15 AxBig,sans-serif;letter-spacing:-.02em}
#confirm p{margin:8px 0 0;color:var(--dim);max-height:36vh;overflow:auto;overflow-wrap:anywhere}
#confirm label{display:block;font-weight:600;margin:18px 0 7px}
#confirm input{width:100%;padding:0 13px;height:44px;border:1px solid #bcb9c9;border-radius:11px;transition:var(--ax-control-motion)}
#confirm input:hover{border-color:var(--purple)}
#confirm input:focus{border-color:var(--purple);box-shadow:inset 0 0 0 1px var(--purple),0 0 0 4px #6d29d91a;outline:none}
#confirm div{justify-content:flex-end;flex-wrap:wrap;gap:12px;margin-top:24px}
#confirm #no,.df .button,#filters{box-shadow:inset 0 0 0 1.5px currentColor;border:none;background:white;color:var(--purple);min-height:44px;padding-inline:18px}
#confirm #no:hover,.df .button:hover,#filters:is(:hover,[aria-expanded=true]){color:#4b13bf}
#filters{min-height:40px;height:40px;padding-inline:12px;border-radius:10px}
#toast{position:fixed;bottom:22px;left:50%;translate:-50% 0;display:flex;align-items:center;gap:10px;min-height:46px;padding:0 18px;border-radius:12px;background:#161617;color:white;box-shadow:0 7px 20px #16161730;font-weight:500;animation:confirmIn .24s var(--ax-soft);z-index:100}
@keyframes confirmIn{from{opacity:0;transform:translateY(12px)}}
.dots{display:inline-flex;gap:4px;align-items:center;height:16px}
.dots i{width:5px;height:5px;border-radius:50%;background:currentColor;animation:axoDot 1s ease-in-out infinite}
.dots i:nth-child(2){animation-delay:.13s}.dots i:nth-child(3){animation-delay:.26s}
@keyframes axoDot{0%,44%,100%{opacity:.6;transform:translateY(1px)}22%{opacity:1;transform:translateY(-3px)}}
#notice.error,#hint.error,#progress.warn #message{color:#c61836}
.empty{text-align:center;padding:16px}
.empty h3{font-size:20px;letter-spacing:-.02em}
.empty p{color:var(--dim);max-width:430px}
#intro #start{min-height:44px;min-width:194px}
#find{transition:var(--ax-control-motion)}
#results .cap{background:#f4f4f6;color:#4f4f59;font-size:12px;border-radius:8px}
#results .cap b{font-weight:600}
#list .actions{gap:4px}
:host(#pdf-tool) #list .row.chosen:focus-within:not(:hover){background:white}
#list .row{border-color:#e8e8ed}
#list .row .doc{font-size:14px}
#results :is(.foot,.selection) .link,.examples .link{min-height:38px;font-size:14px}
@media(max-height:590px){.tools,.selection{padding-block:6px;min-height:0}.foot{padding:3px 0}.row{height:54px}.cap{min-height:33px}#intro{gap:3px;padding:10px}.examples{margin-top:6px}#start{margin-top:8px}main.quick-intro{gap:9px}}
@media(max-width:930px){#results{padding:0 10px}.selection{gap:9px;font-size:13px}.grid{grid-template-columns:32px minmax(0,1fr) 83px 68px 48px 165px;padding-inline:7px}#batch{font-size:13px;padding:0 11px}.actions{gap:0}.heading b{font-size:15px}#bytes{display:none}}
@media(max-width:755px){.selection,.tools,.foot,#progress{flex-wrap:wrap}.tools{gap:4px}#find{width:225px}.heading small{font-size:11px}.grid{grid-template-columns:32px minmax(0,1fr) 77px 45px 165px}.grid>:nth-child(4){display:none}#results{overflow:auto}#list{min-height:125px}.limits{font-size:11px}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
:host([data-static]) *{animation:none!important;transition:none!important}
:host(#pdf-tool) main.quick-intro > article:is(#intro,#results){flex:1 1 0;min-height:0}
#sheet canvas{display:block}
#sheet canvas[hidden]{display:none}
#message{white-space:normal;overflow-wrap:anywhere;max-height:68px;overflow:auto}
#progress{flex-wrap:wrap;gap:4px 14px}
#progress #message{flex:1 1 240px}
#recovery{flex-wrap:wrap}
#detail.large #sheet canvas{margin:auto}
#list{scrollbar-gutter:stable}
#list .grid{padding-right:2px}
#results .selection{flex-wrap:wrap;row-gap:2px}
#list .grid .doc:focus-visible{outline-offset:-1px}

/* QT3 uses the same sliding download label as the image converter. */
button.cv-download{position:relative;overflow:hidden;height:44px;min-width:105px;border-radius:11px}
#results #batch.cv-download{min-width:152px}
#list .quickSave{background:transparent;min-width:0;width:94px;font-size:13px;font-weight:600;min-height:36px;height:36px;border:none;padding:0 6px;color:var(--purple)}
#list .quickSave:enabled:is(:hover,:focus-visible){background:var(--purple);color:white}
#list .actions{gap:4px}
#list .actions .sq{width:34px}
@media(max-width:930px){#list .quickSave{width:82px;padding:0 2px}}

/* The compact filter row uses the same AXO controls as Odkazy a CTA. */

#pdfFields{flex:none;display:grid;grid-template-rows:1fr;opacity:1;visibility:visible;transition:grid-template-rows .29s var(--ax-soft),opacity .24s var(--ax-soft),visibility 0s}
#pdfFields[inert]{grid-template-rows:0fr;opacity:0;visibility:hidden;overflow:clip;transition:grid-template-rows .29s var(--ax-soft),opacity .17s var(--ax-soft),visibility 0s .29s}
.acFilters{display:grid;min-height:0;align-items:end;grid-template-columns:repeat(3,minmax(0,1fr)) 40px;gap:10px}
.acField{display:grid;gap:5px;min-width:0;grid-template-columns:minmax(0,1fr);padding-top:10px}
.acField>b{font-size:12px;color:#595961}
.acField .axoSelect{width:100%}
.acField button[role=combobox]{height:40px;min-height:40px;padding:0 10px;gap:4px;font-size:13px;border-radius:10px;border-color:#d5d5dc;font-weight:400;text-align:left;color:#161617;background:white}
.acField button[role=combobox]:is(:hover,:focus-visible,[aria-expanded=true]){border-color:#6d29d9;background:white;color:#161617;outline:none}
.acField [role=combobox] svg{width:16px;transition:transform .28s var(--ax-soft),color .23s var(--ax-soft)}
.acField [role=combobox] span{text-overflow:ellipsis;white-space:nowrap;overflow:hidden}
.acField [role=listbox]{min-width:185px;transition:opacity .2s var(--ax-soft),transform .25s var(--ax-soft),visibility 0s}
.acField [role=listbox].atEnd{left:auto;right:calc(-1 * var(--shift,0px))}
.acField [role=listbox][inert]{transition:opacity .17s var(--ax-soft),transform .2s var(--ax-soft),visibility 0s .2s}
.acField [role=option]{transition:color .2s var(--ax-soft),background-color .2s var(--ax-soft)}
.resetBox{width:40px;height:40px;border-radius:10px;box-shadow:inset 0 0 0 1px #d5d5dc}
.resetBox .sq{--ax-box:40px}
.resetBox svg{transform:scaleX(-1)}
@media(max-width:680px){.acFilters{grid-template-columns:repeat(2,minmax(0,1fr))}.acField:nth-child(3){padding-top:0}}
`;root.append(style)
 const search=$('find').querySelector('input'),list=$('list'),menu=$('menu'),panel=$('detail'),modal=$('confirm')
 let source='',mode='',docs=[],shown=[],selected=new Set(),places=[],filters={},sort=0,only=false,failedOnly=false,failed=[],busy=null,scanJob=null,preview=null,token=0,toastTimer,opener
 const chosen=()=>docs.filter(d=>selected.has(d))
 const targets=()=>selected.size?chosen():shown
 const stop=()=>{scanJob?.abort();scanJob=null;busy?.abort();busy=null;closeDetail();modal.close();menu.hidePopover();clearTimeout(toastTimer);$('toast').hidden=true}
 const observer=new MutationObserver(()=>{if(!host.isConnected){observer.disconnect();resize.disconnect();stop()}})
 observer.observe(app,{childList:true})
 function toast(s){if(panel.open)panel.append($('toast'));else root.append($('toast'));clearTimeout(toastTimer);$('toast').querySelector('span').textContent=s;$('toast').hidden=false;toastTimer=setTimeout(()=>$('toast').hidden=true,2600)}
 async function copy(value){try{await navigator.clipboard.writeText(value);toast('Zkopírováno')}catch{promptCopy(value)}}
 function promptCopy(value){ask('Zkopírovat ručně','Kopírování není dostupné. Označ text a stiskni ⌘C nebo Ctrl+C.','Zavřít',()=>{},value,true)}
 function toggleFields(open){
  $('pdfFields').inert=!open
  $('filters').setAttribute('aria-expanded',String(open))
 }
 function clearFilters(){
  filters={state:0,size:0,place:0};failedOnly=false;only=false
  for(const field of $('pdfFields').querySelectorAll('.axoSelect'))field.set(0)
 }
 function reset(){clearFilters();search.value='';sort=0;list.scrollTop=0}
 function mountFields(){
  for(const [key,labels] of [['state',statuses],['size',sizes],['place',places]]){
   const slot=$('field-'+key),name=slot.firstElementChild.textContent
   slot.querySelector('.axoSelect')?.remove()
   mountFilter(slot,'pdf-'+key,name,labels.map((v,i)=>[i,v]),filters[key],()=>null,i=>{filters[key]=i;redraw()})
   slot.querySelector('button').removeAttribute('title')
  }
 }
 $('pdfFields').onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();toggleFields(false);$('filters').focus({preventScroll:true})}
 }
 function demoFor(url){
  const u=new URL(url)
  if(u.origin!=='https://www.o2.cz'||u.search)return
  const p=u.pathname.replace(/\/$/,'')
  if(p==='/osobni/ceniky-a-dokumenty')return snapshot
  return demoMap[p]?.map(i=>snapshot[i])
 }
 function change(){
  stop();source=active();docs=[];shown=[];selected.clear();failed=[];reset();list.replaceChildren();message('')
  $('results').hidden=true;$('intro').hidden=false
  const url=new URL(source),demo=demoFor(source)
  $('pageName').textContent=source===sample?'Ukázkové dokumenty':source===catalog?'Ceníky a dokumenty':demo?({'/osobni/oneplay':'Oneplay','/osobni/oneplay/sport':'Sport','/osobni/oneplay/tarify':'Tarify Oneplay','/osobni/oneplay/hbo-max':'HBO Max','/osobni/mobilni-tarify':'NEO+','/osobni/internet':'Internet'}[url.pathname.replace(/\/$/,'')]||'Ceníky a dokumenty'):url.hostname
  $('page').textContent=source;$('page').title=source
  $('notice').classList.remove('error');$('notice').textContent=demo===snapshot?'Snímek stránky z 29. 12. 2026':demo?'Ukázka pro vybranou stránku':source===sample?'Tři vzorové dokumenty pro náhled a stažení.':'Dokumenty se zobrazí, pokud web povolí přístup.'
  $('prices').disabled=source===catalog;$('samples').disabled=source===sample
  $('start').disabled=false;$('start').textContent='Najít PDF dokumenty';$('intro').removeAttribute('aria-busy')
 }
 function example(name,url){select({name,url,custom:true});if(active()===url){if(source!==url)change();scan()}}
 $('prices').onclick=()=>example('Ceníky a dokumenty',catalog)
 $('samples').onclick=()=>example('Ukázkové dokumenty',sample)
 host.addEventListener('axo:page',change)
 $('start').onclick=()=>scan()
 async function scan(live=false){
  if(busy||scanJob)return
  const job=scanJob=new AbortController(),initial=$('results').hidden,from=source
  $('notice').classList.remove('error');$('notice').textContent='';$('start').disabled=true;$('intro').setAttribute('aria-busy','true');$('start').innerHTML='Hledám PDF '+dots
  if(!initial){message('Hledám PDF dokumenty…');controls()}
  try{
   const example=!live&&demoFor(from)
   let found,description
   if(example){
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    found=example.map(d=>({...d,places:[{place:example===snapshot?'Ceníky a dokumenty':'Ukázková sekce dokumentů',quote:d.title,example:true}]}))
    description=example===snapshot?'Stav k 29. 12. 2026':'Ukázková data'
   }else{
    const u=new URL(from)
    if(!/^https?:$/.test(u.protocol)||u.username||u.password)throw Error('Zadej veřejnou adresu stránky.')
    const res=await fetch(from,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.any([job.signal,AbortSignal.timeout(15000)]),redirect:'manual',cache:'no-store'})
    if(res.type==='opaqueredirect')throw Error('Stránka přesměrovává. Zadej cílovou adresu.')
    if(!res.ok)throw Error('Stránka není dostupná (HTTP '+res.status+').')
    if(res.headers.get('Content-Type')?.includes('application/pdf'))found=[{url:from,places:[{place:'Přímý odkaz'}]}]
    else{
     const template=document.createElement('template');template.innerHTML=await res.text()
     let origin=from
     try{origin=new URL(template.content.querySelector('base[href]')?.getAttribute('href')||from,from).href}catch{}
     found=pdfTargets(template.content,origin)
    }
    description=from===sample?'Vzorová PDF':'Načteno v '+new Date().toLocaleTimeString('cs-CZ',{hour:'2-digit',minute:'2-digit'})
   }
   if(job.signal.aborted||source!==from)return
   const keep=new Set(chosen().map(d=>d.url));selected.clear();failed=[];failedOnly=false
   docs=found.map((d,i)=>{
    const u=new URL(d.url),asset=u.hostname==='www.o2.cz'?u.pathname.match(/\/-(a\d{1,12})$/)?.[1]:''
    const file=pathName(d.url)
    const actual=sampleBytes.get(d.url)
    if(actual)d.size=format(actual)
    const row={...d,i,asset,file:/\.pdf$/i.test(file)?file:'',bytes:actual??sizeBytes(d.size),exact:!!actual,state:0,reason:'',places:d.places||[{place:'Obsah stránky'}]}
    if(keep.has(row.url))selected.add(row)
    return row
   })
   if(!selected.size)only=false
   places=['Celá stránka',...new Set(docs.flatMap(d=>d.places.map(p=>p.place)))]
   if(initial){reset();toggleFields(false)}else filters.place=0
   mountFields()
   mode=description;$('source').textContent=mode;$('intro').hidden=true;$('results').hidden=false
   message('');list.scrollTop=0
  }catch(e){
   if(job.signal.aborted)return
   const msg=e.name==='TimeoutError'?'Načtení stránky trvalo příliš dlouho.':e.name==='TypeError'?'Web se nepodařilo načíst. Přístup může být omezený.':e.message
   if(initial){$('notice').classList.add('error');$('notice').textContent=msg}
   else message(msg+' Zůstávají předchozí výsledky.',[['Zkusit znovu',()=>scan(true)]],true)
  }finally{
   if(job===scanJob){
    scanJob=null;$('intro').removeAttribute('aria-busy');$('start').disabled=false;$('start').textContent='Najít PDF dokumenty'
    if(!$('results').hidden){draw();if(initial)search.focus()}
   }
  }
 }
 function rowHTML(d){
  const name=esc(nameOf(d))
  return `<div class="grid row" data-i="${d.i}"><input type="checkbox" aria-label="Vybrat ${name}"><button data-go="detail" class="doc">
   <svg class="paper" viewBox="0 0 30 34" aria-hidden="true"><path d="M4 23V2h14l8 8v13M18 2v8h8M4 28v4h22v-4" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linejoin="round"/><rect y="14" width="30" height="14" rx="3" fill="currentColor"/><text x="15" y="24.6" font-size="11" font-weight="700" text-anchor="middle" fill="white">PDF</text></svg>
   <span><strong data-raw>${name}</strong><small>${esc(d.note||'')}</small></span></button>
   <span class="size">${esc(d.size||'—')}</span><button class="occ" data-go="places" title="Umístění na stránce">${d.places[0].example?"—":d.places.length+"×"}</button>
   ${statusDot(d)}<div class="actions"><a class="sq" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer" aria-label="Otevřít ${name}" title="Otevřít PDF">${glyph('ExternalLink')}</a><button data-go="single" class="quickSave"></button>${iconBtn('more','Ellipsis','Akce dokumentu')}</div></div>`
 }
 function draw(){
  const words=fold(search.value.trim()).split(/\s+/)
  shown=docs.filter(d=>{
   const hay=fold([nameOf(d),d.file,d.url,d.asset,...d.places.map(p=>p.quote||'')].join(' '))
   const bin=d.bytes==null?4:d.bytes<1e6?1:d.bytes<5e6?2:3
   return words.every(w=>hay.includes(w))&&(!only||selected.has(d))&&(!failedOnly||failed.includes(d))&&(!filters.state||d.state===filters.state-1)&&(!filters.size||filters.size===bin)&&(!filters.place||d.places.some(p=>p.place===places[filters.place]))
  })
  if(sort)shown.sort((a,b)=>sort<=2?(sort===1?1:-1)*nameOf(a).localeCompare(nameOf(b),'cs',{numeric:true}):a.bytes==null?b.bytes==null?0:1:b.bytes==null?-1:(sort===3?-1:1)*(a.bytes-b.bytes))
  const y=list.scrollTop
  list.innerHTML=shown.map(rowHTML).join('')||`<div class="empty" role="status">${glyph('FolderSearch')}<h3>${docs.length?'Žádná shoda':'Na stránce nejsou žádná PDF'}</h3><p>${docs.length?'Zkus jiný název nebo uprav filtry.':'Vyber jinou stránku s odkazy na dokumenty.'}</p><button class="link" data-go="${docs.length?'reset':'back'}">${docs.length?'Zrušit hledání a filtry':'Vybrat jinou stránku'}</button></div>`
  for(const row of list.querySelectorAll('.row'))attachDownload(row.querySelector('.quickSave'),'Stáhnout',[docs[row.dataset.i]])
  list.scrollTop=y;controls()
 }
 function controls(){
  const lock=!!busy||!!scanJob,n=selected.size,m=shown.filter(d=>selected.has(d)).length
  const f=Object.values(filters).filter(Boolean).length+Number(failedOnly)
  const filtered=!!(f||only||search.value.trim()),items=targets()
  $('count').textContent=(filtered?shown.length+' z ':'')+countText(docs.length)
  $('filters').querySelector('span').textContent='Filtry'+(f?' ('+f+')':'')
  $('filters').classList.toggle('on',!!f);root.querySelector('[data-go=sort]').classList.toggle('on',!!sort)
  $('alltext').textContent=filtered?'Vybrat zobrazené':'Vybrat vše'
  $('all').checked=m>0&&m===shown.length;$('all').indeterminate=m>0&&m<shown.length
  $('chosen').hidden=$('clear').hidden=!n;$('chosen').textContent=(only?'Zobrazit všechny':'Vybráno '+n)+(n>m?', z toho '+(n-m)+' mimo filtr':'')
  $('chosen').setAttribute('aria-pressed',String(only));$('chosen').title=only?'Zobrazit všechny':'Pouze vybrané'
  $('bytes').textContent=n&&items.every(d=>Number.isFinite(d.bytes))?'Celkem '+format(items.reduce((sum,d)=>sum+d.bytes,0)):''
  const label=items.length===docs.length||!items.length?'Stáhnout vše':items.length===1?'Stáhnout PDF':n?'Stáhnout výběr':'Stáhnout zobrazené'
  attachDownload($('batch'),label,items)
  $('verify').textContent=n?'Ověřit vybrané':'Ověřit dostupnost'
  const checked=docs.filter(d=>d.state).length
  $('verified').textContent=checked?'Zkontrolováno '+checked+' z '+docs.length:''
  for(const el of root.querySelectorAll('#results button:not(#recovery button),#results input'))el.disabled=lock
  $('batch').disabled=$('verify').disabled=lock||!items.length;$('all').disabled=lock||!shown.length
  for(const row of list.querySelectorAll('.row')){
   const d=docs[row.dataset.i];row.classList.toggle('chosen',selected.has(d));row.querySelector('input').checked=selected.has(d)
  }
 }
 const redraw=()=>{list.scrollTop=0;draw()}
 search.oninput=redraw
 $('all').onchange=e=>{for(const d of shown)e.target.checked?selected.add(d):selected.delete(d);if(!selected.size)only=false;redraw()}
 $('chosen').onclick=()=>{const show=!only;reset();only=show;redraw()}
 $('clear').onclick=()=>{selected.clear();only=false;redraw()}
 list.onchange=e=>{const d=docs[e.target.closest('.row').dataset.i];e.target.checked?selected.add(d):selected.delete(d);if(only){if(!selected.size)only=false;draw()}else controls()}
 function message(txt,actions=[],error=false){
  $('progress').hidden=!txt;$('progress').classList.toggle('warn',error);$('message').textContent=txt;$('recovery').replaceChildren();$('meter').hidden=true;$('percent').textContent=''
  for(const [label,run] of actions){
   const b=document.createElement('button');b.textContent=label;b.className='link';b.onclick=run;$('recovery').append(b)
  }
 }
 function ask(title,text,yes,run,initial=null,readonly=false,item=null){
  modal.innerHTML=`<h2 id="confirmTitle">${esc(title)}</h2><p id="fieldHelp">${esc(text)}</p>${initial!==null?'<label for="fieldValue">Hodnota</label><input id="fieldValue" maxlength="160" aria-describedby="fieldHelp">':''}<div><button id="no" class="button">Zrušit</button><button id="ok" class="primary">${esc(yes)}</button></div>`
  const field=modal.querySelector('input')
  $('no').onclick=()=>modal.close()
  $('ok').onclick=()=>{modal.close();run(field?.value.trim())}
  if(item)attachDownload($('ok'),yes,[item])
  if(field)modal.querySelector('label').textContent=readonly?'Text ke zkopírování':'Název souboru'
  $('no').hidden=readonly
  modal.showModal()
  if(field){field.value=initial;field.readOnly=readonly;field.select();field.onkeydown=e=>{if(e.key==='Enter')$('ok').click()}}
 }
 function closeMenu(focus=false){
  if(!menu.matches(':popover-open'))return
  menu.hidePopover()
  if(focus)opener?.focus({preventScroll:true})
 }
 menu.addEventListener('beforetoggle',e=>opener?.setAttribute('aria-expanded',String(e.newState==='open')))
 function popup(anchor,name,entries){
  if(opener===anchor&&menu.matches(':popover-open'))return closeMenu(true)
  closeMenu();opener=anchor;menu.replaceChildren()
  menu.setAttribute('aria-label',name)
  menu.classList.toggle('order',anchor.dataset.go==='sort')
  for(const entry of entries){
   if(!entry){const line=document.createElement('div');line.setAttribute('role','separator');menu.append(line);continue}
   const [key,label,fn,checked,disabled]=entry
   const b=document.createElement('button')
   b.tabIndex=-1;b.disabled=!!disabled
   b.setAttribute('role',checked==null?'menuitem':key?'menuitemcheckbox':'menuitemradio')
   if(key)b.innerHTML=glyph(key)
   b.append(label)
   if(checked!=null){
    b.setAttribute('aria-checked',String(checked))
    if(checked)b.insertAdjacentHTML('beforeend',glyph('Check'))
   }
   b.onclick=()=>{closeMenu(true);fn()}
   menu.append(b)
  }
  menu.style.maxHeight='none';menu.showPopover()
  const a=anchor.getBoundingClientRect(),below=innerHeight-a.bottom-16,above=a.top-16
  const up=below<menu.offsetHeight&&above>below
  menu.classList.toggle('up',up)
  menu.style.maxHeight=Math.max(50,up?above:below)+'px'
  menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-8,a.right-menu.offsetWidth))+'px'
  menu.style.top=(up?a.top-menu.offsetHeight-8:a.bottom+8)+'px'
  menu.scrollTop=0;menu.querySelector('button:enabled')?.focus({preventScroll:true})
 }
 root.addEventListener('keydown',e=>{
  const trigger=e.target.closest('button[aria-haspopup=menu]')
  if(!trigger||!['ArrowDown','ArrowUp'].includes(e.key))return
  e.preventDefault();trigger.click()
  if(e.key==='ArrowUp')[...menu.querySelectorAll('button:enabled')].at(-1)?.focus()
 })
 menu.onkeydown=e=>{
  const buttons=[...menu.querySelectorAll('button:enabled')]
  if(e.key==='Tab'){closeMenu(true);return}
  if(e.key==='Escape'){closeMenu(true);e.preventDefault();e.stopPropagation()}
  if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();buttons[e.key==='Home'?0:e.key==='End'?buttons.length-1:(buttons.indexOf(root.activeElement)+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus()}
 }
 list.addEventListener('scroll',()=>closeMenu())
 const resize=new ResizeObserver(()=>closeMenu())
 resize.observe(host)
 function csvBlob(items){
  const cell=v=>{let s=String(v??'');if(/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
  const rows=[['Dokument','Soubor','URL','Asset ID','Velikost','Stav','Počet výskytů','Umístění','Zdrojová stránka','Původ dat'],...items.map(d=>[nameOf(d),d.file,d.url,d.asset,d.size,stateOf(d),d.places[0].example?"":d.places.length,d.places.map(p=>p.place).join(' | '),source,mode])]
  return new Blob(['\ufeff'+rows.map(row=>row.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'})
 }
 function locationLink(p){
  const u=new URL(source)
  if(p.tag)u.hash=encodeURIComponent(p.tag)
  else if(p.quote&&!p.example)u.hash=':~:text='+encodeURIComponent(p.quote).replaceAll('-','%2D')
  return u.href
 }
 function locate(d){const p=d.places[0];if(d.places.length>1||p.example)detail(d,'places');else window.open(locationLink(p),'_blank','noopener,noreferrer')}
 root.addEventListener('click',e=>{
  const b=e.target.closest('[data-go]');if(!b||b.disabled)return
  const d=docs[b.closest('.row')?.dataset.i]
  switch(b.dataset.go){
   case 'back': change();$('start').focus();break
   case 'reset':reset();redraw();search.focus();break
   case 'refresh':scan(true);break
   case 'sort':popup(b,'Řadit podle',orders.map((v,i)=>[null,v,()=>{sort=i;redraw()},sort===i]));break
   case 'filters':toggleFields($('pdfFields').inert);break
   case 'resetFilters':clearFilters();redraw();break
   case 'actions':{
    const items=targets()
    popup(b,'Dokumenty',[
     ['ListFilter','Pouze vybrané',()=>$('chosen').click(),only,!selected.size],
     null,
     ['Download',selected.size?'Exportovat výběr do CSV':'Exportovat seznam do CSV',()=>download(csvBlob(items),'AXO-dokumenty.csv'),null,!items.length],
     ['Copy','Kopírovat URL ('+items.length+')',()=>copy(items.map(d=>d.url).join('\n')),null,!items.length],
     null,['Link','Změnit zdroj',()=>change()]
    ]);break
   }
   case 'more':popup(b,'Akce dokumentu',[
    ['Copy','Kopírovat URL',()=>copy(d.url)],
    ...(d.asset?[['ScanLine','Kopírovat Asset ID',()=>copy(d.asset)],['Search','Najít výskyty na webu',()=>explorer(d.asset)]]:[]),
    ['Download','Stáhnout jako…',()=>ask('Stáhnout PDF','Přípona .pdf se doplní automaticky.','Stáhnout',v=>prepare([d],false,v||nameOf(d)),pdfName(d.url,nameOf(d)),false,d)],
    null,['MapPin','Zobrazit na stránce',()=>locate(d)],...(d.places.some(p=>p.html)?[['Code','Zobrazit HTML odkazu',()=>detail(d,'html')]]:[]),
    ['CircleCheck','Ověřit dostupnost',()=>prepare([d],true)]
   ]);break
   case 'detail':case 'places':case 'status':detail(d,b.dataset.go);break
   case 'single':prepare([d]);break
  }
 })
 // Keep transfers bounded and never send cookies, referrers or PDF bytes to a third party.
 function problem(reason,state=3){throw Object.assign(new Error(reason),{state})}
 async function read(d,signal,progress=()=>{}){
  const timeout=AbortSignal.timeout(30000),abort=AbortSignal.any([signal,timeout])
  let reader
  try{
   const r=await fetch(d.url,{credentials:'omit',cache:'no-store',redirect:'manual',signal:abort,referrerPolicy:'no-referrer'})
   if(r.type==='opaqueredirect'||r.status>=300&&r.status<400)problem('Odkaz přesměrovává. Otevři PDF v nové kartě.')
   if([401,403].includes(r.status))problem('Chybí oprávnění (HTTP '+r.status+').')
   if(r.status!==200||!r.body)problem('Soubor není dostupný (HTTP '+r.status+').',2)
   reader=r.body.getReader()
   const total=Number(r.headers.get('Content-Length'))
   if(total>fileLimit)problem('Soubor přesahuje 32 MiB. Otevři jej samostatně.')
   const chunks=[];let n=0
   while(true){
    const part=await reader.read();if(part.done)break
    n+=part.value.length
    if(n>fileLimit)problem('Soubor přesahuje 32 MiB. Otevři jej samostatně.')
    chunks.push(part.value);progress(n,total)
   }
   const blob=new Blob(chunks,{type:'application/pdf'})
   if(!((await blob.slice(0,5).text())==='%PDF-'&&(await blob.slice(-2048).text()).includes('%%EOF')))problem('Neplatné nebo neúplné PDF.',2)
   const cd=r.headers.get('content-disposition')||''
   const actual=cd.match(/filename\*=UTF-8''([^;]+)/i)?.[1]||cd.match(/filename="?([^";]+)/i)?.[1]
   if(actual)try{d.file=decodeURIComponent(actual).split('/').pop()}catch{}
   d.bytes=n;d.exact=true;d.size=format(n);d.state=1;d.reason='';d.note=''
   return blob
  }catch(err){
   if(signal.aborted)throw err
   d.state=err.state||3
   d.reason=timeout.aborted?'Časový limit vypršel.':err.state?err.message:'Přístup nelze ověřit. Zkontroluj připojení nebo otevři PDF v nové kartě.'
   throw Error(d.reason)
  }finally{reader?.cancel().catch(()=>{})}
 }
 function prepare(items,verify=false,rename=''){
  if(busy||scanJob||!items.length)return
  const big=items.filter(d=>d.bytes>fileLimit),rest=items.filter(d=>!big.includes(d))
  const split=!verify&&rest.reduce((n,d)=>n+(d.bytes||0)+100+2*new TextEncoder().encode(nameOf(d)).length,22)>archiveLimit
  if(big.length||split){
   const t=[big.length?'Limit 32 MiB překračují následující soubory. '+big.map(nameOf).join(', ')+'. Otevři je samostatně.':'',split&&!verify?'Výběr překračuje 96 MiB. Rozdělím jej do více ZIPů.':''].filter(Boolean).join(' ')
   if(!rest.length){message(t,[['Otevřít PDF',()=>window.open(items[0].url,'_blank','noopener,noreferrer')],['Zavřít',()=>message('')]],true);return}
   ask('Velikost souborů',t,big.length?'Pokračovat bez nich':'Rozdělit do ZIPů',()=>run(rest,verify,rename))
  }else run(items,verify,rename)
 }
 async function run(items,verify,rename){
  if(busy||!items.length)return
  const job=busy=new AbortController(),names=new Set(),errors=[],inZip=[]
  let part=1,used=22,files=[],done=0
  const sendPart=(final=false)=>{
   if(!files.length)return
   download(zip(files),'AXO-dokumenty'+(part===1&&final?'':'-'+part)+'.zip')
   part++;files=[];used=22;for(const d of inZip)d.note='Součást ZIPu';inZip.length=0
  }
  controls()
  message('Příprava…',[['Zastavit',()=>job.abort()]])
  function progress(value){
   const percent=Math.round(100*value/items.length)
   $('meter').setAttribute('aria-valuenow',percent)
   $('meter').firstElementChild.style.width=percent+'%'
   $('percent').textContent=percent+' %'
  }
  $('meter').hidden=false;progress(0)
  try{
   for(const [index,d] of items.entries()){
    if(job.signal.aborted)break
    const info=(verify?'Ověřuji dokument ':'Stahuji dokument ')+(index+1)+' z '+items.length+' („'+nameOf(d)+'“)'
    $('message').textContent=info
    try{
     const blob=await read(d,job.signal,(n,total)=>{progress(index+(total?Math.min(1,n/total):0));$('message').textContent=info+', '+format(n)})
     if(job.signal.aborted)break
     if(!verify){
      const key=uniqueName(names,d,rename)
      if(items.length===1){download(blob,key);d.note='Stahování zahájeno'}
      else{
       const bytes=76+2*new TextEncoder().encode(key).length+blob.size
       const data=new Uint8Array(await blob.arrayBuffer());if(job.signal.aborted)break
       if(used+bytes>archiveLimit)sendPart()
       files.push([key,data]);inZip.push(d);used+=bytes;d.note='Připraveno'
      }
     }
     done++
    }catch(error){if(job.signal.aborted)break;d.note=d.reason||'Stažení selhalo.';errors.push(d)}
    progress(index+1)
    const row=list.querySelector('[data-i="'+d.i+'"]')
    if(row){row.querySelector('small').textContent=d.note||'';row.querySelector('.statusdot').outerHTML=statusDot(d)}
   }
   if(job!==busy)return
   if(job.signal.aborted){
    for(const d of inZip)d.note=''
    message('Zpracování se zastavilo.'+(part>1?' Dokončené archivy už byly předány ke stažení.':''),[['Spustit znovu',()=>prepare(items,verify,rename)]])
    return
   }
   sendPart(true)
   failed=errors;failedOnly=false
   const txt=verify
    ?(items.length===1?(done?'PDF je dostupné.':'Dostupnost PDF se nepodařilo potvrdit.'):'Dostupnost se podařilo ověřit u '+done+' z '+items.length+' dokumentů.')
    :!done?(items.length===1?'PDF se nepodařilo stáhnout.':'Nepodařilo se stáhnout žádný dokument.')
    :items.length===1?'Stahování PDF začalo.'
    :part>2?'Dokumenty se stahují v několika ZIPech. Počet archivů je '+(part-1)+'.'
    :errors.length?'ZIP obsahuje '+done+' z '+items.length+' dokumentů.':'ZIP obsahuje '+countText(done)+'.'
   message(txt,errors.length?[
    ['Zobrazit neúspěšné',()=>{reset();selected.clear();failedOnly=true;redraw()}],
    ['Zkusit znovu',()=>prepare(errors,verify,rename)],
    ['Zavřít',()=>message('')]
   ]:[['Zavřít',()=>message('')]],!!errors.length)
  }catch{if(job===busy)message('Soubor se nepodařilo připravit. Zkus menší výběr.',[],true)}
  finally{if(job===busy){busy=null;draw()}}
 }
 $('batch').onclick=()=>prepare(targets())
 $('verify').onclick=()=>prepare(targets(),true)
 function closeDetail(){
  token++;preview?.controller.abort();preview?.loading?.destroy().catch(()=>{});preview=null
  if(panel.contains($('toast')))root.append($('toast'));panel.close();panel.replaceChildren()
 }
 panel.addEventListener('click',e=>{if(e.target===panel&&e.clientX<panel.getBoundingClientRect().left){closeDetail();draw()}})
 function detail(d,focus){
  const id=++token
  const p=preview={controller:new AbortController(),page:1,scale:1,render:0}
  const out=()=>{closeDetail();draw();list.querySelector('[data-i="'+d.i+'"] .doc')?.focus({preventScroll:true})}
  panel.innerHTML=`<div class="dh"><h2 id="dTitle">${esc(nameOf(d))}</h2>${iconBtn('close','X','Zavřít detail')}</div>
  <div id="body">
   <div id="viewer"><div id="sheet"><span id="hint" role="status">${dots} Načítám náhled</span><canvas hidden aria-label="Náhled PDF"></canvas></div>
    <div id="paging" hidden>${iconBtn('prev','ChevronLeft','Předchozí strana')}<span id="position"></span>${iconBtn('next','ChevronRight','Další strana')}<i></i>${iconBtn('minus','ZoomOut','Oddálit')}<button id="scale" title="Zobrazit celou stranu">100 %</button>${iconBtn('plus','ZoomIn','Přiblížit')}${iconBtn('large','Expand','Zvětšit náhled')}</div>
   </div>
   <dl><dt>Stav</dt><dd id="state"></dd><dt>Soubor</dt><dd id="filename" data-raw></dd><dt>Velikost</dt><dd id="weight"></dd>
   <dt>URL</dt><dd><span data-raw>${esc(d.url)}</span>${iconBtn('copy','Copy','Kopírovat URL')}</dd>
   ${d.asset?'<dt>Asset ID</dt><dd>'+esc(d.asset)+iconBtn('asset','Copy','Kopírovat Asset ID')+'<button id="explore" class="link">Najít výskyty na webu</button></dd>':''}</dl>
   <h3 id="where">Umístění na stránce ${d.places[0].example?"":"("+d.places.length+")"}</h3>
   ${d.places.map((p,i)=>`<div class="place"><b>${i+1}. ${esc(p.place)}</b>
    <a class="link" href="${esc(locationLink(p))}" target="_blank" rel="noopener noreferrer">${p.example?'Otevřít zdrojovou stránku':'Zobrazit na stránce'}</a></div>
    ${p.example?'<p class="muted">Ukázkový seznam neobsahuje původní HTML ani přesnou polohu odkazu.</p>':''}
    ${p.html?'<details '+(focus==='html'?'open':'')+'><summary><span>Zobrazit HTML</span><span>Skrýt HTML</span></summary><pre tabindex="0">'+esc(p.html)+'</pre></details>':''}`).join('')}
   </div>
   <div class="df"><a class="button" target="_blank" rel="noopener noreferrer" href="${esc(d.url)}">Otevřít PDF</a><button class="primary" id="save">Stáhnout PDF</button></div>`
  const key=k=>panel.querySelector('[data-go="'+k+'"]')
  function fields(){
   attachDownload($('save'),'Stáhnout PDF',[d]);$('state').textContent=stateOf(d);$('filename').textContent=d.file||'Název souboru není dostupný';$('weight').textContent=d.size||'Neuvedena'
  }
  fields();panel.classList.remove('large');panel.showModal();panel.oncancel=e=>{e.preventDefault();out()}
  key('close').onclick=out;key('copy').onclick=()=>copy(d.url)
  if(d.asset){key('asset').onclick=()=>copy(d.asset);$('explore').onclick=()=>{out();explorer(d.asset)}}
  $('save').onclick=()=>{const blob=p.blob;out();if(blob&&d.state===1){download(blob,pdfName(d.url,d.file||nameOf(d)));message('Stahování PDF začalo.',[['Zavřít',()=>message('')]])}else prepare([d])}
  if(focus==='places'||focus==='html')$('body').scrollTop=$('where').offsetTop
  const canvas=panel.querySelector('canvas')
  function error(msg){$('hint').classList.add('error');$('hint').textContent=msg;$('hint').hidden=false;canvas.hidden=true}
  async function paint(){
   const stamp=++p.render
   p.task?.cancel()
   $('position').textContent=p.page+' / '+p.pdf.numPages
   $('scale').textContent=Math.round(100*p.scale)+' %'
   key('prev').disabled=p.page===1;key('next').disabled=p.page===p.pdf.numPages
   key('minus').disabled=p.scale<=.5;key('plus').disabled=p.scale>=3
   try{
    const page=await p.pdf.getPage(p.page)
    if(token!==id||stamp!==p.render)return
    const normal=page.getViewport({scale:1})
    const width=Math.max(80,Math.min($('sheet').clientWidth-32,($('sheet').clientHeight-30)*normal.width/normal.height))*p.scale
    const viewport=page.getViewport({scale:width/page.getViewport({scale:1}).width})
    const ratio=Math.min(2,Math.sqrt(10000000/(viewport.width*viewport.height)),10000/viewport.height)
    const tmp=document.createElement('canvas');tmp.width=viewport.width*ratio;tmp.height=viewport.height*ratio
    p.task=page.render({canvasContext:tmp.getContext('2d'),viewport,transform:[ratio,0,0,ratio,0,0]})
    await p.task.promise
    if(token!==id||stamp!==p.render)return
    canvas.width=tmp.width;canvas.height=tmp.height;canvas.getContext('2d').drawImage(tmp,0,0)
    canvas.style.width=width+'px';canvas.hidden=false;$('hint').hidden=true;$('sheet').scrollTo(0,0)
    canvas.setAttribute('aria-label','Strana '+p.page+' z '+p.pdf.numPages)
   }catch{if(token===id&&stamp===p.render)error('Stranu nelze zobrazit. Otevři PDF v nové kartě.')}
  }
  key('prev').onclick=()=>{p.page--;paint()};key('next').onclick=()=>{p.page++;paint()}
  key('minus').onclick=()=>{p.scale-=.25;paint()};key('plus').onclick=()=>{p.scale+=.25;paint()}
  $('scale').onclick=()=>{p.scale=1;paint()}
  key('large').onclick=()=>{const big=panel.classList.toggle('large');key('large').innerHTML=glyph(big?'Shrink':'Expand');key('large').setAttribute('aria-label',key('large').dataset.axTip=big?'Zmenšit náhled':'Zvětšit náhled');$('body').scrollTop=0;paint()}
  ;(async()=>{
   try{
    p.blob=await read(d,p.controller.signal)
    if(token!==id)return
    fields()
    const m=await renderer(base),data=await p.blob.arrayBuffer()
    if(token!==id)return
    p.loading=m.getDocument({data,isEvalSupported:false,useWorkerFetch:false,useWasm:false,useSystemFonts:true})
    p.pdf=await p.loading.promise
    if(token!==id)return
    $('paging').hidden=false;paint()
   }catch(e){
    if(token!==id)return
    if(e.name==='InvalidPDFException'){d.state=2;d.reason='Neplatné PDF.'}
    fields();error(e.name==='PasswordException'?'Dokument vyžaduje heslo. Otevři jej v nové kartě.':d.reason||'Náhled není dostupný. Otevři PDF v nové kartě.')
   }
  })()
 }
 change()
}
