import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams, useOutletContext } from 'react-router-dom';
import { paths } from '../routes/paths.js';
import { getEvent } from '../api/events.js';
import { getJournal, getJournalDates, createVisit, saveVisit, resetVisit, updateUnplanned, deleteUnplanned, uploadPhotos, updatePhoto, deletePhoto } from '../api/journal.js';
import { useApiData } from '../lib/useApiData.js';
import { journalPhotoAccept, prepareJournalPhotos } from '../lib/journalPhotos.js';

const categories = { sightseeing: 'Sightseeing', food_drink: 'Food & drink', activities: 'Activities', other: 'Other' };
const input = 'w-full rounded-lg border border-[#d8c7b3] bg-white/85 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-300';
const actionBase = 'inline-flex min-h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-semibold leading-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a95232] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none';
const button = `${actionBase} border-[#dbc9b6] bg-[#fffcf7] text-[#704d39] hover:border-[#c5a48a] hover:bg-[#f6e9db] active:bg-[#f0dfcd]`;
const primary = `${actionBase} border-transparent bg-[#a94b2d] text-white shadow-[0_2px_5px_#8e48252b] hover:bg-[#893a22] active:bg-[#73311e]`;
const toolbarButton = `${actionBase} border-transparent bg-transparent text-[#704d39] hover:bg-[#f3e5d5] active:bg-[#ecdbc8]`;
const headerAction = 'h-11 w-[156px] px-3 py-2';
const toolbarActive = 'border-[#cba78d] bg-[#f0e0d0] text-[#763b24]';
const card = 'rounded-xl border border-[#d9d3ce] bg-white/60 p-4';
const dateObject = date => new Date(`${date}T00:00:00Z`);
const shortDate = date => dateObject(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const longDate = date => dateObject(date).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const formatMoney = (cents, currency) => cents == null ? '—' : new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100);
const amount = cents => cents == null ? '' : (cents / 100).toFixed(2);
const uid = () => crypto.randomUUID();

function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function tripDates(trip, extraDates) {
  const dates = [];
  const d = dateObject(trip.startDate);
  while (d.toISOString().slice(0, 10) <= trip.endDate) {
    dates.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return [...new Set([...dates, ...extraDates])].sort();
}
function Icon({ name, className = 'h-5 w-5' }) {
  const shapes = {
    edit: <><path d="m16 3 5 5L8 21l-6 1 1-6L16 3Z"/><path d="m13 6 5 5"/></>,
    save: <><path d="M4 3h13l4 4v14H3V3h1Z"/><path d="M7 3v7h10V3M7 21v-7h10v7"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6M17 2v6M3 11h18"/></>,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    coins: <><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 10c0 4 16 4 16 0M4 15c0 4 16 4 16 0"/></>,
    wallet: <><rect x="3" y="6" width="18" height="15" rx="3"/><path d="m4 6 12-4 2 4M21 12h-6a2 2 0 0 0 0 4h6"/></>,
    receipt: <><path d="M5 3h14v18l-3-2-4 2-4-2-3 2V3ZM8 8h8M8 12h8M8 16h5"/></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="2"/><path d="m3 18 6-6 4 4 3-5 5 7"/></>,
    palette: <><path d="M12 3a9 9 0 1 0 0 18h1a2 2 0 0 0 1-3.7 1 1 0 0 1 .6-1.8H17A5 5 0 0 0 22 10c0-4-4-7-10-7Z"/><circle cx="7.5" cy="10" r=".9"/><circle cx="11" cy="6.8" r=".9"/><circle cx="15.5" cy="7.5" r=".9"/></>,
    plus: <path d="M12 5v14M5 12h14"/>,
    trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5"/></>,
    more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
    grip: <>{[6,12,18].flatMap(y=>[9,15].map(x=><circle key={`${x}-${y}`} cx={x} cy={y} r="1.15" fill="currentColor" stroke="none"/>))}</>,
    left: <path d="m15 5-7 7 7 7"/>, right: <path d="m9 5 7 7-7 7"/>, check: <path d="m4 12 5 5L20 6"/>,
  };
  return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{shapes[name]}</svg>;
}
// Presentation preferences are deliberately local to a trip and browser.
const defaultAppearance = { font:'original', ink:'#142c4d', paper:'#fffdf6' };
const fontChoices = {
  original:{label:'Original journal',family:'inherit'},
  classic:{label:'Classic · Georgia',family:'Georgia, "Times New Roman", serif'},
  modern:{label:'Modern · Sans',family:'Arial, Helvetica, sans-serif'},
  handwritten:{label:'Handwritten',family:'"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive'},
  typewriter:{label:'Typewriter',family:'"Courier New", Courier, monospace'},
  book:{label:'Book · Palatino',family:'Palatino, "Palatino Linotype", "Book Antiqua", Georgia, serif'},
};
const appearanceKey=id=>`jadoo:journal:appearance:v1:${id}`;
// Journal order is a view preference, independent of Itinerary's planned sortOrder.
const journalOrderKey=id=>`jadoo:journal:day-order:v1:${id}`;
function readJournalOrders(id){
  try{
    const saved=JSON.parse(localStorage.getItem(journalOrderKey(id))||'null');
    if(saved&&typeof saved==='object'&&!Array.isArray(saved)){
      return Object.fromEntries(Object.entries(saved).filter(([day,ids])=>/^\d{4}-\d{2}-\d{2}$/.test(day)&&Array.isArray(ids)&&ids.every(id=>typeof id==='string')));
    }
  }catch{/* A storage error should not prevent journal access. */}
  return {};
}
function applyJournalOrder(events,ids){
  if(!ids?.length)return events;
  const remaining=new Map(events.map(event=>[event.id,event]));
  const ordered=[];
  for(const id of ids){
    if(remaining.has(id)){ordered.push(remaining.get(id));remaining.delete(id);}
  }
  // Keep newly added events visible and append them after the custom order.
  return [...ordered,...remaining.values()];
}
function moveJournalEvent(events,sourceId,beforeId){
  const ids=events.map(event=>event.id);
  if(!ids.includes(sourceId)||sourceId===beforeId||(beforeId!=null&&!ids.includes(beforeId)))return ids;
  const next=ids.filter(id=>id!==sourceId);
  next.splice(beforeId==null?next.length:next.indexOf(beforeId),0,sourceId);
  return next;
}
const validColor=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
function readAppearance(id){
  try{
    const saved=JSON.parse(localStorage.getItem(appearanceKey(id))||'null');
    if(saved&&typeof saved==='object')return {font:Object.hasOwn(fontChoices,saved.font)?saved.font:'original',ink:validColor(saved.ink)?saved.ink:defaultAppearance.ink,paper:validColor(saved.paper)?saved.paper:defaultAppearance.paper};
  }catch{/* Use the original design if storage is unavailable. */}
  return {...defaultAppearance};
}
const journalAppearanceCSS=`
  .journal-personalized[data-custom-font="true"],
  .journal-personalized[data-custom-font="true"] .font-serif,
  .journal-personalized[data-custom-font="true"] .font-sans,
  .journal-personalized[data-custom-font="true"] input,
  .journal-personalized[data-custom-font="true"] textarea,
  .journal-personalized[data-custom-font="true"] select,
  .journal-personalized[data-custom-font="true"] button {font-family:var(--journal-font);}
  .journal-personalized[data-custom-ink="true"] :is(.journal-ink,.journal-field-label) {color:var(--journal-ink);}
  .journal-personalized[data-custom-ink="true"] .journal-body-ink {color:var(--journal-body-ink);}
  .journal-personalized[data-custom-ink="true"] .journal-body-ink :is(input,textarea,select,.journal-expense-add,.journal-expense-hint) {color:var(--journal-body-ink);}
  .journal-personalized[data-custom-ink="true"] .journal-body-ink :is(input,textarea)::placeholder {color:var(--journal-body-ink);opacity:.65;}
  .journal-personalized[data-custom-ink="true"] .journal-field :is(input:not([type="color"]),textarea,select) {color:var(--journal-body-ink);}
  .journal-personalized[data-custom-ink="true"] .journal-field :is(input,textarea)::placeholder {color:var(--journal-body-ink);opacity:.65;}
  .journal-personalized[data-custom-paper="true"] .journal-notebook,
  .journal-personalized[data-custom-paper="true"] .journal-note {background:var(--journal-paper) !important;}
  .journal-personalized .journal-cost-estimate {background:var(--journal-estimate-paper);}
  .journal-personalized .journal-cost-actual {background:var(--journal-actual-paper);}
  .journal-personalized .journal-detail-paper {background:var(--journal-paper, #fff1df);}
  .journal-personalized[data-custom-paper="false"] .journal-detail-paper {background:#fffaf4;}
  .journal-personalized[data-custom-paper="false"] .journal-plan-note {background:#f5f4f1;}
  .journal-personalized[data-custom-ink="true"] .journal-detail-ink {color:var(--journal-ink);}
  .journal-personalized[data-custom-ink="true"] .journal-detail-ink :is(input,textarea,select,.journal-field-label,.journal-expense-add,.journal-expense-hint) {color:var(--journal-ink);}
  .journal-personalized .journal-detail-paper input {background:transparent;border-color:color-mix(in srgb,currentColor 24%,transparent);}
  .journal-personalized[data-custom-ink="true"] .journal-detail-ink :is(input,textarea)::placeholder {color:var(--journal-ink);opacity:.65;}
  .journal-personalized .journal-cost-actual,
  .journal-personalized[data-custom-ink="true"] .journal-cost-actual.journal-detail-ink {color:var(--journal-actual-ink);}
  .journal-personalized .journal-cost-actual input,
  .journal-personalized[data-custom-ink="true"] .journal-cost-actual.journal-detail-ink input {color:var(--journal-actual-ink);}
  .journal-personalized .journal-cost-actual input::placeholder,
  .journal-personalized[data-custom-ink="true"] .journal-cost-actual.journal-detail-ink input::placeholder {color:var(--journal-actual-ink);opacity:.65;}
  .journal-personalized .journal-event-scroll {
    --journal-scroll-thumb:color-mix(in srgb,var(--journal-paper,#fff1df) 82%,black);
    --journal-scroll-thumb-hover:color-mix(in srgb,var(--journal-paper,#fff1df) 72%,black);
    scrollbar-gutter:stable;
    scrollbar-width:thin;
    scrollbar-color:var(--journal-scroll-thumb) transparent;
  }
  @supports selector(::-webkit-scrollbar) {
    .journal-personalized .journal-event-scroll {scrollbar-width:auto;scrollbar-color:auto;}
    .journal-personalized .journal-event-scroll::-webkit-scrollbar {width:5px;background:transparent;}
    .journal-personalized .journal-event-scroll::-webkit-scrollbar-track,
    .journal-personalized .journal-event-scroll::-webkit-scrollbar-corner {background:transparent;}
    .journal-personalized .journal-event-scroll::-webkit-scrollbar-thumb {background:var(--journal-scroll-thumb);border:0;border-radius:999px;}
    .journal-personalized .journal-event-scroll::-webkit-scrollbar-thumb:hover {background:var(--journal-scroll-thumb-hover);}
    .journal-personalized .journal-event-scroll::-webkit-scrollbar-button {display:none;width:0;height:0;}
  }
  .journal-personalized .journal-cost-section {container-type:inline-size;}
  .journal-personalized .journal-cost-row {display:grid;grid-template-columns:minmax(0,1fr);gap:.75rem;align-items:stretch;}
  .journal-personalized .journal-sticky-note {
    position:relative;min-width:0;isolation:isolate;
    background:color-mix(in srgb,var(--journal-paper,#fffdf6) 91%,#c6aa69);
    border:1px solid color-mix(in srgb,var(--journal-paper,#fffdf6) 73%,#9f8455);
    box-shadow:1px 3px 7px #65432115;border-radius:5px 12px 5px 5px;
  }
  .journal-personalized .journal-sticky-note::before {
    content:"";position:absolute;top:-5px;left:calc(50% - 23px);width:46px;height:13px;
    transform:rotate(-4deg);background:color-mix(in srgb,var(--journal-paper,#fffdf6) 55%,#c8a66d);opacity:.72;pointer-events:none;z-index:1;
  }
  .journal-personalized .journal-sticky-note::after {
    content:"";position:absolute;bottom:0;right:0;width:13px;height:13px;
    background:linear-gradient(135deg,transparent 50%,color-mix(in srgb,var(--journal-paper,#fffdf6) 72%,#9f8455) 51%);pointer-events:none;
  }
  .journal-personalized .journal-sticky-inner {padding:.75rem 1rem;display:flex;flex-direction:column;gap:.35rem;}
  .journal-personalized .journal-sticky-text {overflow-wrap:anywhere;white-space:pre-wrap;}
  @container (min-width:360px) {
    .journal-personalized .journal-cost-row {grid-template-columns:repeat(2,minmax(0,1fr));}
    .journal-personalized .journal-sticky-note {grid-column:1/-1;}
  }
  @container (min-width:650px) {
    .journal-personalized .journal-cost-row[data-has-notes="true"] {grid-template-columns:minmax(0,1fr) minmax(0,1fr) minmax(0,2fr);}
    .journal-personalized .journal-sticky-note {grid-column:auto;min-height:0;}
    .journal-personalized .journal-sticky-inner {position:absolute;inset:0;min-height:0;}
    .journal-personalized .journal-sticky-text {min-height:0;overflow-y:auto;scrollbar-width:thin;scrollbar-color:color-mix(in srgb,var(--journal-paper,#fffdf6) 75%,black) transparent;padding-right:.25rem;}
  }
  .journal-personalized .journal-writing {font-family:inherit;}
  .journal-personalized .journal-reflection-lines {background-image:repeating-linear-gradient(to bottom,transparent 0,transparent calc(1.9rem - 1px),currentColor calc(1.9rem - 1px),currentColor 1.9rem);opacity:.09;}
  .journal-personalized .journal-photo-arrow {opacity:.72;}
  @media (hover:hover) and (pointer:fine) {
    .journal-personalized .journal-photo-arrow {opacity:0;}
    .journal-personalized .journal-photo-frame:hover .journal-photo-arrow,
    .journal-personalized .journal-photo-frame:focus-within .journal-photo-arrow {opacity:.88;}
  }
  .journal-personalized .journal-photo-arrow:focus-visible {opacity:1;}
  @media (prefers-reduced-motion:reduce) {.journal-personalized .journal-photo-arrow {transition:none;}}
`;
const inkSwatches=[['Midnight','#142c4d'],['Coffee','#704125'],['Forest','#35584a'],['Plum','#70465e'],['Slate','#4b5563'],['Terracotta','#a34c2b']];
const paperSwatches=[['Cream','#fff1df'],['Ivory','#fffdf6'],['Rose','#fce8e7'],['Sage','#e5eee2'],['Sky','#e7eff8'],['Lavender','#eee8f6']];
function ColorChoices({label,colors,value,original,onChange}){
  return <div className="space-y-2"><p className="text-xs font-semibold uppercase tracking-wider text-[#8c6b51]">{label}</p>
    <div className="flex flex-wrap items-center gap-2">
      {colors.map(([name,color])=><button key={color} type="button" title={name} aria-label={`${label}: ${name}`} aria-pressed={value===color} onClick={()=>onChange(color)} className={`grid h-7 w-7 place-items-center rounded-full border border-[#a29485]/60 ring-offset-2 transition ${value===color?'ring-2 ring-[#b65b2a]':''}`} style={{backgroundColor:color}}>{value===color&&<span aria-hidden="true" className="rounded-full bg-white/90 px-0.5 text-xs text-[#443528]">✓</span>}</button>)}
      <label className="flex cursor-pointer items-center gap-1 text-xs text-[#70553e]"><input type="color" aria-label={`Custom ${label.toLowerCase()}`} value={value||original} onChange={e=>onChange(e.target.value)} className="h-7 w-8 cursor-pointer rounded border border-[#e0d3c6] bg-white p-0.5"/> Custom</label>
    </div>
  </div>;
}
function contrastRatio(a,b){
  const l=hex=>{const rgb=hex.slice(1).match(/../g).map(s=>parseInt(s,16)/255).map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);return rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722;};
  const x=l(a),y=l(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}
// A true hue complement, retaining saturation and lightness. Neutral paper has
// no hue, so pair it with a subtle warm tint instead of an identical grey.
function complementaryPaper(hex){
  const [r,g,b]=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255);
  const max=Math.max(r,g,b),min=Math.min(r,g,b),delta=max-min,l=(max+min)/2;
  if(delta===0)return l>.5?'#fff0e5':'#513b2d';
  const sat=delta/(1-Math.abs(2*l-1));
  let h=max===r?(g-b)/delta:max===g?(b-r)/delta+2:(r-g)/delta+4;
  h=((h*60+180)%360+360)%360;
  const c=(1-Math.abs(2*l-1))*sat,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;
  const rgb=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
  return '#'+rgb.map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('');
}
const estimatePaper=appearance=>appearance.paper||'#e5f2ff';
const actualPaper=appearance=>complementaryPaper(estimatePaper(appearance));
const estimateInk=appearance=>appearance.ink||'#29465f';
function actualInk(appearance){
  const hex=estimateInk(appearance);
  const [r,g,b]=hex.slice(1).match(/../g).map(v=>parseInt(v,16));
  // A neutral ink has no hue to rotate; keep its lightness and neutrality.
  return r===g&&g===b?hex:complementaryPaper(hex);
}
function AppearancePanel({value,onChange,onClose,notice}){
  const change=(key,next)=>onChange({...value,[key]:next});
  const lowContrast=[value.paper||'#fff1df','#ffffff'].some(bg=>contrastRatio(value.ink||'#15263e',bg)<4.5||(value.ink&&contrastRatio(actualInk(value),bg)<4.5))||contrastRatio(estimateInk(value),estimatePaper(value))<4.5||contrastRatio(actualInk(value),actualPaper(value))<4.5;
  return <section id="journal-appearance" aria-label="Customize journal" className="mb-5 rounded-2xl border border-[#e2c9b0] bg-[#fffcf7] p-4 shadow-sm sm:p-5">
    <div className="mb-4 flex flex-wrap items-start justify-between gap-2"><div><h3 className="journal-ink font-serif text-xl font-bold text-[#793b19]">Make it yours</h3><p className="mt-1 text-xs text-[#8c6b51]">Choose your journal's type, ink and paper. Headings use your selected ink; journal content uses its complementary ink. The two cost cards keep their complementary colors. Changes are saved on this browser for this trip.</p></div></div>
    <div className="grid gap-4 xl:grid-cols-[1fr_0.75fr]">
      <div className="space-y-4"><label className="block space-y-1"><span className="text-xs font-semibold uppercase tracking-wider text-[#8c6b51]">Font style</span><select className={`${input} max-w-sm`} value={value.font} onChange={e=>change('font',e.target.value)}>{Object.entries(fontChoices).map(([key,choice])=><option key={key} value={key}>{choice.label}</option>)}</select></label>
      <ColorChoices label="Ink color" colors={inkSwatches} value={value.ink} original="#142c4d" onChange={v=>change('ink',v)}/>
      <ColorChoices label="Paper color" colors={paperSwatches} value={value.paper} original="#fffdf6" onChange={v=>change('paper',v)}/></div>
      <div className="flex flex-col justify-between rounded-xl border border-[#e3c9b0] p-4 shadow-sm" style={{background:value.paper||'linear-gradient(105deg,#fff7e9,#fae6cd)',color:value.ink||'#15263e',fontFamily:value.font==='original'?'Georgia, serif':fontChoices[value.font].family}}><div><p className="text-[10px] uppercase tracking-[0.18em] opacity-70">A little preview</p><h4 className="mt-3 text-2xl font-bold italic">Dear travel diary,</h4><p className="journal-body-ink mt-3 text-sm leading-relaxed">Today I found a little corner of the world that felt like home.</p></div><div className="journal-body-ink mt-5 border-t border-current/20 pt-2 text-xs italic">Your memories, your own style.</div></div>
    </div>
    {lowContrast&&<p role="status" className="mt-3 text-xs text-amber-800">This ink and paper combination may be difficult to read. Try a darker ink or lighter paper.</p>}
    {notice&&<p role="status" className="mt-2 text-xs text-amber-800">{notice}</p>}
    <div className="mt-4 flex flex-wrap justify-end gap-2"><button type="button" className={primary} onClick={onClose}><Icon name="check" className="h-4 w-4"/> Done</button><button type="button" className={`${button} text-[#795236]`} onClick={()=>onChange({...defaultAppearance})}>Reset to original</button></div>
  </section>;
}

// Original, simplified line drawings: no remote image service or additional API key.
// Unknown destinations get a neutral travel illustration, not a mislabeled monument.
const landmarkArt={
  IT:{name:'Colosseum',paths:['M14 86V40Q60 9 166 34V86M14 57Q75 33 166 50M14 70Q75 49 166 66M14 40Q75 15 166 34','M25 85V73q5-9 10-2v14m12 0V66q6-10 12-3v25m12 0V61q6-10 12-2v29m13 0V60q6-10 12 0v28m13 0V63q6-9 12 2v23m12 0V69q6-7 12 2v14','M26 53v-7m21 0v-6m23 3v-8m25 6v-8m24 9v-8m23 11v-7M8 87H173']},
  GB:{name:'Big Ben',paths:['M72 87V31H108V87M67 31H113L107 25H73ZM75 25V17H105V25M82 17L90 3 98 17M90 3V0','M79 87V59H101V87M82 65V83M90 65V83M98 65V83M78 34H102V55H78Z','M72 66H46V87M46 72H17V87M108 66H134V87M134 72H164V87M12 87H168'],circles:[[90,44.5,8]],extra:'M90 39v6l4 2'},
  FI:{name:'Helsinki Cathedral',paths:['M10 88H170M16 83H164M23 78H157M32 78V52H148V78M43 52L90 32 137 52ZM47 78V54M61 78V54M76 78V54M90 78V54M104 78V54M119 78V54M133 78V54','M75 36V27Q90 0 105 27V36M90 10V2M86 5H94M41 48V34Q49 20 57 34V44M123 44V34Q131 20 139 34V48M49 23V17M131 23V17']},
  FR:{name:'Eiffel Tower',paths:['M29 88Q66 58 80 15H100Q114 58 151 88M57 88Q77 64 90 62Q103 64 123 88M80 15H100M84 15L90 1 96 15M69 40H111M51 65H129M41 78H139','M69 40L108 53 51 65M111 40L72 53 129 65M29 88H151M78 20L102 34M102 20L78 34']},
  US:{name:'Statue of Liberty',paths:['M66 88H116M72 88V73H110V88M80 73V65H103V73M83 65L78 48 84 34H99L106 65M84 34L67 25 61 8H56L61 31 80 44M58 8V3M53 3Q58-4 63 3M99 39L111 45 108 59 103 56','M87 34V29M96 34V29M83 20Q90 12 99 20V29H83ZM83 19L79 12M88 17V7M94 17L98 8M99 20L106 15M85 48L98 64M90 41L102 56']},
  CN:{name:'Temple of Heaven',paths:['M20 88H160M30 82H150M42 76H138M54 76V61H126V76M43 61Q72 54 90 42Q108 54 137 61ZM62 48V38H118V48M53 38Q76 31 90 20Q104 31 127 38ZM72 24V17H108V24M65 17Q84 10 90 4Q96 10 115 17ZM90 4V0','M62 76V65M76 76V65M90 76V65M104 76V65M118 76V65M72 44V39M84 41V39M96 41V39M108 44V39']},
  JP:{name:'Himeji Castle',paths:['M15 88H165M30 88V72H150V88M43 72V61H137V72M26 61Q48 62 62 48H118Q132 62 154 61ZM53 48V36H127V48M41 36Q61 38 70 24H110Q119 38 139 36ZM65 24V16H115V24M55 16Q78 17 90 4Q102 17 125 16Z','M62 66H72M83 66H97M108 66H118M71 42H81M99 42H109M82 20H98M52 76V85M71 76V85M90 76V85M109 76V85M128 76V85']},
  IN:{name:'Taj Mahal',paths:['M9 88H171M45 88V56H135V88M57 56V44Q90 8 123 44V56M90 23V10M80 88V69Q90 54 100 69V88M60 88V70H72V88M108 88V70H120V88','M18 88V38H29V88M15 38Q23 24 32 38ZM148 88V38H159V88M145 38Q153 24 162 38ZM23 27V19M153 27V19M18 57H29M148 57H159']},
  AU:{name:'Sydney Opera House',paths:['M8 88H172M17 79H164L156 87H25ZM34 78Q47 47 75 14Q103 48 108 78M58 78Q75 38 102 26Q126 51 132 78M102 78Q118 54 143 43Q153 62 156 78M75 14Q67 47 58 78M102 26Q99 54 88 78M143 43L131 78M23 83H160']},
  ES:{name:'Sagrada Família',paths:['M19 88H161M33 88V34L40 8 47 34V88M58 88V25L66 2 74 25V88M106 88V25L114 2 122 25V88M133 88V34L140 8 147 34V88M74 50L90 30 106 50M80 88V68Q90 53 100 68V88','M40 37V65M66 29V58M114 29V58M140 37V65M47 66H58M122 66H133M33 78H47M58 72H74M106 72H122M133 78H147']},
  DE:{name:'Brandenburg Gate',paths:['M13 88H167M19 81H161M29 81V42H151V81M23 42H157V33H23ZM30 33H150V27H30ZM45 27V19H135V27M77 19V10H103V19M82 10L88 5 92 10 98 5','M39 43V81M55 43V81M72 43V81M90 43V81M108 43V81M125 43V81M141 43V81']},
  NL:{name:'Dutch windmill',paths:['M12 88H168M65 88L74 37H106L115 88M70 37L90 17 110 37M90 17V8M84 88V72H96V88M79 59H101M90 37L53 9 47 17 90 43 125 74 132 67 90 37M90 37L123 9 130 16 90 43 55 75 48 67 90 37']},
  AE:{name:'Burj Khalifa',paths:['M30 88H150M53 88V64H65V47H75V34H82V20H88V2H92V20H98V34H105V47H115V64H127V88M65 65V88M75 48V88M82 35V88M98 35V88M105 48V88M115 65V88M53 73H65M115 73H127']},
  EG:{name:'Pyramids of Giza',paths:['M4 88H176M12 83L60 20 109 83ZM60 20L73 83M83 83L130 35 170 83ZM130 35L145 83M23 68H97M34 53H85M47 37H72M98 68H158M113 53H145']},
  CA:{name:'CN Tower',paths:['M18 88H162M76 88L85 40H95L104 88M82 40H98M70 35H110L103 42H77ZM76 35L82 27H98L104 35M88 27V10H92V27M90 10V0M25 88V75H44V88M123 88V67H143V88']},
};
const genericArt={name:null,paths:['M15 83H165M28 75Q45 52 65 75T105 75 145 75M90 6V52M67 29H113M74 13L106 45M106 13L74 45','M90 13L98 29 90 45 82 29ZM31 57Q45 48 60 57M120 57Q135 48 149 57'],circles:[[90,29,24]]};
function destinationArt(trip){const code=(trip.countryCode||'').trim().toUpperCase();return {code,art:landmarkArt[code]||genericArt,country:trip.countryName||trip.city||'Your destination'};}
function LandmarkDrawing({art,className=''}){
  return <svg aria-hidden="true" viewBox="0 -4 180 96" className={className} fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke">{art.paths.map((d,i)=><path key={i} d={d}/>)}{art.circles?.map(([cx,cy,r],i)=><circle key={i} cx={cx} cy={cy} r={r}/>)}{art.extra&&<path d={art.extra}/>}</svg>;
}
function DestinationStamp({trip}){
  const {code,art,country}=destinationArt(trip);
  return <div className="relative w-[78px] shrink-0 rotate-6 p-[5px] text-[#966a49] drop-shadow-sm" title={country} style={{background:'radial-gradient(circle at 5px 5px, transparent 3px, #fffaf1 3.5px) -5px -5px / 10px 10px',backgroundColor:'#fffaf1',border:'1px dashed #cfa87e'}}><div className="border border-[#cda781] bg-[#f7e9d4] px-1 py-1 text-center"><div className="text-[7px] font-semibold tracking-[0.12em]">AIR MAIL · {code||'✦'}</div><LandmarkDrawing art={art} className="mx-auto h-8 w-full"/><div className="break-words font-serif text-[9px] font-bold uppercase leading-tight tracking-wide">{country}</div></div><svg aria-hidden="true" viewBox="0 0 42 24" className="pointer-events-none absolute -right-3 -top-1 h-6 w-10 rotate-[-12deg] text-[#986342]/35" fill="none" stroke="currentColor" strokeWidth="1"><circle cx="10" cy="12" r="9"/><circle cx="10" cy="12" r="6"/>{[6,12,18].map(y=><path key={y} d={`M20 ${y}q6 -4 12 0t10 0`}/>)}</svg></div>;
}
function DestinationArtwork({trip}){
  const {art,country}=destinationArt(trip);
  return <footer className="pointer-events-none mt-4 shrink-0 border-t border-dashed border-[#bb946e]/45 pt-3 text-center text-[#a27a55]" aria-label={art.name?`${art.name}, ${country}`:`Travel illustration, ${country}`}><div className="mx-auto max-w-[190px] opacity-70"><LandmarkDrawing art={art} className="mx-auto h-[80px] w-full"/></div><p className="mt-1 font-serif text-[11px] italic leading-tight">{art.name?`${art.name} · ${country}`:`Postcard from ${country}`}</p><p className="mt-1 text-[8px] uppercase tracking-[0.22em] opacity-80">{trip.city||country} · travel memories</p></footer>;
}

function DateNavigator({trip,date,dates,onDate}) {
  const index=dates.indexOf(date);
  const dayNumber=d=>Math.round((dateObject(d)-dateObject(trip.startDate))/86400000)+1;
  const inTrip=d=>d>=trip.startDate&&d<=trip.endDate;
  const currentDay=dayNumber(date);
  const start=Math.max(0,Math.min(index-1,dates.length-3));
  const visibleDates=dates.slice(start,start+3);
  const progress=inTrip(date)?currentDay/trip.totalDays:date<trip.startDate?0:1;
  const weekday=d=>dateObject(d).toLocaleDateString('en-US',{weekday:'short',timeZone:'UTC'});
  const month=d=>dateObject(d).toLocaleDateString('en-US',{month:'long',year:'numeric',timeZone:'UTC'});
  return <div className="relative mb-4 shrink-0 rounded-2xl border border-[#e3c4a4] bg-[#fffbf4] px-3 pb-3 pt-4 shadow-[0_3px_8px_#8c5b2b12]">
    <span aria-hidden="true" className="absolute -top-1.5 left-1/2 h-3 w-12 -translate-x-1/2 -rotate-3 rounded-sm bg-[#e9bd86]/70"/>
    <div className="flex items-center justify-between gap-1">
      <button type="button" aria-label="Previous day" disabled={index<=0} onClick={()=>onDate(dates[index-1])} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#e6d3bf] text-[#8c4926] transition hover:bg-[#fae4cc] disabled:opacity-30"><Icon name="left" className="h-4 w-4"/></button>
      <div className="min-w-0 text-center"><p className="journal-body-ink text-[10px] font-semibold uppercase tracking-[0.17em] text-[#9b7155]">{month(date)}</p><p className="journal-ink mt-0.5 font-serif text-xl font-bold tabular-nums text-[#793b19]">{inTrip(date)?`Day ${currentDay} of ${trip.totalDays}`:'Extra journal day'}</p></div>
      <button type="button" aria-label="Next day" disabled={index<0||index>=dates.length-1} onClick={()=>onDate(dates[index+1])} className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-[#e6d3bf] text-[#8c4926] transition hover:bg-[#fae4cc] disabled:opacity-30"><Icon name="right" className="h-4 w-4"/></button>
    </div>
    <div className="mt-3 grid grid-cols-3 gap-1.5" aria-label="Nearby journal dates">
      {visibleDates.map((d,slot)=>{const active=d===date;return <button type="button" key={slot} aria-current={active?'date':undefined} aria-label={`${longDate(d)}, ${inTrip(d)?`day ${dayNumber(d)}`:'extra day'}`} onClick={()=>{if(!active)onDate(d);}} className={`flex min-w-0 flex-col items-center rounded-xl border px-1 py-2 transition-colors duration-200 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b65b2a] ${active?'border-[#bc5e2e] bg-[#bc5e2e] text-white shadow-[0_3px_5px_#ac673d35]':'border-[#efdfcd] bg-[#fff6e9] text-[#805333] hover:border-[#c98b60] hover:bg-[#fae5cf]'}`}><span className="text-[10px] font-medium uppercase tracking-wide">{weekday(d)}</span><span className={`${active?'':'journal-ink'} font-serif text-2xl font-bold leading-tight`}>{Number(d.slice(8))}</span><span className={`text-[10px] ${active?'text-white/85':'journal-body-ink text-[#a18065]'}`}>{inTrip(d)?`Day ${dayNumber(d)}`:'Extra'}</span></button>;})}
    </div>
    <div className="mt-3 h-1 overflow-hidden rounded-full bg-[#efdfcd]" role="progressbar" aria-label="Trip day progress" aria-valuemin={0} aria-valuemax={trip.totalDays} aria-valuenow={Math.round(progress*trip.totalDays)}><div className="h-full rounded-full bg-[#cf8654] transition-[width] duration-300 ease-out motion-reduce:transition-none" style={{width:`${progress*100}%`}}/></div>
    <label className="journal-body-ink mt-2 flex items-center gap-1.5 text-[#91694e]"><Icon name="calendar" className="h-3.5 w-3.5 shrink-0"/><span className="shrink-0 text-[11px] font-medium">Jump to</span><select aria-label="Journal date" className="journal-body-ink min-w-0 flex-1 cursor-pointer rounded-md border border-[#efdfcd] bg-white/70 px-1 py-1 text-xs text-[#795236]" value={date} onChange={e=>onDate(e.target.value)}>{dates.map(d=><option key={d} value={d}>{shortDate(d)} · {inTrip(d)?`Day ${dayNumber(d)}`:'Extra day'}</option>)}</select></label>
  </div>;
}
// All entries can be edited; only unplanned entries may be deleted.
function JournalEventRow({event,money,selected,canAct,canReorder,dragging,dropBefore,onDragStart,onDragEnd,onMove,opened,onOpen,onClose,onSelect,onEdit,onDelete}) {
  const skipped=event.status==='skipped';
  const unplanned=event.origin==='unplanned';
  const checked=event.status==='visited'&&!unplanned;
  const dot=skipped?'bg-[#a1a1aa]':unplanned?'bg-[#e77932]':checked?'bg-[#368151]':'bg-[#527fa7]';
  const actual=event.visit?.actualCostCents;
  return <div data-journal-event-id={event.id} className={`group/event relative mb-0.5 min-w-0 rounded-xl transition-opacity ${dragging?'opacity-40':''}`} onContextMenu={canAct?e=>{e.preventDefault();if(unplanned)onOpen();else onEdit();}:undefined}>
    {dropBefore&&<span aria-hidden="true" className="pointer-events-none absolute inset-x-1 -top-0.5 z-20 h-[2px] rounded-full bg-[#a94b2d]"/>}
    <div className="relative flex min-w-0 items-stretch">
      <button type="button" onClick={onSelect} onKeyDown={e=>{if(canAct&&(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))){e.preventDefault();onOpen();}}} aria-pressed={selected} className={`flex min-w-0 flex-1 items-center gap-3 rounded-xl border px-3 py-3 text-left transition ${selected?'border-[#f46b23] bg-[#ffead7] shadow-sm':'border-transparent border-b-[#e1cdb8] hover:bg-[#fff7e8]'} ${skipped?'text-[#77716d]':''} ${canReorder?'pr-[62px]':canAct?'pr-9':''}`}>
        <span aria-hidden="true" className={`grid h-4 w-4 shrink-0 place-items-center rounded-full ${dot}`}>{checked&&<Icon name="check" className="h-3 w-3 text-white"/>}</span>
        <span className="min-w-0"><span className={`block break-words font-serif text-lg font-bold leading-tight journal-ink ${skipped?'line-through':''}`}>{unplanned?'✦ ':''}{event.name}</span><span className={`mt-1 block text-sm ${skipped?'text-[#817b75]':event.status==='visited'?'text-[#008635]':'journal-body-ink text-slate-600'}`}>{skipped?'Skipped':`${unplanned?'Unplanned':event.status==='visited'?'Visited':'Planned'} · ${actual==null?'Cost not recorded':`${money(actual)} recorded`}`}</span></span>
      </button>
      {canReorder&&<button type="button" draggable aria-label={`Reorder ${event.name}. Use up or down arrow keys.`} title="Drag to reorder · ↑ / ↓" onDragStart={onDragStart} onDragEnd={onDragEnd} onKeyDown={e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();e.stopPropagation();onMove(e.key==='ArrowUp'?-1:1);}}} className={`absolute right-8 top-1/2 -translate-y-1/2 cursor-grab rounded-md p-1 text-[#92775e] transition-opacity hover:bg-[#f3e2cf] active:cursor-grabbing focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[#a95232] ${dragging?'opacity-100':'opacity-60 sm:opacity-0 sm:group-hover/event:opacity-100 sm:group-focus-within/event:opacity-100'}`}><Icon name="grip" className="pointer-events-none h-4 w-4"/></button>}
      {canAct&&<button type="button" aria-label={`More options for ${event.name}`} aria-expanded={opened} aria-controls={opened?`journal-actions-${event.id}`:undefined} title="Visit options" onClick={opened?onClose:onOpen} className={`absolute right-1 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-[#92775e] transition hover:bg-[#f3e2cf] hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[#a95232] ${opened?'bg-[#f3e2cf] opacity-100':'opacity-70 sm:opacity-0 sm:group-hover/event:opacity-100 sm:group-focus-within/event:opacity-100'}`}><Icon name="more" className="h-4 w-4"/></button>}
    </div>
    {canAct&&opened&&<div id={`journal-actions-${event.id}`} role="group" aria-label={`Actions for ${event.name}`} className="relative z-10 ml-auto mt-1 mb-2 w-36 rounded-xl border border-[#e6d8c8] bg-[#fffaf3] p-1 shadow-[0_3px_12px_#79523618]">
      <button type="button" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-[#704d39] hover:bg-[#f3e5d5] focus-visible:outline-2 focus-visible:outline-[#a95232]" onClick={onEdit}><Icon name="edit" className="h-4 w-4"/> Edit</button>
      {unplanned&&<><div className="mx-2 h-px bg-[#e6d8c8]"/><button type="button" className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-[#9b3932] hover:bg-[#f8e4df] focus-visible:outline-2 focus-visible:outline-[#a24c42]" onClick={onDelete}><Icon name="trash" className="h-4 w-4"/> Delete</button></>}
    </div>}
  </div>;
}
function EventList({ trip, events, date, dates, selectedId, onDate, onSelect, editing, busy, loading, onEdit, onDelete, onReorder }) {
  const money = cents => formatMoney(cents, trip.currency);
  const [openId,setOpenId]=useState(null);
  const listRef=useRef(null);
  const dragRef=useRef(null);
  const [dragId,setDragId]=useState(null);
  const [dropTarget,setDropTarget]=useState(null);
  const [reorderAnnouncement,setReorderAnnouncement]=useState('');
  const canReorder=!editing&&!busy&&!loading&&events.length>1;
  function clearDrag(){dragRef.current=null;setDragId(null);setDropTarget(null);}
  useEffect(()=>{setOpenId(null);clearDrag();setReorderAnnouncement('');},[date,editing,busy,loading]);
  function startDrag(e,eventId){
    if(!canReorder){e.preventDefault();return;}
    dragRef.current={id:eventId};
    e.dataTransfer.effectAllowed='move';
    e.dataTransfer.setData('text/plain',eventId);
    const row=e.currentTarget.closest('[data-journal-event-id]');
    if(row){const rect=row.getBoundingClientRect();e.dataTransfer.setDragImage(row,e.clientX-rect.left,e.clientY-rect.top);}
    setOpenId(null);setDragId(eventId);setDropTarget(null);
  }
  function targetAt(y){
    const source=dragRef.current?.id;
    const rows=Array.from(listRef.current?.querySelectorAll('[data-journal-event-id]')??[]).filter(row=>row.dataset.journalEventId!==source);
    const before=rows.find(row=>{const rect=row.getBoundingClientRect();return y<rect.top+rect.height/2;});
    return {beforeId:before?.dataset.journalEventId??null};
  }
  function handleDragOver(e){
    if(!canReorder||!dragRef.current)return;
    e.preventDefault();e.dataTransfer.dropEffect='move';
    const target=targetAt(e.clientY);
    setDropTarget(old=>old&&old.beforeId===target.beforeId?old:target);
  }
  function commitMove(source,before){
    const next=moveJournalEvent(events,source,before);
    if(next.every((id,index)=>id===events[index].id))return;
    onReorder(next);
    setReorderAnnouncement(`${events.find(event=>event.id===source)?.name??'Event'} moved to position ${next.indexOf(source)+1} of ${next.length}.`);
  }
  function handleDrop(e){
    if(!canReorder||!dragRef.current)return;
    e.preventDefault();
    const source=dragRef.current.id;
    const target=targetAt(e.clientY);
    clearDrag();commitMove(source,target.beforeId);
  }
  function keyboardMove(source,direction){
    if(!canReorder)return;
    const index=events.findIndex(event=>event.id===source);
    const dest=index+direction;
    if(index<0||dest<0||dest>=events.length)return;
    setOpenId(null);
    commitMove(source,direction<0?events[dest].id:events[dest+1]?.id??null);
  }
  useEffect(()=>{
    if(!openId)return;
    const outside=e=>{if(!listRef.current?.contains(e.target))setOpenId(null);};
    const escape=e=>{if(e.key==='Escape')setOpenId(null);};
    document.addEventListener('pointerdown',outside);
    document.addEventListener('keydown',escape);
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[openId]);
  return <aside className={`journal-notebook relative rounded-[22px] border border-[#e1bb96] bg-[#fff2df] shadow-[0_7px_15px_#65432126,inset_4px_0_0_#e9caa3] ${editing ? 'min-h-[640px]' : 'min-h-[640px] self-stretch'}`} style={{ backgroundImage: 'linear-gradient(115deg,#f9e8d2,#fff9ef 65%,#f8e6cf)' }}>
    <div aria-hidden="true" className="pointer-events-none absolute -left-3 top-9 bottom-8 flex flex-col justify-between overflow-hidden">{Array.from({length:13},(_,i)=><span key={i} className="h-3 w-8 shrink-0 rounded-full border-[3px] border-[#887764] bg-transparent shadow-sm"/>)}</div>
    <div className={`flex min-h-0 flex-col py-6 pr-4 pl-8 ${editing ? '' : 'lg:absolute lg:inset-0'}`}>
    <div className="mb-5 flex shrink-0 items-center justify-between gap-2">
      <div className="min-w-0"><h3 className="journal-ink font-serif text-2xl font-bold italic text-[#793b19] underline decoration-[#c28b5a] underline-offset-8">Journal Entries</h3><p className="journal-body-ink mt-3 text-[10px] uppercase tracking-[0.14em] text-[#92775e]">Travel notebook</p></div>
      <DestinationStamp trip={trip}/>
    </div>
    <DateNavigator trip={trip} date={date} dates={dates} onDate={onDate}/>
    <div ref={listRef} className={`journal-event-scroll min-h-0 ${editing ? '' : 'lg:flex-1 lg:overflow-y-auto'} pr-2`} aria-busy={loading} onDragOver={handleDragOver} onDrop={handleDrop} onDragLeave={e=>{if(!(e.relatedTarget instanceof Node)||!e.currentTarget.contains(e.relatedTarget))setDropTarget(null);}}>
      {events.map(event=><JournalEventRow key={event.id} event={event} money={money} selected={event.id===selectedId} canAct={!editing&&!busy&&!dragId} canReorder={canReorder} dragging={dragId===event.id} dropBefore={Boolean(dragId&&dropTarget?.beforeId===event.id)} onDragStart={e=>startDrag(e,event.id)} onDragEnd={clearDrag} onMove={direction=>keyboardMove(event.id,direction)} opened={openId===event.id} onOpen={()=>setOpenId(event.id)} onClose={()=>setOpenId(null)} onSelect={()=>{setOpenId(null);onSelect(event.id);}} onEdit={()=>{setOpenId(null);onEdit(event.id);}} onDelete={()=>{setOpenId(null);onDelete(event.id);}}/>)}
      {dragId&&dropTarget&&dropTarget.beforeId===null&&<div aria-hidden="true" className="mx-1 h-[2px] rounded-full bg-[#a94b2d]"/>}
      {loading && !events.length && <div className="space-y-2 px-1 py-2" role="status"><span className="sr-only">Loading journal entries…</span>{[0,1,2].map(i=><div key={i} aria-hidden="true" className="flex h-[66px] items-center gap-3 rounded-xl border border-current/5 px-3"><span className="h-3 w-3 shrink-0 rounded-full bg-current/10"/><span className="flex flex-1 flex-col gap-2"><span className="h-3 w-3/4 rounded bg-current/10"/><span className="h-2.5 w-1/2 rounded bg-current/5"/></span></div>)}</div>}
      {!loading && !events.length && <p className="journal-body-ink px-3 py-6 text-sm text-[#92775e]">No events for this day.</p>}
    </div>
    {!editing&&<p aria-hidden={!events.length} className={`journal-body-ink mt-2 shrink-0 px-1 text-[10px] leading-relaxed text-[#92775e] ${events.length?'':'invisible'}`}>Drag ⋮⋮ to reorder · Right-click or use ⋯ for options.</p>}
    <span className="sr-only" role="status" aria-live="polite">{reorderAnnouncement}</span>
    <DestinationArtwork trip={trip}/>
    </div>
  </aside>;
}

function PhotoCarousel({ photos, eventName, editing, onUpload, onRemove, onCaption, onMove, selectedPhotoId, onSelectPhoto, preparingPhotos }) {
  const [failedId,setFailedId] = useState(null);
  const current = Math.max(0,photos.findIndex(photo=>photo.id===selectedPhotoId));
  const setIndex=index=>onSelectPhoto(photos[index]?.id??null);
  const activePhoto=photos[current];
  const caption=activePhoto?.caption?.trim();
  const arrow='journal-photo-arrow absolute grid h-10 w-10 place-items-center rounded-full border border-white/30 bg-black/25 text-white backdrop-blur-sm transition-opacity duration-200 hover:bg-black/45 focus-visible:outline-2 focus-visible:outline-white';
  return <div>
    <div className="journal-photo-frame group relative flex aspect-video min-h-[200px] items-center justify-center overflow-hidden rounded-2xl bg-[#ece4d9]">
      {photos.length > 0 && failedId!==photos[current].id ? <img src={photos[current].url} alt={photos[current].caption || `${eventName} photo ${current+1}`} className="h-full w-full object-cover" onError={()=>setFailedId(photos[current].id)} key={photos[current].id}/> : <div className="flex flex-col items-center gap-2 text-[#9d8d7a]"><Icon name="image" className="h-12 w-12"/><span>{photos.length?'Preview unavailable in this browser':'No photos yet'}</span></div>}
      {photos.length > 1 && <><button type="button" aria-label="Previous photo" onClick={()=>setIndex((current-1+photos.length)%photos.length)} className={`${arrow} left-3`}><Icon name="left"/></button><button type="button" aria-label="Next photo" onClick={()=>setIndex((current+1)%photos.length)} className={`${arrow} right-3`}><Icon name="right"/></button><div className="absolute bottom-3 flex gap-2 rounded-full bg-black/20 px-2 py-1">{photos.map((p,i)=><button type="button" key={p.id} aria-label={`Photo ${i+1}`} aria-pressed={i===current} onClick={()=>setIndex(i)} className={`h-3 w-3 rounded-full border border-white ${i===current?'bg-orange-500':'bg-white'}`}/>)}</div></>}
      {editing && photos.length>0 && <button type="button" onClick={()=>{const next=photos[current+1]??photos[current-1];onRemove(photos[current].id);onSelectPhoto(next?.id??null);}} className="absolute top-3 right-3 rounded-lg bg-white px-3 py-2 text-xs text-red-700 shadow">Remove photo</button>}
    </div>
    {!editing && activePhoto && caption && <div className="mx-2 mt-1.5 flex items-start justify-between gap-3 border-b border-[#e8d8c6] px-2 pb-2 text-[#795a42]"><p className="journal-body-ink min-w-0 whitespace-pre-wrap break-words font-serif text-base italic leading-relaxed">{caption}</p><span className="journal-body-ink shrink-0 pt-1 text-[10px] font-medium tabular-nums text-[#9b8673]">{String(current+1).padStart(2,'0')} / {String(photos.length).padStart(2,'0')}</span></div>}
    {editing && photos.length > 0 && <div className="mt-2 flex flex-wrap items-end gap-2">
      <div className="min-w-[140px] flex-1"><Field label="Photo caption"><input className={input} placeholder="Write a little memory…" maxLength={200} value={photos[current].caption ?? ''} onChange={e=>onCaption(photos[current].id,e.target.value)}/></Field></div>
      <button type="button" className={button} disabled={current===0} onClick={()=>{onSelectPhoto(photos[current].id);onMove(current,-1);}}>Move left</button>
      <button type="button" className={button} disabled={current===photos.length-1} onClick={()=>{onSelectPhoto(photos[current].id);onMove(current,1);}}>Move right</button>
    </div>}
    {editing && <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-orange-400 bg-white px-3 py-2 text-sm text-[#b94b16]"><Icon name="image"/> {preparingPhotos?'Preparing photos…':'Upload photos'}<input className="sr-only" type="file" accept={journalPhotoAccept} multiple disabled={preparingPhotos} onChange={e=>{const files=Array.from(e.target.files); e.target.value=''; onUpload(files);}}/></label>}
  </div>;
}

function Field({ label, children }) { return <label className="journal-field block space-y-1"><span className="journal-field-label text-sm font-semibold text-[#483e35]">{label}</span>{children}</label>; }
function expenseDraft(items = []) { return items.map(i=>({ label:i.label,quantity:String(i.quantity),unit:amount(i.unitAmountCents) })); }
function parseCents(value) {
  if (value.trim() === '') return null;
  const n=Number(value);
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim()) || !Number.isSafeInteger(Math.round(n*100)) || n<0 || n*100>2147483647) throw new Error('Enter a valid non-negative amount (up to 2 decimal places).');
  return Math.round(n*100);
}
function expenseLineCents(item) {
  const quantity=Number(item.quantity), unitAmountCents=parseCents(item.unit);
  if (!Number.isSafeInteger(quantity) || quantity<1 || quantity>2147483647 || unitAmountCents==null || !Number.isSafeInteger(quantity*unitAmountCents) || quantity*unitAmountCents>2147483647) throw new Error('Each expense needs a positive quantity and valid price.');
  return {quantity,unitAmountCents,totalCents:quantity*unitAmountCents};
}
function sumExpenseCents(items) {
  const total=items.reduce((sum,item)=>sum+expenseLineCents(item).totalCents,0);
  if(!Number.isSafeInteger(total)||total>2147483647)throw new Error('Expense total is too large.');
  return total;
}
function previewExpenseTotal(items) {
  if(!items.length)return null;
  try{return sumExpenseCents(items);}catch{return null;}
}
function ActualCostInput({draft,onChange,className=input}) {
  const automatic=draft.items.length>0;
  const total=automatic?previewExpenseTotal(draft.items):null;
  return <input aria-label="Actual cost" aria-describedby={automatic?'journal-auto-cost-hint':undefined} className={`${className} ${automatic?'cursor-default':''}`} type="number" min="0" step="0.01" readOnly={automatic} placeholder={automatic?'Complete expense details':'Not recorded'} value={automatic?amount(total):draft.cost} onChange={e=>onChange(e.target.value)}/>;
}
function buildVisit(draft) {
  if (draft.status === 'planned') return null;
  if (!draft.visitDate) throw new Error('Choose a visit date.');
  if (draft.status === 'skipped') return {status:'skipped',visitDate:draft.visitDate,visitTime:null,actualCostCents:0,expenseItems:[],reflection:draft.reflection.trim()||null};
  const expenseItems=draft.items.map(i=>{
    if (!i.label.trim()) throw new Error('Each expense needs a name.');
    return {label:i.label.trim(),...expenseLineCents(i)};
  });
  const actualCostCents=expenseItems.length?sumExpenseCents(draft.items):parseCents(draft.cost);
  return {status:'visited',visitDate:draft.visitDate,visitTime:draft.visitTime||null,actualCostCents,expenseItems,reflection:draft.reflection.trim()||null};
}
function ExpenseEditor({items,onChange,currency}) {
  const update=(index,field,value)=>onChange(items.map((i,k)=>k===index?{...i,[field]:value}:i));
  return <div className="journal-body-ink space-y-2">
    {items.map((i,k)=><div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2 sm:grid-cols-[minmax(0,1fr)_64px_86px_auto]" key={k}>
      <div className="col-span-3 sm:col-span-1"><Field label="Item"><input maxLength={200} className={input} value={i.label} onChange={e=>update(k,'label',e.target.value)}/></Field></div>
      <Field label="Qty"><input className={input} type="number" min="1" step="1" value={i.quantity} onChange={e=>update(k,'quantity',e.target.value)}/></Field>
      <Field label={`Unit (${currency})`}><input className={input} type="number" min="0" step="0.01" value={i.unit} onChange={e=>update(k,'unit',e.target.value)}/></Field>
      <button type="button" aria-label={`Remove expense ${k+1}`} className="px-1 py-2 text-red-700" onClick={()=>onChange(items.filter((_,index)=>index!==k))}>×</button>
    </div>)}
    <button type="button" disabled={items.length>=50} onClick={()=>onChange([...items,{label:'',quantity:'1',unit:''}])} className="journal-expense-add inline-flex items-center gap-1 rounded-full border border-current/20 px-3 py-1.5 text-sm font-medium text-[#be4b15] transition hover:bg-white/50 disabled:opacity-40">+ Add expense item</button>
    {items.length>0 && <div className="journal-expense-hint space-y-1 border-t border-dashed border-current/20 pt-2 text-xs" aria-live="polite"><div className="flex justify-between gap-2 font-semibold"><span className="journal-ink">Itemized total</span><span className="tabular-nums">{formatMoney(previewExpenseTotal(items),currency)}</span></div><p id="journal-auto-cost-hint" className="opacity-75">{previewExpenseTotal(items)==null?'Complete quantities and prices to calculate Actual Cost.':'Actual Cost updates automatically from these items.'}</p></div>}
  </div>;
}
function newDraft(event,date) {
  const v=event.visit;
  return {status:v?.status??'visited',visitDate:v?.visitDate??event.plannedDate??date,visitTime:v?.visitTime??'',cost:amount(v?.actualCostCents),reflection:v?.reflection??'',items:expenseDraft(v?.expenseItems),photos:[...event.photos],name:event.name,category:event.category,place:{...event.place}};
}
function Budget({estimate,actual,currency}) {
  const money = cents => formatMoney(cents, currency);
  if (estimate==null || actual==null) return null;
  const delta=actual-estimate;
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${delta>0?'bg-[#fce2d8] text-[#a83b19]':'bg-[#e2efd9] text-[#17643a]'}`}>{delta===0?'On budget':`${delta>0?'↑':'↓'} ${money(Math.abs(delta))} ${delta>0?'over':'under'} budget`}</span>;
}
function Entry({event,date,trip,onSave,onEditing,editing,busy,selectedPhotoId,onSelectPhoto,preparingPhotos,onPreparingPhotos,onPhotoError}) {
  const money = cents => formatMoney(cents, trip.currency);
  const localUrls = useRef([]);
  const active = useRef(false);
  const preparing = useRef(false);
  useEffect(()=>{
    active.current=true;
    return ()=>{
      active.current=false;
      if(preparing.current)onPreparingPhotos(false);
      localUrls.current.forEach(url=>URL.revokeObjectURL(url));
    };
  },[onPreparingPhotos]);
  const [placeBusy,setPlaceBusy]=useState(false);
  const [draft,setDraft]=useState(()=>newDraft(event,date));
  const [error,setError]=useState('');
  const set=(key,value)=>setDraft(d=>({...d,[key]:value}));
  const visit=event.visit;
  const state=editing?draft.status:event.status;
  const actual=state==='skipped'?0:editing&&state==='visited'&&draft.items.length?previewExpenseTotal(draft.items):visit?.actualCostCents;
  const statusStyle=state==='visited'?'bg-[#d7f2e1] text-[#008635]':state==='skipped'?'bg-[#e9e6e2] text-[#77716d]':'bg-[#f2e7d7] text-[#8a602f]';
  function cancel(){setDraft(newDraft(event,date));setError('');onEditing(false);}
  async function save(e){
    e.preventDefault();
    if (busy || placeBusy || preparing.current) return;
    try {
      const record=buildVisit(draft);
      const photos=draft.photos.map((p,i)=>({...p,sortOrder:i}));
      const details = event.origin==='unplanned' ? {name:draft.name.trim(),category:draft.category,place:validatedPlace(draft.place)} : {};
      if (event.origin==='unplanned' && !details.name) throw new Error('Enter an event name.');
      await onSave({...event,...details,visit:record,status:record?.status??'planned',photos,photoCount:photos.length});
      setError('');
    } catch(err){setError(err.message);}
  }
  async function upload(files){
    if (!files.length || busy || preparing.current) return;
    preparing.current=true;
    onPreparingPhotos(true);
    onPhotoError('');
    try {
      const prepared = await prepareJournalPhotos(files);
      if (!active.current) return;
      // Preview the exact files that will be persisted on Save.
      const photos=prepared.map(f=>({id:uid(),eventId:event.id,url:URL.createObjectURL(f),caption:"",mimeType:f.type,byteSize:f.size,file:f}));
      localUrls.current.push(...photos.map(p=>p.url));
      setDraft(d=>({...d,photos:[...d.photos,...photos]}));
      onSelectPhoto(photos[0].id);
    } catch(error) {
      if(active.current)onPhotoError(error.message || 'The photos could not be prepared. Please try again.');
    } finally {
      preparing.current=false;
      if(active.current)onPreparingPhotos(false);
    }
  }
  return <form id="journal-edit-form" onSubmit={save} className="min-w-0"><fieldset disabled={busy||preparingPhotos} className="min-w-0 space-y-3">
    <PhotoCarousel key={`${event.id}-${editing}`} photos={editing?draft.photos:event.photos} eventName={event.name} editing={editing} selectedPhotoId={selectedPhotoId} onSelectPhoto={onSelectPhoto} onUpload={upload} preparingPhotos={preparingPhotos} onRemove={id=>set('photos',draft.photos.filter(p=>p.id!==id))} onCaption={(id,caption)=>set('photos',draft.photos.map(p=>p.id===id?{...p,caption}:p))} onMove={(index,direction)=>{const photos=[...draft.photos];[photos[index],photos[index+direction]]=[photos[index+direction],photos[index]];set('photos',photos);}}/>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3"><h2 className={`journal-ink font-serif text-3xl font-bold text-[#142c4d] sm:text-4xl ${state==='skipped'?'line-through opacity-60':''}`}>{event.name}</h2><span className="rounded-full bg-[#f2dfc7] px-3 py-1 text-sm text-[#6f411f]">{categories[event.category]}</span>{event.origin==='unplanned'&&<span className="text-xs font-medium text-orange-600">✦ Unplanned</span>}</div>
      {editing?<Field label="Visit status"><select className={input} value={draft.status} onChange={e=>set('status',e.target.value)}><option value="visited">Visited</option>{event.origin==='planned'&&<><option value="skipped">Skipped</option><option value="planned">Planned</option></>}</select></Field>:<span className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${statusStyle}`}>{state==='visited'&&<Icon name="check"/>}{state.charAt(0).toUpperCase()+state.slice(1)}</span>}
    </div>
    <div className="journal-body-ink flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#56555a]"><span className="flex items-center gap-2"><Icon name="pin"/>{event.place.address}</span><span className="flex items-center gap-2"><Icon name="calendar"/>{visit?.visitTime?`${visit.visitTime} · `:''}{longDate(visit?.visitDate??event.plannedDate??date)}</span></div>
    {editing&&event.origin==='unplanned'&&<div className={`${card} space-y-3`}>
      <PlaceSearch onSelect={place=>set('place',place)} onBusy={setPlaceBusy}/>
      <Field label="Event name"><input required maxLength={200} className={input} value={draft.name} onChange={e=>set('name',e.target.value)}/></Field>
      <Field label="Category"><select className={input} value={draft.category} onChange={e=>set('category',e.target.value)}>{Object.entries(categories).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></Field>
      <Field label="Location / address"><input required className={input} value={draft.place.address} onChange={e=>set('place',{...draft.place,address:e.target.value,lat:'',lng:'',googlePlaceId:null,name:null})}/></Field>
      <div className="grid grid-cols-2 gap-2">{['lat','lng'].map((key,i)=><Field key={key} label={i?'Longitude':'Latitude'}><input required className={input} type="number" step="any" min={i?-180:-90} max={i?180:90} value={draft.place[key]??''} onChange={e=>set('place',{...draft.place,[key]:e.target.value,googlePlaceId:null,name:null})}/></Field>)}</div>
    </div>}
    {editing&&state!=='planned'&&<div className="grid gap-3 sm:grid-cols-2"><Field label="Visit date"><input required className={input} type="date" value={draft.visitDate} onChange={e=>set('visitDate',e.target.value)}/></Field>{state==='visited'&&<Field label="Visit time (optional)"><input className={input} type="time" value={draft.visitTime} onChange={e=>set('visitTime',e.target.value)}/></Field>}</div>}
    <section className="journal-cost-section space-y-3 pt-3" aria-label="Visit expenses and notes">
      <div className="journal-ink flex items-center gap-3 text-[#704d39]"><span className="text-[11px] font-semibold uppercase tracking-[0.18em]">Travel expenses</span><span aria-hidden="true" className="h-px flex-1 bg-current opacity-15"/><span className="journal-body-ink text-xs opacity-70">{trip.currency}</span></div>
      <div className="journal-cost-row" data-has-notes={event.origin==='planned'}>
        <div className="journal-cost-estimate journal-detail-ink flex min-w-0 flex-col rounded-2xl border border-current/10 px-3 py-2.5 text-[#29465f] sm:px-4 sm:py-3">
          <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Estimated Cost</h3><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/45"><Icon name="coins" className="h-4 w-4"/></span></div>
          <p className="mt-1 break-words font-serif text-2xl font-bold tabular-nums sm:text-3xl">{money(event.estimatedCostCents)}</p>
          <p className="mt-auto pt-1.5 text-xs opacity-75">{event.origin==='unplanned'?'Unplanned visit':'From your original plan'}</p>
        </div>
        <div className="journal-cost-actual journal-detail-ink flex min-w-0 flex-col rounded-2xl border border-current/10 px-3 py-2.5 sm:px-4 sm:py-3">
          <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">Actual Cost</h3><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/45"><Icon name="wallet" className="h-4 w-4"/></span></div>
          {editing&&state==='visited'?<ActualCostInput draft={draft} onChange={v=>set('cost',v)} className="mt-1 w-full min-w-0 rounded-lg border border-current/20 bg-transparent px-2 py-1 font-serif text-xl sm:text-2xl font-bold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-current/40"/>:<p className="mt-1 break-words font-serif text-2xl font-bold tabular-nums sm:text-3xl">{state==='planned'?'—':money(actual)}</p>}
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-1.5">{!editing&&state==='visited'&&actual!=null&&event.estimatedCostCents!=null?<Budget estimate={event.estimatedCostCents} actual={actual} currency={trip.currency}/>:<p className="text-xs opacity-75">{state==='skipped'?'Visit skipped':state==='planned'?'Not visited yet':editing?(draft.items.length?'Calculated from expense details':'Amount actually spent'):actual==null?'Not recorded':'Recorded spending'}</p>}</div>
        </div>
        {event.origin==='planned'&&<section className="journal-sticky-note journal-body-ink text-[#58483c]" aria-label="Original Notes">
          <div className="journal-sticky-inner">
            <div className="journal-ink flex shrink-0 flex-wrap items-baseline gap-x-2 gap-y-0.5"><h3 className="font-serif text-base font-bold italic">Original Notes</h3><span className="journal-body-ink text-[10px] uppercase tracking-wider opacity-70">Before the visit</span></div>
            <p tabIndex={0} className="journal-sticky-text text-sm italic leading-relaxed focus-visible:outline-2 focus-visible:outline-current/40" aria-label="Original planning note">{event.planningNote||'No original notes.'}</p>
          </div>
        </section>}
      </div>
      <section className="journal-detail-paper journal-body-ink rounded-2xl border border-current/10 p-4 text-[#58483c] sm:p-5" aria-label="Expense Details">
        <div className="journal-ink mb-3 flex items-center gap-3"><Icon name="receipt" className="h-5 w-5 shrink-0"/><h3 className="font-serif text-lg font-bold">Expense Details</h3><span aria-hidden="true" className="h-px flex-1 bg-current opacity-15"/></div>
        {editing&&state==='visited'?<ExpenseEditor currency={trip.currency} items={draft.items} onChange={v=>set('items',v)}/>:state==='skipped'||state==='planned'?<p className="text-sm opacity-70">No expenses recorded.</p>:visit?.expenseItems?.length?<div className="space-y-2"><div className="journal-ink grid grid-cols-[minmax(0,1fr)_auto] gap-3 border-b border-dashed border-current/20 pb-2 text-[11px] font-semibold uppercase tracking-wider opacity-70"><span>Item</span><span>Amount</span></div>{visit.expenseItems.map((i,k)=><div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 border-b border-dashed border-current/15 py-1.5 text-sm" key={i.id??k}><span className="break-words">{i.label}{i.quantity>1&&<span className="ml-1 text-xs opacity-70">× {i.quantity}</span>}</span><span className="font-medium tabular-nums">{money(i.totalCents??i.quantity*i.unitAmountCents)}</span></div>)}<div className="flex justify-between gap-3 pt-2 text-sm font-bold"><span className="journal-ink">Itemized total</span><span className="tabular-nums">{money(visit.expenseItems.reduce((sum,i)=>sum+(i.totalCents??i.quantity*i.unitAmountCents),0))}</span></div></div>:<p className="text-sm opacity-70">No expense details yet.</p>}
      </section>
    </section>
    <section className="journal-note journal-body-ink relative overflow-hidden rounded-2xl border border-current/10 bg-[#fff1df] p-4 text-[#704d39] sm:p-6" aria-label={state==='skipped'?'Reason for skipping':'My Reflection'}>
      <div className="mb-3"><p className="text-[10px] font-semibold uppercase tracking-[0.22em] opacity-65">A page from my diary</p><h3 className="journal-ink mt-1 font-serif text-2xl font-bold italic">{state==='skipped'?'Reason for skipping':'My Reflection'}</h3></div>
      <div className="relative"><div aria-hidden="true" className="journal-reflection-lines pointer-events-none absolute inset-0"/>{editing&&state!=='planned'?<div className="relative">
        {/* The invisible mirror grows with the text, including trailing newlines. */}
        <div aria-hidden="true" className="journal-writing invisible whitespace-pre-wrap px-1 text-base leading-[1.9rem]" style={{overflowWrap:'anywhere'}}>{draft.reflection+'\u200b'}</div>
        <textarea aria-label={state==='skipped'?'Reason for skipping':'My Reflection'} className="journal-writing absolute inset-0 block h-full w-full resize-none overflow-hidden rounded-none border-0 bg-transparent px-1 py-0 text-base leading-[1.9rem] outline-none focus-visible:ring-2 focus-visible:ring-current/30" style={{overflowWrap:'anywhere',whiteSpace:'pre-wrap'}} rows={1} maxLength={5000} placeholder="Write about your experience..." value={draft.reflection} onChange={e=>set('reflection',e.target.value)}/>
      </div>:<p className="journal-writing relative whitespace-pre-wrap break-words px-1 text-base leading-[1.9rem]">{state==='planned'?'No visit recorded yet.':visit?.reflection||'No reflection yet.'}</p>}</div>
      <div className="mt-3 flex justify-end text-[10px] font-medium uppercase tracking-[0.18em] opacity-60">{shortDate(editing&&draft.visitDate?draft.visitDate:visit?.visitDate??event.plannedDate??date)}</div>
    </section>
    {editing&&state==='planned'&&<p className="text-sm text-amber-800">Saving as Planned removes the visit and expense records. Existing photos are kept unless you remove them.</p>}
    {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {editing&&<div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#e6d8c8] pt-4"><button type="button" className={button} onClick={cancel}>Cancel</button><button type="submit" className={primary} disabled={busy||placeBusy||preparingPhotos}><Icon name="check" className="h-4 w-4"/> {preparingPhotos?'Preparing photos…':busy?'Saving…':'Save changes'}</button></div>}
  </fieldset></form>;
}

// Reuse the browser key shared with the Explore/Memories pages.
const mapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim();
let placesPromise;

function loadPlaces() {
  if (placesPromise) return placesPromise;
  if (window.google?.maps?.importLibrary) {
    return window.google.maps.importLibrary('places');
  }
  if (!mapsKey) return Promise.reject(new Error('Google Maps key is not configured.'));

  placesPromise = new Promise((resolve, reject) => {
    // A map on another page might already be loading the SDK.
    const existing = document.querySelector('script[src*="maps.googleapis.com/maps/api/js"]');
    const script = existing || document.createElement('script');
    let poll, timeout, finished = false;
    const cleanup = () => {
      clearInterval(poll);
      clearTimeout(timeout);
      script.removeEventListener('error', fail);
    };
    const fail = () => {
      if (finished) return;
      finished = true;
      cleanup();
      if (!existing) script.remove();
      reject(new Error('Google Maps could not load.'));
    };
    const ready = () => {
      if (finished || !window.google?.maps?.importLibrary) return;
      finished = true;
      cleanup();
      Promise.resolve().then(() => window.google.maps.importLibrary('places')).then(resolve, reject);
    };
    script.addEventListener('error', fail);
    poll = setInterval(ready, 100);
    timeout = setTimeout(fail, 15000);
    if (!existing) {
      // Google recommends a callback with loading=async.
      window.jadooJournalMapsReady = ready;
      const params = new URLSearchParams({ key: mapsKey, v: 'weekly', loading: 'async', callback: 'jadooJournalMapsReady' });
      script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
      script.async = true;
      document.head.appendChild(script);
    }
    ready();
  }).catch(error => { placesPromise = undefined; throw error; });
  return placesPromise;
}

function PlaceSearch({ onSelect, onBusy }) {
  const host = useRef(null);
  const callbacks = useRef({ onSelect, onBusy });
  useEffect(() => { callbacks.current = { onSelect, onBusy }; }, [onSelect, onBusy]);
  const [message, setMessage] = useState(mapsKey ? 'Loading place search…' : '');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!mapsKey) return;
    let active = true, widget, request = 0;
    const select = async ({ placePrediction }) => {
      const current = ++request;
      callbacks.current.onBusy(true);
      setFailed(false);
      setMessage('Getting location details…');
      try {
        const place = placePrediction.toPlace();
        await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location'] });
        if (!active || current !== request) return;
        if (!place.location || !place.formattedAddress) throw new Error('Incomplete location');
        callbacks.current.onSelect({
          name: place.displayName || placePrediction.text?.toString() || place.formattedAddress,
          address: place.formattedAddress,
          lat: String(place.location.lat()), lng: String(place.location.lng()),
          googlePlaceId: place.id || placePrediction.placeId,
        });
        setMessage('Location selected. You can edit the event name below.');
      } catch {
        if (active && current === request) { setFailed(true); setMessage('Could not get location details. Try another result or enter the address manually.'); }
      } finally {
        if (active && current === request) callbacks.current.onBusy(false);
      }
    };
    const fail = () => {
      if (active) { ++request; callbacks.current.onBusy(false); setFailed(true); setMessage('Place search is unavailable. Check the Maps key and enabled APIs, or enter the address manually.'); }
    };
    loadPlaces().then(({ PlaceAutocompleteElement }) => {
      if (!active || !host.current) return;
      widget = new PlaceAutocompleteElement();
      widget.setAttribute('aria-label', 'Search for a location');
      widget.style.width = '100%';
      widget.style.colorScheme = 'light';
      widget.addEventListener('gmp-select', select);
      widget.addEventListener('gmp-error', fail);
      host.current.replaceChildren(widget);
      setMessage('Type a place, restaurant, attraction, or address and choose a suggestion.');
    }).catch(fail);
    return () => {
      active = false;
      widget?.removeEventListener('gmp-select', select);
      widget?.removeEventListener('gmp-error', fail);
      widget?.remove();
    };
  }, []);
  if (!mapsKey) return <p className="rounded-lg bg-[#f5eee5] px-3 py-2 text-xs text-slate-600">Live place search is not configured. Enter an address manually or add a Google Maps browser key.</p>;
  return <div className="space-y-1"><p className="text-sm font-semibold text-[#483e35]">Search location</p><div ref={host}/><p role="status" className={`text-xs ${failed ? 'text-red-700' : 'text-slate-500'}`}>{message}</p></div>;
}

function validatedPlace(place) {
  const lat = place.lat==null||String(place.lat).trim()===''?NaN:Number(place.lat);
  const lng = place.lng==null||String(place.lng).trim()===''?NaN:Number(place.lng);
  if (!place.address?.trim() || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat)>90 || Math.abs(lng)>180) throw new Error('Choose a Google Maps result or enter a valid address and both coordinates.');
  return {...place,address:place.address.trim(),lat,lng};
}
// A single controlled address field: type to search, choose to fill, or enter manually.
function VisitLocationField({ value, selected, disabled, onChange, onSelect, onBusy }) {
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [highlight, setHighlight] = useState(-1);
  const [message, setMessage] = useState('');
  const [searching, setSearching] = useState(false);
  const [resolving, setResolving] = useState(false);
  const session = useRef(null);
  const searchVersion = useRef(0);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => {
    const version = ++searchVersion.current;
    setSuggestions([]);
    setHighlight(-1);
    setSearching(false);
    if (!mapsKey || !focused || selected || disabled || resolving || value.trim().length < 2) return;
    setMessage('');
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const { AutocompleteSuggestion, AutocompleteSessionToken } = await loadPlaces();
        if (!alive.current || version !== searchVersion.current) return;
        session.current ??= new AutocompleteSessionToken();
        const { suggestions: results } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: value.trim(), sessionToken: session.current,
        });
        if (!alive.current || version !== searchVersion.current) return;
        const predictions = results.map(result => result.placePrediction).filter(Boolean);
        setSuggestions(predictions);
        if (!predictions.length) setMessage('No matching locations. Try another search or enter the address manually.');
      } catch {
        if (alive.current && version === searchVersion.current) setMessage('Location search is unavailable. You can enter the address and coordinates manually.');
      } finally {
        if (alive.current && version === searchVersion.current) setSearching(false);
      }
    }, 300);
    return () => { clearTimeout(timer); ++searchVersion.current; };
  }, [value, focused, selected, disabled, resolving]);

  async function choose(prediction) {
    if (disabled || resolving) return;
    ++searchVersion.current;
    setSuggestions([]);
    setFocused(false);
    setHighlight(-1);
    setSearching(false);
    setResolving(true);
    onBusy(true);
    try {
      const place = prediction.toPlace();
      await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location'] });
      if (!alive.current) return;
      if (!place.location || !place.formattedAddress) throw new Error('Incomplete location');
      onSelect({ name: place.displayName || prediction.text?.toString() || place.formattedAddress,
        address: place.formattedAddress, lat: String(place.location.lat()), lng: String(place.location.lng()),
        googlePlaceId: place.id || prediction.placeId });
      setMessage('');
    } catch {
      if (alive.current) setMessage('Could not get location details. Search again or enter the address manually.');
    } finally {
      session.current = null;
      if (alive.current) { setResolving(false); onBusy(false); }
    }
  }
  const open = focused && suggestions.length > 0 && !resolving && !disabled;
  function keyDown(e) {
    if (e.key === 'Escape' && focused && (open || searching)) {
      e.preventDefault(); e.stopPropagation(); setFocused(false); return;
    }
    if (!open) {
      if (e.key === 'Enter' && focused && searching) e.preventDefault();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlight(i => e.key === 'ArrowDown' ? (i + 1) % suggestions.length : (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      void choose(suggestions[Math.max(0, highlight)]);
    }
  }
  return <div className="space-y-1">
    <label htmlFor="add-visit-location" className="block text-sm font-semibold text-[#483e35]">Location / address</label>
    <div className="relative">
      <input id="add-visit-location" autoFocus required autoComplete="off" role={mapsKey?'combobox':undefined} aria-autocomplete={mapsKey?'list':undefined} aria-expanded={mapsKey?open:undefined} aria-controls={open?'add-visit-location-options':undefined} aria-activedescendant={open&&highlight>=0?`add-visit-location-option-${highlight}`:undefined} disabled={disabled||resolving} className={`${input} pl-9`} placeholder="Search a place or street address" value={value} onChange={e=>{++searchVersion.current;setSuggestions([]);setHighlight(-1);setMessage('');setFocused(true);if(!e.target.value.trim())session.current=null;onChange(e.target.value);}} onFocus={()=>setFocused(true)} onBlur={()=>setFocused(false)} onKeyDown={keyDown}/>
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#98755c]"><Icon name="pin" className="h-4 w-4"/></span>
      {open&&<div className="absolute left-0 right-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-[#dbc9b6] bg-white shadow-lg">
        <ul id="add-visit-location-options" role="listbox" aria-label="Suggested locations" className="max-h-52 overflow-y-auto p-1">
          {suggestions.map((prediction,i)=><li id={`add-visit-location-option-${i}`} key={prediction.placeId} role="option" aria-selected={i===highlight} onPointerDown={e=>e.preventDefault()} onMouseEnter={()=>setHighlight(i)} onClick={()=>void choose(prediction)} className={`flex cursor-pointer items-start gap-2 rounded-lg px-3 py-2 text-sm ${i===highlight?'bg-[#f5e8da]':'hover:bg-[#fff5eb]'}`}><Icon name="pin" className="mt-0.5 h-4 w-4 shrink-0 text-[#a46b49]"/><span className="min-w-0 break-words text-[#483e35]">{prediction.text?.toString()}</span></li>)}
        </ul>
        <div className="border-t border-[#eee3d8] px-3 py-1.5 text-right text-xs text-[#5e5751]" translate="no">Google Maps</div>
      </div>}
    </div>
    <p role="status" className="text-xs text-slate-500">{resolving?'Getting location details…':searching?'Searching locations…':message||(!mapsKey?'Live search is not configured. Enter the address and coordinates manually.':selected?'Selected from Google Maps. You can rename your event below.':'Search by place name or address, then choose a suggestion.')}</p>
  </div>;
}

function AddVisitModal({date,onClose,onAdd,trip,busy}) {
  const [draft,setDraft]=useState({name:'',address:'',lat:'',lng:'',placeName:null,googlePlaceId:null,category:'other',status:'visited',visitDate:date,visitTime:'',cost:'',reflection:'',items:[]});
  const [error,setError]=useState('');
  const [placeBusy,setPlaceBusy]=useState(false);
  const set=(key,value)=>setDraft(d=>({...d,[key]:value}));
  function selectPlace(place) {
    setDraft(d=>({...d, name:place.name.slice(0,200), placeName:place.name, address:place.address, lat:place.lat, lng:place.lng, googlePlaceId:place.googlePlaceId}));
    setError('');
  }
  function changeAddress(address) { setDraft(d=>({...d,address,lat:'',lng:'',googlePlaceId:null,placeName:null})); }
  function changeCoordinate(key,value) { setDraft(d=>({...d,[key]:value,googlePlaceId:null,placeName:null})); }
  useEffect(()=>{
    const handle=e=>{if(e.key==='Escape'&&!busy)onClose();};
    window.addEventListener('keydown',handle);
    return ()=>window.removeEventListener('keydown',handle);
  },[onClose,busy]);
  async function submit(e){
    e.preventDefault();
    if (placeBusy || busy) return;
    try{
      if(!draft.name.trim()||!draft.address.trim())throw new Error('Enter the event name and location.');
      const place=validatedPlace({name:draft.placeName,address:draft.address,lat:draft.lat,lng:draft.lng,googlePlaceId:draft.googlePlaceId});
      const visit=buildVisit(draft);
      await onAdd({name:draft.name.trim(),category:draft.category,place,estimatedCostCents:null,...visit});
    }catch(err){setError(err.message);}
  }
  return <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#172237]/55 p-4" onClick={e=>{if(e.target===e.currentTarget&&!busy)onClose();}}>
    <div role="dialog" aria-modal="true" aria-labelledby="add-visit-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-[#fffaf3] p-6 shadow-2xl sm:p-8">
      <div className="mb-5 flex items-center justify-between gap-3"><h2 id="add-visit-title" className="journal-ink font-serif text-3xl font-bold text-[#142c4d]">Add Unplanned Visit</h2><button type="button" aria-label="Close dialog" className="text-2xl" disabled={busy} onClick={onClose}>×</button></div>
      <form onSubmit={submit}><fieldset disabled={busy} className="space-y-4">
        <VisitLocationField value={draft.address} selected={Boolean(draft.googlePlaceId)} disabled={busy} onChange={changeAddress} onSelect={selectPlace} onBusy={setPlaceBusy}/>
        <Field label="Place / event name"><input required maxLength={200} disabled={placeBusy} className={input} placeholder="Filled automatically after choosing a location" value={draft.name} onChange={e=>set('name',e.target.value)}/></Field>
        <details className="text-xs text-slate-500"><summary className="cursor-pointer">Coordinates (required if entering manually)</summary><div className="mt-2 grid grid-cols-2 gap-2"><Field label="Latitude"><input className={input} type="number" disabled={placeBusy} step="any" min="-90" max="90" value={draft.lat} onChange={e=>changeCoordinate('lat',e.target.value)}/></Field><Field label="Longitude"><input className={input} type="number" disabled={placeBusy} step="any" min="-180" max="180" value={draft.lng} onChange={e=>changeCoordinate('lng',e.target.value)}/></Field></div><p className="mt-1">Selecting a Google Maps result fills these automatically. Manual addresses require both coordinates.</p></details>
        <div className="grid gap-3 sm:grid-cols-2"><Field label="Visit Date"><input required className={input} type="date" value={draft.visitDate} onChange={e=>set('visitDate',e.target.value)}/></Field><Field label="Time (optional)"><input className={input} type="time" value={draft.visitTime} onChange={e=>set('visitTime',e.target.value)}/></Field><Field label="Category"><select className={input} value={draft.category} onChange={e=>set('category',e.target.value)}>{Object.entries(categories).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></Field><Field label={`Actual Cost (${trip.currency}) (optional)`}><ActualCostInput draft={draft} onChange={v=>set('cost',v)}/></Field></div>
        <div><h3 className="journal-ink mb-1 text-sm font-semibold">Expense Details (optional)</h3><ExpenseEditor currency={trip.currency} items={draft.items} onChange={v=>set('items',v)}/></div>
        <Field label="My Reflection (optional)"><textarea className={input} rows={4} maxLength={5000} value={draft.reflection} onChange={e=>set('reflection',e.target.value)}/></Field>
        {error&&<p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-800">{error}</p>}
        <div className="flex justify-end gap-3"><button type="button" className={button} onClick={onClose}>Cancel</button><button type="submit" className={primary} disabled={placeBusy||busy}><Icon name="plus" className="h-4 w-4"/> {busy?'Adding…':'Add Visit'}</button></div>
      </fieldset></form>
    </div>
  </div>;
}

export default function JournalPage() {
  const { trip } = useOutletContext();
  return <JournalContent key={trip.id} trip={trip}/>;
}

// Cache only within this mounted journal and invalidate all reads after a mutation.
function useJournalResource(cache,key,load) {
  const [result,setResult]=useState(null);
  useEffect(()=>{
    if(key==null||cache.has(key))return;
    const controller=new AbortController();
    load(controller.signal).then(data=>{
      if(controller.signal.aborted)return;
      cache.set(key,data);
      setResult({cache,key,status:'success',data,error:null});
    },error=>{
      if(!controller.signal.aborted)setResult({cache,key,status:'error',data:null,error});
    });
    return ()=>controller.abort();
  },[cache,key]);
  if(key==null)return {status:'success',data:null,error:null};
  if(cache.has(key))return {status:'success',data:cache.get(key),error:null};
  if(result?.cache===cache&&result.key===key)return result;
  return {status:'loading',data:null,error:null};
}

function JournalContent({trip}) {
  const {tripId,date:routeDate}=useParams();
  const [params]=useSearchParams();
  const navigate=useNavigate();
  const [editId,setEditId]=useState(null);
  const [adding,setAdding]=useState(false);
  const [busy,setBusy]=useState(false);
  const [revision,setRevision]=useState(0);
  const dayCache=useMemo(()=>new Map(),[tripId,revision]);
  const eventCache=useMemo(()=>new Map(),[tripId,revision]);
  const entryPanelRef=useRef(null);
  const settledHeight=useRef(0);
  const [notice,setNotice]=useState('');
  const [preparingPhotos,setPreparingPhotos]=useState(false);
  const [photoError,setPhotoError]=useState('');
  const [appearance,setAppearance]=useState(()=>readAppearance(trip.id));
  const [journalOrders,setJournalOrders]=useState(()=>readJournalOrders(trip.id));
  const [photoFocus,setPhotoFocus]=useState(null);
  const [customizing,setCustomizing]=useState(false);
  const [appearanceNotice,setAppearanceNotice]=useState('');
  function changeAppearance(next){
    setAppearance(next);
    try{localStorage.setItem(appearanceKey(trip.id),JSON.stringify(next));setAppearanceNotice('');}
    catch{setAppearanceNotice('Preferences could not be stored on this browser. They apply until you leave this journal.');}
  }
  const today=localToday();
  const defaultDate=today>=trip.startDate&&today<=trip.endDate?today:trip.startDate;
  const date=routeDate??defaultDate;
  const dateState=useApiData(signal=>getJournalDates(tripId,signal),[tripId,revision]);
  const validDate=/^\d{4}-\d{2}-\d{2}$/.test(date)&&!Number.isNaN(dateObject(date).getTime())&&dateObject(date).toISOString().slice(0,10)===date;
  const dates=tripDates(trip,[...(dateState.data?.dates??[]),...(validDate?[date]:[])]);
  const list=useJournalResource(dayCache,validDate?date:null,async signal=>({...await getJournal(tripId,date,signal),revision}));
  const listReady=list.data?.date===date&&list.data?.revision===revision;
  const daily=listReady?applyJournalOrder(list.data.events,journalOrders[date]):[];
  const requested=params.get('event');
  const selected=daily.find(e=>e.id===requested)??daily[0];
  const id=selected?.id;
  const editing=Boolean(id&&editId===id);
  const detail=useJournalResource(eventCache,id??null,async signal=>({...await getEvent(id,signal),revision}));
  const event=id&&detail.data?.event?.id===id&&detail.data?.revision===revision?detail.data.event:null;
  // Warm the neighboring days after the current list is ready. Prefetch is optional;
  // a failed or aborted request never becomes an empty day in the cache.
  const dayIndex=dates.indexOf(date);
  const previousDay=dates[dayIndex-1];
  const nextDay=dates[dayIndex+1];
  useEffect(()=>{
    if(!listReady||list.status!=='success')return;
    const controller=new AbortController();
    for(const neighbor of [previousDay,nextDay]){
      if(!neighbor||dayCache.has(neighbor))continue;
      getJournal(tripId,neighbor,controller.signal).then(data=>{
        if(!controller.signal.aborted&&!dayCache.has(neighbor))dayCache.set(neighbor,{...data,revision});
      }).catch(()=>{});
    }
    return ()=>controller.abort();
  },[dayCache,tripId,revision,date,listReady,list.status,previousDay,nextDay]);
  const loadError=list.error??(id?detail.error:null);
  const loading=Boolean(!listReady||(id&&!event)||list.status==='loading'||(id&&detail.status==='loading'));
  // Measure only settled content, not the temporary loading panel. Preserve its
  // height while the next entry loads so the equal-height notebook does not jump.
  useLayoutEffect(()=>{
    if(loading||loadError||!validDate||!entryPanelRef.current)return;
    const panel=entryPanelRef.current;
    const measure=()=>{settledHeight.current=panel.getBoundingClientRect().height;};
    measure();
    if(typeof ResizeObserver==='undefined')return;
    const observer=new ResizeObserver(measure);
    observer.observe(panel);
    return ()=>observer.disconnect();
  },[loading,loadError,validDate]);
  useEffect(()=>{
    if(validDate&&(!routeDate||(list.status==='success'&&listReady&&requested!==(id??null)))){
      navigate(paths.journal(tripId,date,{event:id}),{replace:true});
    }
  },[validDate,routeDate,requested,id,tripId,date,navigate,list.status,listReady]);
  useEffect(()=>{setEditId(null);setAdding(false);},[tripId,date]);
  useEffect(()=>{setEditId(current=>current&&current!==requested?null:current);setAdding(false);},[requested]);
  function reorderEvents(nextIds){
    if(busy||editing||adding||loading||!listReady)return;
    if(nextIds.length!==daily.length||new Set(nextIds).size!==daily.length||nextIds.some(id=>!daily.some(event=>event.id===id)))return;
    const next={...journalOrders,[date]:nextIds};
    // Retain the entry currently open on the right, even when its position changes.
    if(id&&requested!==id)navigate(paths.journal(tripId,date,{event:id}),{replace:true});
    setJournalOrders(next);
    try{localStorage.setItem(journalOrderKey(trip.id),JSON.stringify(next));}
    catch{setNotice('Order changed, but browser storage is unavailable. It may reset when you leave this journal.');}
  }
  function editEvent(eventId){
    if(busy||editing||adding||!daily.some(e=>e.id===eventId))return;
    setNotice('');
    setEditId(eventId);
    if(requested!==eventId)navigate(paths.journal(tripId,date,{event:eventId}));
  }
  function moveTo(nextDate,eventId){
    if(busy||preparingPhotos)return;
    if(editing&&!window.confirm('Discard your unsaved changes?'))return;
    setNotice('');setEditId(null);
    navigate(paths.journal(tripId,nextDate,{event:eventId}));
  }
  async function saveEvent(updated){
    if(busy||preparingPhotos)return;
    setBusy(true);setNotice('');setPhotoError('');
    try {
      const {event: saved}= updated.origin==='unplanned'
        ? await updateUnplanned(updated.id,{name:updated.name,category:updated.category,place:updated.place,estimatedCostCents:updated.estimatedCostCents,...updated.visit})
        : updated.visit ? await saveVisit(updated.id,updated.visit) : await resetVisit(updated.id);
      // Separate photo endpoints: report partial failures honestly and reload the saved state.
      try {
        const fresh=[];
        const newPhotos=updated.photos.filter(p=>p.file);
        for(let i=0;i<newPhotos.length;i+=10){
          const result=await uploadPhotos(updated.id,newPhotos.slice(i,i+10).map(p=>p.file));
          fresh.push(...result.photos);
          const selectedIndex=newPhotos.slice(i,i+10).findIndex(p=>p.id===photoFocus?.id&&photoFocus?.eventId===updated.id);
          if(selectedIndex>=0&&result.photos[selectedIndex])setPhotoFocus({eventId:updated.id,id:result.photos[selectedIndex].id});
        }
        const keep=new Set(updated.photos.filter(p=>!p.file).map(p=>p.id));
        for(const old of saved.photos) if(!keep.has(old.id)) await deletePhoto(old.id);
        let cursor=0;
        for(let i=0;i<updated.photos.length;i++){
          const photo=updated.photos[i];
          const original=photo.file?fresh[cursor++]:saved.photos.find(p=>p.id===photo.id);
          if(original&&(original.sortOrder!==i||original.caption!==(photo.caption||null))) await updatePhoto(original.id,{caption:photo.caption||null,sortOrder:i});
        }
      }catch(error){setPhotoError(`Visit saved, but some photo changes failed: ${error.message}. Review the saved photos and retry remaining changes.`);}
      setEditId(null);setRevision(v=>v+1);
      const nextDate=saved.visit?.visitDate??saved.plannedDate??date;
      if(nextDate!==date)navigate(paths.journal(tripId,nextDate,{event:saved.id}));
    }finally{setBusy(false);}
  }
  async function addEvent(body){
    if(busy)return;
    setBusy(true);setNotice('');
    try{
      const {event:created}=await createVisit(tripId,body);
      setAdding(false);setRevision(v=>v+1);
      navigate(paths.journal(tripId,created.visit.visitDate,{event:created.id}));
    }finally{setBusy(false);}
  }
  async function removeEvent(eventId){
    const target=daily.find(e=>e.id===eventId);
    if(busy||editing||adding||!target||target.origin!=='unplanned')return;
    if(!window.confirm(`Delete "${target.name}"? Its expenses and all photos will also be removed. This cannot be undone.`))return;
    setBusy(true);setNotice('');
    try{
      await deleteUnplanned(target.id);
      if(photoFocus?.eventId===target.id)setPhotoFocus(null);
      setRevision(v=>v+1);
      // Preserve the current entry when deleting a different row.
      if(target.id===id){
        const next=daily[daily.indexOf(target)+1]??daily[daily.indexOf(target)-1];
        navigate(paths.journal(tripId,date,{event:next?.id}),{replace:true});
      }
    }
    catch(error){setNotice(error.message);}
    finally{setBusy(false);}
  }
  if(!validDate)return <section className="mt-6 rounded-xl bg-white p-6"><p>Invalid journal date.</p><Link className="text-orange-700 underline" to={paths.journal(tripId,defaultDate)}>Open journal</Link></section>;
  return <section className="journal-personalized mt-5 rounded-3xl bg-white p-4 text-[#15263e] sm:p-6" data-custom-font={appearance.font!=='original'} data-custom-ink={Boolean(appearance.ink)} data-custom-paper={Boolean(appearance.paper)} style={{'--journal-font':fontChoices[appearance.font].family,'--journal-ink':appearance.ink||'#15263e','--journal-paper':appearance.paper||'#fff1df','--journal-estimate-paper':estimatePaper(appearance),'--journal-actual-paper':actualPaper(appearance),'--journal-actual-ink':actualInk(appearance),'--journal-body-ink':actualInk(appearance)}}>
    <style>{journalAppearanceCSS}</style>
    <header className="mb-5 flex flex-wrap items-center justify-between gap-4">
      <div><h2 className="journal-ink font-serif text-3xl font-bold text-[#142c4d]">Travel Journal</h2><p className="journal-body-ink mt-1 text-sm text-slate-600">{shortDate(date)} · {trip.currency}</p></div>
      <div className="flex max-w-full flex-wrap items-center gap-2 sm:justify-end" aria-label="Journal actions">
        <button type="button" className={`${button} ${headerAction} ${customizing?toolbarActive:''}`} aria-expanded={customizing} aria-controls="journal-appearance" onClick={()=>setCustomizing(v=>!v)}>
          <Icon name="palette" className="h-[17px] w-[17px]"/> Customize
        </button>
        {editing ? <button type="submit" form="journal-edit-form" className={`${primary} ${headerAction}`} disabled={!event||busy||preparingPhotos}><Icon name="check" className="h-[17px] w-[17px]"/> {preparingPhotos?'Preparing…':busy?'Saving…':'Save changes'}</button> : <button type="button" disabled={busy||loading} className={`${primary} ${headerAction}`} onClick={()=>setAdding(true)}><Icon name="plus" className="h-[17px] w-[17px]"/> Add Visit</button>}
      </div>
    </header>
    {customizing&&<AppearancePanel value={appearance} onChange={changeAppearance} onClose={()=>setCustomizing(false)} notice={appearanceNotice}/>}
    {photoError&&<div role="alert" className="fixed left-1/2 top-5 z-[100] flex w-[calc(100%_-_2rem)] max-w-lg -translate-x-1/2 items-start gap-3 rounded-2xl border border-red-200 bg-white p-4 text-red-900 shadow-xl">
      <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-red-100 text-lg font-bold">!</span>
      <div className="min-w-0 flex-1"><p className="font-semibold">Photo upload failed</p><p className="mt-1 break-words text-sm">{photoError}</p></div>
      <button type="button" aria-label="Dismiss photo upload error" className="shrink-0 rounded-md px-2 text-xl leading-7 hover:bg-red-50 focus-visible:outline-2" onClick={()=>setPhotoError('')}>×</button>
    </div>}
    {notice&&<p role="alert" className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{notice}</p>}
    {dateState.error&&<p role="alert" className="mb-3 text-sm text-red-700">Could not load extra visit dates: {dateState.error.message}</p>}
    <div className={`grid gap-6 lg:grid-cols-[minmax(250px,0.95fr)_minmax(0,2.45fr)] ${editing ? 'items-start' : 'items-stretch'}`}>
      <EventList trip={trip} editing={editing} busy={busy||preparingPhotos||adding||Boolean(loading)} loading={!listReady&&!list.error} onEdit={editEvent} onDelete={removeEvent} onReorder={reorderEvents} events={daily} date={date} dates={dates} selectedId={id} onDate={d=>moveTo(d)} onSelect={eventId=>{if(eventId!==id)moveTo(date,eventId);}}/>
      <div ref={entryPanelRef} className="min-w-0 self-start" aria-busy={Boolean(loading&&!loadError)} style={loading&&!loadError&&settledHeight.current?{minHeight:settledHeight.current}:undefined}>
      {loadError?<div role="alert" className="min-h-[350px] rounded-xl bg-white p-6 text-red-800">{loadError.message}<button className={`${button} ml-3`} onClick={()=>setRevision(v=>v+1)}>Retry</button></div>:loading?<div className="min-h-[350px] space-y-4 rounded-xl bg-white p-4 sm:p-6" role="status"><span className="sr-only">Loading journal…</span><div aria-hidden="true" className="aspect-video w-full rounded-2xl bg-[#f5f2ee]"/><div aria-hidden="true" className="h-7 w-2/5 rounded bg-[#f5f2ee]"/><div aria-hidden="true" className="grid grid-cols-2 gap-3"><div className="h-16 rounded-xl bg-[#f5f2ee]"/><div className="h-16 rounded-xl bg-[#f5f2ee]"/></div></div>:event?<Entry key={`${date}-${event.id}-${editing}-${revision}`} event={event} date={date} trip={trip} editing={editing} busy={busy} preparingPhotos={preparingPhotos} onPreparingPhotos={setPreparingPhotos} onPhotoError={setPhotoError} onEditing={()=>setEditId(null)} onSave={saveEvent} selectedPhotoId={photoFocus?.eventId===event.id?photoFocus.id:null} onSelectPhoto={id=>setPhotoFocus({eventId:event.id,id})}/>:<div className="flex min-h-[350px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[#dbc5ae] bg-white/65 p-6 text-center"><Icon name="calendar" className="h-12 w-12 text-[#c39a74]"/><h3 className="journal-ink font-serif text-2xl font-bold">No journal entries yet</h3><p className="journal-body-ink text-sm text-slate-500">Choose another date or add an unplanned visit to begin.</p><button type="button" className={primary} disabled={busy} onClick={()=>setAdding(true)}><Icon name="plus" className="h-4 w-4"/> Add Visit</button></div>}
      </div>
    </div>
    {adding&&<AddVisitModal trip={trip} date={date} busy={busy} onClose={()=>{if(!busy)setAdding(false);}} onAdd={addEvent}/>}
  </section>;
}
