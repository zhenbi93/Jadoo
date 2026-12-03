import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { paths } from '../routes/paths.js';
import { mockTrip, getMockEvents, saveMockEvent } from '../mocks/journalData.js';

const categories = { sightseeing: 'Sightseeing', food_drink: 'Food & drink', activities: 'Activities', other: 'Other' };
const input = 'w-full rounded-lg border border-[#d8c7b3] bg-white/85 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-orange-300';
const button = 'inline-flex items-center justify-center gap-2 rounded-xl border border-[#d8c7b3] bg-white px-4 py-2 text-sm font-medium shadow-sm hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-40';
const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-[#e9510b] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#c94008] disabled:cursor-not-allowed disabled:opacity-40';
const card = 'rounded-xl border border-[#d9d3ce] bg-white/60 p-4';
const dateObject = date => new Date(`${date}T00:00:00Z`);
const shortDate = date => dateObject(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const longDate = date => dateObject(date).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const money = cents => cents == null ? '—' : new Intl.NumberFormat('en-US', { style: 'currency', currency: mockTrip.currency }).format(cents / 100);
const amount = cents => cents == null ? '' : (cents / 100).toFixed(2);
const uid = () => crypto.randomUUID();

function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function tripDates(events) {
  const dates = [];
  const d = dateObject(mockTrip.startDate);
  while (d.toISOString().slice(0, 10) <= mockTrip.endDate) {
    dates.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return [...new Set([...dates, ...events.map(e => e.visit?.visitDate).filter(Boolean)])].sort();
}
function dayEvents(events, date) {
  const planned = events.filter(e => e.origin === 'planned' && e.plannedDate === date).sort((a,b) => a.sortOrder - b.sortOrder);
  const other = events.filter(e => e.visit?.visitDate === date && !planned.some(p => p.id === e.id))
    .sort((a,b) => (a.visit.visitTime ?? '99:99').localeCompare(b.visit.visitTime ?? '99:99') || (a.createdAt ?? '').localeCompare(b.createdAt ?? ''));
  return [...planned, ...other];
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
    left: <path d="m15 5-7 7 7 7"/>, right: <path d="m9 5 7 7-7 7"/>, check: <path d="m4 12 5 5L20 6"/>,
  };
  return <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{shapes[name]}</svg>;
}
function EventList({ events, date, dates, selectedId, onDate, onSelect, editing }) {
  const index = dates.indexOf(date);
  const day = Math.round((dateObject(date) - dateObject(mockTrip.startDate)) / 86400000) + 1;
  const label = day >= 1 && day <= mockTrip.totalDays ? ` · Day ${day}` : '';
  return <aside className={`relative rounded-[22px] border border-[#e1bb96] bg-[#fff2df] shadow-[0_7px_15px_#65432126,inset_4px_0_0_#e9caa3] ${editing ? 'min-h-[560px]' : 'min-h-0 self-stretch'}`} style={{ backgroundImage: 'linear-gradient(115deg,#f9e8d2,#fff9ef 65%,#f8e6cf)' }}>
    <div aria-hidden="true" className="pointer-events-none absolute -left-3 top-9 bottom-8 flex flex-col justify-between overflow-hidden">{Array.from({length:13},(_,i)=><span key={i} className="h-3 w-8 shrink-0 rounded-full border-[3px] border-[#887764] bg-transparent shadow-sm"/>)}</div>
    <div className={`flex min-h-0 flex-col py-6 pr-4 pl-8 ${editing ? '' : 'lg:absolute lg:inset-0'}`}>
    <div className="mb-5 flex shrink-0 items-center justify-between gap-2">
      <h3 className="font-serif text-2xl font-bold italic text-[#793b19] underline decoration-[#c28b5a] underline-offset-8">Journal Entries</h3>
    </div>
    <div className="mb-3 flex shrink-0 items-center gap-1 rounded-lg bg-[#f9dab9] p-1.5 text-[#743a1b]">
      <button type="button" aria-label="Previous day" disabled={index <= 0} onClick={()=>onDate(dates[index-1])} className="rounded p-1 hover:bg-white/60 disabled:opacity-30"><Icon name="left"/></button>
      <label className="min-w-0 flex-1 text-center text-sm font-bold">
        {shortDate(date)}{label}
        <select aria-label="Journal date" className="mt-1 block w-full rounded bg-white/65 px-1 py-1 text-center text-xs font-normal" value={date} onChange={e=>onDate(e.target.value)}>{dates.map(d=><option key={d} value={d}>{shortDate(d)}</option>)}</select>
      </label>
      <button type="button" aria-label="Next day" disabled={index < 0 || index >= dates.length-1} onClick={()=>onDate(dates[index+1])} className="rounded p-1 hover:bg-white/60 disabled:opacity-30"><Icon name="right"/></button>
    </div>
    <div className={`min-h-0 ${editing ? '' : 'lg:flex-1 lg:overflow-y-auto'}`}>
      {events.map(event=>{
        const skipped = event.status === 'skipped';
        const unplanned = event.origin === 'unplanned';
        const selected = event.id === selectedId;
        const dot = skipped ? 'border-[#a1a1aa] bg-[#d4d4d8]' : unplanned ? 'border-[#e77932] bg-[#e77932]' : 'border-[#527fa7] bg-[#527fa7]';
        const actual = event.visit?.actualCostCents;
        return <button type="button" key={event.id} onClick={()=>onSelect(event.id)} aria-pressed={selected} className={`flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-left transition ${selected?'border-[#f46b23] bg-[#ffead7] shadow-sm':'border-transparent border-b-[#e1cdb8] hover:bg-[#fff7e8]'} ${skipped?'text-[#77716d]':''}`}>
          <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full border-2 ${dot}`}/>
          <span className="min-w-0"><span className={`block font-serif text-lg font-bold leading-tight ${skipped?'line-through':''}`}>{unplanned?'✦ ':''}{event.name}</span><span className={`mt-1 block text-sm ${skipped?'text-[#817b75]':event.status==='visited'?'text-[#008635]':'text-slate-600'}`}>{skipped?'Skipped':`${unplanned?'Unplanned':event.status==='visited'?'Visited':'Planned'} · ${actual==null?'Cost not recorded':`${money(actual)} recorded`}`}</span></span>
        </button>;
      })}
      {!events.length && <p className="px-3 py-6 text-sm text-[#92775e]">No events for this day.</p>}
    </div>
    </div>
  </aside>;
}

function PhotoCarousel({ photos, eventName, editing, onUpload, onRemove }) {
  const [index,setIndex] = useState(0);
  const [failedId,setFailedId] = useState(null);
  const current = photos.length ? Math.min(index, photos.length-1) : 0;
  return <div>
    <div className="relative flex aspect-[945/340] min-h-[175px] items-center justify-center overflow-hidden rounded-2xl bg-[#ece4d9]">
      {photos.length && failedId!==photos[current].id ? <img src={photos[current].url} alt={photos[current].caption || `${eventName} photo ${current+1}`} className="h-full w-full object-cover" onError={()=>setFailedId(photos[current].id)} key={photos[current].id}/> : <div className="flex flex-col items-center gap-2 text-[#9d8d7a]"><Icon name="image" className="h-12 w-12"/><span>{photos.length?'Preview unavailable in this browser':'No photos yet'}</span></div>}
      {photos.length > 1 && <><button type="button" aria-label="Previous photo" onClick={()=>setIndex((current-1+photos.length)%photos.length)} className="absolute left-4 rounded-full bg-white p-2 shadow"><Icon name="left"/></button><button type="button" aria-label="Next photo" onClick={()=>setIndex((current+1)%photos.length)} className="absolute right-4 rounded-full bg-white p-2 shadow"><Icon name="right"/></button><div className="absolute bottom-3 flex gap-2 rounded-full bg-black/20 px-2 py-1">{photos.map((p,i)=><button type="button" key={p.id} aria-label={`Photo ${i+1}`} aria-pressed={i===current} onClick={()=>setIndex(i)} className={`h-3 w-3 rounded-full border border-white ${i===current?'bg-orange-500':'bg-white'}`}/>)}</div></>}
      {editing && photos.length>0 && <button type="button" onClick={()=>{onRemove(photos[current].id);setIndex(Math.max(0,current-1));}} className="absolute top-3 right-3 rounded-lg bg-white px-3 py-2 text-xs text-red-700 shadow">Remove photo</button>}
    </div>
    {editing && <label className="mt-2 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-orange-400 bg-white px-3 py-2 text-sm text-[#b94b16]"><Icon name="image"/> Upload photos<input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,image/heic,.heic" multiple onChange={e=>{onUpload(Array.from(e.target.files));e.target.value='';}}/></label>}
  </div>;
}

function Field({ label, children }) { return <label className="block space-y-1"><span className="text-sm font-semibold text-[#483e35]">{label}</span>{children}</label>; }
function expenseDraft(items = []) { return items.map(i=>({ label:i.label,quantity:String(i.quantity),unit:amount(i.unitAmountCents) })); }
function parseCents(value) {
  if (value.trim() === '') return null;
  const n=Number(value);
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim()) || !Number.isSafeInteger(Math.round(n*100)) || n<0 || n*100>2147483647) throw new Error('Enter a valid non-negative amount (up to 2 decimal places).');
  return Math.round(n*100);
}
function buildVisit(draft) {
  if (draft.status === 'planned') return null;
  if (!draft.visitDate) throw new Error('Choose a visit date.');
  if (draft.status === 'skipped') return {status:'skipped',visitDate:draft.visitDate,visitTime:null,actualCostCents:0,expenseItems:[],reflection:draft.reflection.trim()||null};
  const expenseItems=draft.items.map(i=>{
    const quantity=Number(i.quantity), unitAmountCents=parseCents(i.unit);
    if (!i.label.trim() || !Number.isSafeInteger(quantity) || quantity<1 || quantity>2147483647 || unitAmountCents==null || !Number.isSafeInteger(quantity*unitAmountCents) || quantity*unitAmountCents>2147483647) throw new Error('Each expense needs a name, positive quantity, and valid price.');
    return {label:i.label.trim(),quantity,unitAmountCents,totalCents:quantity*unitAmountCents};
  });
  let actualCostCents=parseCents(draft.cost);
  const total=expenseItems.reduce((sum,i)=>sum+i.totalCents,0);
  if(total>2147483647) throw new Error('Expense total is too large.');
  if (expenseItems.length) {
    if (actualCostCents!=null && actualCostCents!==total) throw new Error('Actual cost must equal the expense details total, or leave actual cost blank to calculate it automatically.');
    actualCostCents=total;
  }
  return {status:'visited',visitDate:draft.visitDate,visitTime:draft.visitTime||null,actualCostCents,expenseItems,reflection:draft.reflection.trim()||null};
}
function ExpenseEditor({items,onChange}) {
  const update=(index,field,value)=>onChange(items.map((i,k)=>k===index?{...i,[field]:value}:i));
  return <div className="space-y-2">
    {items.map((i,k)=><div className="grid grid-cols-[minmax(0,1fr)_64px_86px_auto] items-end gap-2" key={k}>
      <Field label="Item"><input maxLength={200} className={input} value={i.label} onChange={e=>update(k,'label',e.target.value)}/></Field>
      <Field label="Qty"><input className={input} type="number" min="1" step="1" value={i.quantity} onChange={e=>update(k,'quantity',e.target.value)}/></Field>
      <Field label="Unit cost"><input className={input} type="number" min="0" step="0.01" value={i.unit} onChange={e=>update(k,'unit',e.target.value)}/></Field>
      <button type="button" aria-label={`Remove expense ${k+1}`} className="px-1 py-2 text-red-700" onClick={()=>onChange(items.filter((_,index)=>index!==k))}>×</button>
    </div>)}
    <button type="button" disabled={items.length>=50} onClick={()=>onChange([...items,{label:'',quantity:'1',unit:''}])} className="text-sm font-medium text-[#be4b15] disabled:opacity-40">+ Add expense item</button>
    {items.length>0 && <p className="text-xs text-slate-500">Leave actual cost blank to use the sum of these items.</p>}
  </div>;
}
function newDraft(event,date) {
  const v=event.visit;
  return {status:v?.status??'visited',visitDate:v?.visitDate??event.plannedDate??date,visitTime:v?.visitTime??'',cost:amount(v?.actualCostCents),reflection:v?.reflection??'',items:expenseDraft(v?.expenseItems),photos:[...event.photos]};
}
function Budget({estimate,actual}) {
  if (estimate==null || actual==null) return null;
  const delta=actual-estimate;
  return <span className={`rounded-full px-3 py-1.5 text-xs font-medium ${delta>0?'bg-[#fce2d8] text-[#a83b19]':'bg-[#e2efd9] text-[#17643a]'}`}>{delta===0?'On budget':`${delta>0?'↑':'↓'} ${money(Math.abs(delta))} ${delta>0?'over':'under'} budget`}</span>;
}
function Entry({event,date,onSave,onEditing,editing}) {
  const [draft,setDraft]=useState(()=>newDraft(event,date));
  const [error,setError]=useState('');
  const set=(key,value)=>setDraft(d=>({...d,[key]:value}));
  const visit=event.visit;
  const state=editing?draft.status:event.status;
  const actual=state==='skipped'?0:visit?.actualCostCents;
  const statusStyle=state==='visited'?'bg-[#d7f2e1] text-[#008635]':state==='skipped'?'bg-[#e9e6e2] text-[#77716d]':'bg-[#f2e7d7] text-[#8a602f]';
  function cancel(){setDraft(newDraft(event,date));setError('');onEditing(false);}
  function save(e){
    e.preventDefault();
    try {
      const record=buildVisit(draft);
      const photos=draft.photos.map((p,i)=>({...p,sortOrder:i}));
      onSave({...event,visit:record,status:record?.status??'planned',photos,photoCount:photos.length});
      setError('');onEditing(false);
    } catch(err){setError(err.message);}
  }
  async function upload(files){
    setError('');
    if (!files.length) return;
    if (files.length>10 || files.some(f=>f.size>10*1024*1024 || !['image/jpeg','image/png','image/webp','image/heic'].includes(f.type))) {setError('Choose up to 10 JPEG, PNG, WebP or HEIC photos, each at most 10 MB.');return;}
    // Object URLs are for the mock session only; real API integration sends File objects via FormData.
    const photos=files.map(f=>({id:uid(),eventId:event.id,url:URL.createObjectURL(f),caption:f.name,mimeType:f.type,byteSize:f.size,file:f}));
    setDraft(d=>({...d,photos:[...d.photos,...photos]}));
  }
  return <form id="journal-edit-form" onSubmit={save} className="min-w-0 space-y-3">
    <PhotoCarousel key={`${event.id}-${editing}`} photos={editing?draft.photos:event.photos} eventName={event.name} editing={editing} onUpload={upload} onRemove={id=>set('photos',draft.photos.filter(p=>p.id!==id))}/>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3"><h2 className={`font-serif text-3xl font-bold text-[#142c4d] sm:text-4xl ${state==='skipped'?'line-through opacity-60':''}`}>{event.name}</h2><span className="rounded-full bg-[#f2dfc7] px-3 py-1 text-sm text-[#6f411f]">{categories[event.category]}</span>{event.origin==='unplanned'&&<span className="text-xs font-medium text-orange-600">✦ Unplanned</span>}</div>
      {editing?<Field label="Visit status"><select className={input} value={draft.status} onChange={e=>set('status',e.target.value)}><option value="visited">Visited</option>{event.origin==='planned'&&<><option value="skipped">Skipped</option><option value="planned">Planned</option></>}</select></Field>:<span className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ${statusStyle}`}>{state==='visited'&&<Icon name="check"/>}{state.charAt(0).toUpperCase()+state.slice(1)}</span>}
    </div>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#56555a]"><span className="flex items-center gap-2"><Icon name="pin"/>{event.place.address}</span><span className="flex items-center gap-2"><Icon name="calendar"/>{visit?.visitTime?`${visit.visitTime} · `:''}{longDate(visit?.visitDate??event.plannedDate??date)}</span></div>
    {editing&&state!=='planned'&&<div className="grid gap-3 sm:grid-cols-2"><Field label="Visit date"><input required className={input} type="date" value={draft.visitDate} onChange={e=>set('visitDate',e.target.value)}/></Field>{state==='visited'&&<Field label="Visit time (optional)"><input className={input} type="time" value={draft.visitTime} onChange={e=>set('visitTime',e.target.value)}/></Field>}</div>}
    <div className="grid gap-3 sm:grid-cols-2">
      <div className={`${card} flex items-start gap-3`}><Icon name="coins" className="h-8 w-8 shrink-0 text-[#a65b23]"/><div><p className="font-semibold">Estimated Cost</p><p className="mt-1 font-serif text-3xl font-bold">{money(event.estimatedCostCents)}</p>{event.origin==='unplanned'&&<p className="text-xs text-slate-500">Unplanned</p>}</div></div>
      <div className="flex flex-wrap items-start gap-3 rounded-xl border border-[#ffb080] bg-[#fff0e5] p-4 text-[#b8430d]"><Icon name="wallet" className="h-8 w-8 shrink-0"/><div className="min-w-0 flex-1"><p className="font-semibold">Actual Cost</p>{editing&&state==='visited'?<input aria-label="Actual cost" className={`${input} mt-1`} type="number" min="0" step="0.01" placeholder="Not recorded" value={draft.cost} onChange={e=>set('cost',e.target.value)}/>:<p className="mt-1 font-serif text-3xl font-bold">{state==='planned'?'—':money(actual)}</p>}{!editing&&state!=='planned'&&actual==null&&<p className="text-xs">Not recorded</p>}</div>{!editing&&state==='visited'&&<Budget estimate={event.estimatedCostCents} actual={actual}/>}</div>
    </div>
    <div className={`${card} flex gap-3`}><Icon name="receipt" className="h-7 w-7 shrink-0 text-[#a65b23]"/><div className="min-w-0 flex-1"><h3 className="font-serif text-lg font-bold">Expense Details</h3>{editing&&state==='visited'?<ExpenseEditor items={draft.items} onChange={v=>set('items',v)}/>:state==='skipped'||state==='planned'?<p className="text-sm text-slate-500">No expenses recorded.</p>:visit?.expenseItems?.length?<div className="mt-1 space-y-1">{visit.expenseItems.map((i,k)=><div className="flex justify-between gap-3 text-sm" key={i.id??k}><span>{i.label}{i.quantity>1?` × ${i.quantity}`:''}</span><span>{money(i.totalCents??i.quantity*i.unitAmountCents)}</span></div>)}</div>:<p className="text-sm text-slate-500">No expense details yet.</p>}</div></div>
    {event.origin==='planned'&&<div className="flex gap-3 rounded-xl border border-[#cdd8e6] bg-[#edf1f7] p-4"><Icon name="calendar" className="h-7 w-7 shrink-0 text-[#a65b23]"/><div><h3 className="font-serif text-lg font-bold">Original Notes (Plan)</h3><p className="text-sm italic">{event.planningNote||'No original notes.'}</p></div></div>}
    <div className="relative rounded-2xl bg-[#fff1df] p-5 shadow-[0_4px_9px_#70503020]" style={{backgroundImage:'linear-gradient(105deg,#fff7e9,#fae6cd)'}}><div aria-hidden="true" className="absolute -top-1 right-3 h-5 w-14 rotate-12 bg-[#e6b16c]/60"/><h3 className="mb-2 flex items-center gap-3 font-serif text-2xl font-bold italic text-[#813b13]"><Icon name="edit" className="h-7 w-7"/>{state==='skipped'?'Reason for skipping':'My Reflection'}</h3>{editing&&state!=='planned'?<textarea className={input} rows={4} maxLength={5000} placeholder="Write about your experience..." value={draft.reflection} onChange={e=>set('reflection',e.target.value)}/>:<p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{state==='planned'?'No visit recorded yet.':visit?.reflection||'No reflection yet.'}</p>}</div>
    {editing&&state==='planned'&&<p className="text-sm text-amber-800">Saving as Planned removes the visit and expense records. Existing photos are kept unless you remove them.</p>}
    {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {editing&&<div className="flex justify-end gap-2"><button type="button" className={button} onClick={cancel}>Cancel</button><button type="submit" className={primary}><Icon name="save"/> Save</button></div>}
  </form>;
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

function AddVisitModal({date,onClose,onAdd}) {
  const [draft,setDraft]=useState({name:'',address:'',lat:'',lng:'',placeName:null,googlePlaceId:null,category:'other',status:'visited',visitDate:date,visitTime:'',cost:'',reflection:'',items:[]});
  const [error,setError]=useState('');
  const [placeBusy,setPlaceBusy]=useState(false);
  const set=(key,value)=>setDraft(d=>({...d,[key]:value}));
  function selectPlace(place) {
    setDraft(d=>({...d, name:d.name.trim() && d.name!==d.placeName ? d.name : place.name, placeName:place.name, address:place.address, lat:place.lat, lng:place.lng, googlePlaceId:place.googlePlaceId}));
    setError('');
  }
  function changeAddress(address) { setDraft(d=>({...d,address,lat:'',lng:'',googlePlaceId:null,placeName:null})); }
  function changeCoordinate(key,value) { setDraft(d=>({...d,[key]:value,googlePlaceId:null,placeName:null})); }
  useEffect(()=>{
    const handle=e=>{if(e.key==='Escape')onClose();};
    window.addEventListener('keydown',handle);
    return ()=>window.removeEventListener('keydown',handle);
  },[onClose]);
  function submit(e){
    e.preventDefault();
    if (placeBusy) return;
    try{
      if(!draft.name.trim()||!draft.address.trim())throw new Error('Enter the event name and location.');
      const lat=draft.lat.trim()===''?null:Number(draft.lat),lng=draft.lng.trim()===''?null:Number(draft.lng);
      if((lat===null)!==(lng===null)||lat!==null&&(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180))throw new Error('Enter both valid coordinates or leave both blank for the local demo.');
      const visit=buildVisit(draft);
      onAdd({id:uid(),tripId:mockTrip.id,name:draft.name.trim(),category:draft.category,origin:'unplanned',plannedDate:null,sortOrder:0,planningNote:null,estimatedCostCents:null,place:{name:draft.placeName ?? draft.name.trim(),address:draft.address.trim(),lat,lng,googlePlaceId:draft.googlePlaceId},status:'visited',visit,photos:[],photoCount:0,createdAt:new Date().toISOString()});
    }catch(err){setError(err.message);}
  }
  return <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#172237]/55 p-4" onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
    <div role="dialog" aria-modal="true" aria-labelledby="add-visit-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-[#fffaf3] p-6 shadow-2xl sm:p-8">
      <div className="mb-5 flex items-center justify-between gap-3"><h2 id="add-visit-title" className="font-serif text-3xl font-bold text-[#142c4d]">Add Unplanned Visit</h2><button type="button" aria-label="Close dialog" className="text-2xl" onClick={onClose}>×</button></div>
      <form onSubmit={submit} className="space-y-4">
        <PlaceSearch onSelect={selectPlace} onBusy={setPlaceBusy}/>
        <Field label="Place / event name"><input autoFocus={!mapsKey} required maxLength={200} disabled={placeBusy} className={input} placeholder="e.g. Lunch at a local café" value={draft.name} onChange={e=>set('name',e.target.value)}/></Field>
        <Field label="Location / address"><input required disabled={placeBusy} className={input} placeholder="Street address or place location" value={draft.address} onChange={e=>changeAddress(e.target.value)}/></Field>
        {draft.googlePlaceId&&<p className="text-xs font-medium text-green-700">✓ Location selected from Google Maps</p>}
        <details className="text-xs text-slate-500"><summary className="cursor-pointer">Coordinates (optional in demo)</summary><div className="mt-2 grid grid-cols-2 gap-2"><Field label="Latitude"><input className={input} type="number" disabled={placeBusy} step="any" min="-90" max="90" value={draft.lat} onChange={e=>changeCoordinate('lat',e.target.value)}/></Field><Field label="Longitude"><input className={input} type="number" disabled={placeBusy} step="any" min="-180" max="180" value={draft.lng} onChange={e=>changeCoordinate('lng',e.target.value)}/></Field></div><p className="mt-1">Selecting a Google Maps result fills these automatically. Manual addresses require coordinates before connecting the real API.</p></details>
        <div className="grid gap-3 sm:grid-cols-2"><Field label="Visit Date"><input required className={input} type="date" value={draft.visitDate} onChange={e=>set('visitDate',e.target.value)}/></Field><Field label="Time (optional)"><input className={input} type="time" value={draft.visitTime} onChange={e=>set('visitTime',e.target.value)}/></Field><Field label="Category"><select className={input} value={draft.category} onChange={e=>set('category',e.target.value)}>{Object.entries(categories).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></Field><Field label="Actual Cost (€) (optional)"><input className={input} type="number" min="0" step="0.01" value={draft.cost} onChange={e=>set('cost',e.target.value)} placeholder="Not recorded"/></Field></div>
        <div><h3 className="mb-1 text-sm font-semibold">Expense Details (optional)</h3><ExpenseEditor items={draft.items} onChange={v=>set('items',v)}/></div>
        <Field label="My Reflection (optional)"><textarea className={input} rows={4} maxLength={5000} value={draft.reflection} onChange={e=>set('reflection',e.target.value)}/></Field>
        {error&&<p role="alert" className="rounded-lg bg-red-50 p-2 text-sm text-red-800">{error}</p>}
        <div className="flex justify-end gap-3"><button type="button" className={button} onClick={onClose}>Cancel</button><button type="submit" className={primary} disabled={placeBusy}>Add Visit</button></div>
      </form>
    </div>
  </div>;
}

export default function JournalPage() {
  const {tripId,date:routeDate}=useParams();
  const [params]=useSearchParams();
  const navigate=useNavigate();
  const [events,setEvents]=useState(getMockEvents);
  const [editing,setEditing]=useState(false);
  const [adding,setAdding]=useState(false);
  const dates=tripDates(events);
  const today=localToday();
  const defaultDate=today>=mockTrip.startDate&&today<=mockTrip.endDate?today:mockTrip.startDate;
  const date=routeDate??defaultDate;
  const daily=dayEvents(events,date);
  const requested=params.get('event');
  const selected=requested?daily.find(e=>e.id===requested):daily[0];
  const validTrip=tripId===mockTrip.id;
  const validDate=dates.includes(date);
  useEffect(()=>{
    if(validTrip&&validDate&&(!routeDate||(!requested&&selected))){
      navigate(paths.journal(tripId,date,{event:requested??selected?.id}),{replace:true});
    }
  },[validTrip,validDate,routeDate,requested,selected?.id,tripId,date,navigate]);
  useEffect(()=>{setEditing(false);setAdding(false);},[tripId,date,selected?.id]);
  function moveTo(nextDate,event){
    if(editing&&!window.confirm('Discard your unsaved changes?'))return;
    setEditing(false);
    navigate(paths.journal(tripId,nextDate,{event}));
  }
  function saveEvent(event){
    setEvents(saveMockEvent(event));
    setEditing(false);
    const nextDate=event.visit?.visitDate??event.plannedDate??date;
    if(nextDate!==date)navigate(paths.journal(tripId,nextDate,{event:event.id}));
  }
  function addEvent(event){
    setEvents(saveMockEvent(event));
    setAdding(false);
    navigate(paths.journal(tripId,event.visit.visitDate,{event:event.id}));
  }
  if(!validTrip)return <section className="mt-6 rounded-xl bg-white p-6"><p>Trip not found in the local demo.</p><Link className="text-orange-700 underline" to={paths.trips()}>Back to my trips</Link></section>;
  if(!validDate)return <section className="mt-6 rounded-xl bg-white p-6"><p>Journal date not found.</p><Link className="text-orange-700 underline" to={paths.journal(tripId,defaultDate)}>Open journal</Link></section>;
  return <section className="mt-5 rounded-3xl bg-[#faf6f2] p-4 text-[#15263e] sm:p-6">
    <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0"><p className="text-xs font-semibold tracking-widest text-[#ba4c18]">{mockTrip.destination.toUpperCase()} / YOUR TRIP</p><h2 className="mt-1 font-serif text-4xl font-bold tracking-tight text-[#142c4d] sm:text-[42px]">{mockTrip.name}</h2><div className="mt-2 h-[3px] w-28 rotate-[-3deg] rounded-full bg-[#f47e19]"/><p className="mt-3 font-serif italic">The plan is only half the story.</p><p className="mt-2 flex items-center gap-2 text-sm text-slate-600"><Icon name="calendar"/>{shortDate(mockTrip.startDate)} – {longDate(mockTrip.endDate)} · {mockTrip.totalDays} days</p></div>
      <div className="flex flex-col items-end gap-2"><button type="button" disabled={editing} className={primary} onClick={()=>setAdding(true)}><span className="text-lg leading-none">+</span> Add Visit</button><div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={!selected||editing} onClick={()=>setEditing(true)}><Icon name="edit"/> Edit</button><button type="submit" form="journal-edit-form" className={editing?primary:button} disabled={!selected||!editing}><Icon name="save"/> Save</button></div></div>
    </header>
    <div className={`grid gap-6 lg:grid-cols-[minmax(250px,0.95fr)_minmax(0,2.45fr)] ${editing ? 'items-start' : 'items-stretch'}`}>
      <EventList editing={editing} events={daily} date={date} dates={dates} selectedId={selected?.id} onDate={d=>moveTo(d)} onSelect={id=>{if(id!==selected?.id)moveTo(date,id);}}/>
      {selected?<Entry key={`${date}-${selected.id}-${editing}`} event={selected} date={date} editing={editing} onEditing={setEditing} onSave={saveEvent}/>:<div className="flex min-h-[350px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[#dbc5ae] bg-white/65 p-6 text-center"><Icon name="calendar" className="h-12 w-12 text-[#c39a74]"/><h3 className="font-serif text-2xl font-bold">{requested?'Event not found':'No journal entries yet'}</h3><p className="text-sm text-slate-500">{requested?'Choose another event from the notebook.':'Choose another date or add an unplanned visit to begin.'}</p><button type="button" className={primary} onClick={()=>setAdding(true)}>+ Add Visit</button></div>}
    </div>
    {adding&&<AddVisitModal date={date} onClose={()=>setAdding(false)} onAdd={addEvent}/>}
  </section>;
}
