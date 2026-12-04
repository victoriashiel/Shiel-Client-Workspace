"use strict";

const paths = {
  books: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 13h3m-3 4h8"/>',
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  documents: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  requests: '<path d="M21 11a8 8 0 0 1-8 8H5l-2 2V11a8 8 0 0 1 8-8h2a8 8 0 0 1 8 8Z"/><path d="M8 10h8m-8 4h5"/>',
  billing: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
  upload: '<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>',
  company: '<path d="M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16M15 9h4a1 1 0 0 1 1 1v11M3 21h18M8 8h3m-3 4h3m-3 4h3"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  check: '<path d="m5 12 5 5 9-10"/>'
};
const icon = name => '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[name] + '</svg>';
const links = {home:"Home",documents:"Documents",books:"Books",requests:"Messages",calendar:"Calendar",billing:"Billing",company:"Company"};
// On phones the first four sit in the bottom bar and the rest go under "More".
const mobilePrimary = ["home","documents","books","requests"];
// Local calendar date n days from now, as YYYY-MM-DD.
function inDays(n){
  const d=new Date();
  d.setDate(d.getDate()+n);
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
}
const seed = {
  documents:[], requests:[], events:[], transactions:[], bankDemo:false, bankCurrency:"EUR",
  docRequests:[
    {id:"dr-1",title:"November bank statement",detail:"The PDF statement for your business current account, 1 to 30 November 2026.",due:inDays(10),status:"open",files:[]},
    {id:"dr-2",title:"Receipt for the €85.00 payment on 15 November",detail:"We can’t match this payment to a supplier. Send the receipt, or tell us what it was for.",due:inDays(17),status:"open",files:[]}
  ],
  onboarding:{letter:null,identity:false,agent:false,company:null},
  approvals:false, accountsVersion:1, changeRequest:"", approvalRecord:null, accountsLog:[],
  paid:false, reviewed:false, filed:false, filingReference:"",
  activity:[{title:"Your workspace is ready",detail:"Example Studio Ltd · Year ended 31 December 2026",at:"2026-12-01T09:00:00Z"}]
};
// v2: adds message threads, accounts versions and an approval log. Older demo data is not carried over.
const key = "shiel-client-demo-2";
let state = structuredClone(seed);
try {
  const saved = localStorage.getItem(key);
  if (saved) state = {...state,...JSON.parse(saved)};
} catch {}
const now = () => new Date().toISOString();
for (const r of state.requests) if (!r.thread) r.thread=[{from:"client",text:r.message,at:r.at||now()}];
let staff = false;
let timer;

const main = document.querySelector("main");
const modal = document.querySelector("dialog");
const escapeText = value => String(value).replace(/[&<>"']/g,char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
const button = (label, action, primary=false) => '<button type="button" class="'+(primary?"primary":"secondary")+'" data-action="'+action+'">'+label+'</button>';
const tile = name => '<div class="tile">'+icon(name)+'</div>';
const status = (label,tone="") => '<span class="pill '+tone+'">'+label+'</span>';
const row = (leading,title,detail,end="") => '<div class="row">'+leading+'<div class="row-body"><h3>'+title+'</h3><p>'+detail+'</p></div>'+end+'</div>';
const tapRow = (leading,title,detail,action,end="") =>
  '<button type="button" class="row tap-row" data-action="'+action+'">'+leading
  +'<span class="row-body"><strong>'+title+'</strong><span class="row-detail">'+detail+'</span></span>'
  +end+'<span class="row-chevron" aria-hidden="true">›</span></button>';
const panel = (title,content,link="") => '<section class="card"><div class="card-head"><h2>'+title+'</h2>'+link+'</div>'+content+'</section>';
const link = (screen,text) => '<a class="text-link" href="#'+screen+'">'+text+'</a>';
const heading = (title,sub,action="") => '<div class="page-head"><div><p class="eyebrow">Example Studio Ltd</p><h1>'+title+'</h1><p class="subtitle">'+sub+'</p></div>'+action+'</div>';
const date = (day,month) => '<div class="date"><small>'+month+'</small><strong>'+day+'</strong></div>';
const empty = text => '<p class="empty">'+text+'</p>';

function notify(message){
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => {toast.hidden = true;},4500);
}

function save(){
  try { localStorage.setItem(key,JSON.stringify(state)); return true; }
  catch { notify("This browser could not save your demo changes."); return false; }
}

function commit(title,detail){
  state.activity.unshift({title,detail,at:now()});
  save();
  render();
  notify(title);
}

// Shows a message inside the open dialog and keeps it open, so nothing the person typed is lost.
function fail(message){
  const error=modal.querySelector(".form-error");
  if (error){error.textContent=message;error.hidden=false;}
  return false;
}

const ago = iso => {
  const seconds=(new Date(iso)-Date.now())/1000;
  const units=[["year",31536e3],["month",2592e3],["week",604800],["day",86400],["hour",3600],["minute",60]];
  for (const [unit,size] of units) if (Math.abs(seconds)>=size) return new Intl.RelativeTimeFormat("en-IE",{numeric:"auto"}).format(Math.round(seconds/size),unit);
  return "just now";
};
const daysUntil = day => Math.round((fromIso(day)-fromIso(today()))/864e5);
const countdown = day => {
  const n=daysUntil(day);
  return n===0?"Due today":n===1?"Due tomorrow":n>1?"In "+n+" days":Math.abs(n)+" days overdue";
};

const hasYearEnd = () => state.documents.some(d=>d.purpose==="Year-end bookkeeping");
// locked → ready → (changes → ready) → approved
function accountsStage(){
  if (state.approvals) return "approved";
  if (state.changeRequest) return "changes";
  return hasYearEnd()?"ready":"locked";
}

function deadlines(){
  const stage=accountsStage();
  const done={"2027-01-29":hasYearEnd(),"2027-06-25":state.approvals,"2027-07-08":state.filed,"2027-09-23":false};
  return calendarEntries().filter(entry=>entry.kind==="deadline").map(entry=>{
    const d=fromIso(entry.day);
    const badges={"2027-01-29":hasYearEnd()?status("Submitted","good"):status("Action needed","act"),
      "2027-06-25":{approved:status("Approved","good"),changes:status("Changes requested","wait"),ready:status("Ready for you","act"),locked:status("After your records")}[stage],
      "2027-07-08":state.filed?status("Filed","good"):status("Provisional"),
      "2027-09-23":status("Provisional")};
    const soon=!done[entry.day]&&daysUntil(entry.day)<=14;
    const when=done[entry.day]?"2027":'<span class="'+(soon?"urgent":"")+'">'+countdown(entry.day)+'</span>';
    const detail=state.filed&&entry.day==="2027-07-08"?"Demo reference "+escapeText(state.filingReference):when+" · "+entry.detail;
    return tapRow(date(d.getDate().toString().padStart(2,"0"),formatDate(d,{month:"short"}).slice(0,3).toUpperCase()),entry.title,detail,
      "deadline:"+entry.day,badges[entry.day]);
  }).join("");
}

function approvals(){
  const badge=(staff
    ? {approved:status("Approved","good"),changes:status("Changes requested","act"),ready:status("With client","wait"),locked:status("Waiting for records")}
    : {approved:status("Approved","good"),changes:status("Changes requested","wait"),ready:status("Ready for you","act"),locked:status("After your records")})[accountsStage()];
  return tapRow(tile("documents"),"Annual accounts","Year ended 31 December 2026 · Version "+state.accountsVersion,"approve",badge);
}

function progress(){
  const steps=[["Send your records",hasYearEnd()],["Shiel prepares accounts",hasYearEnd()&&!state.changeRequest],["You approve",state.approvals],["Shiel files",state.filed]];
  const current=steps.findIndex(([,done])=>!done);
  return '<ol class="progress" aria-label="Year-end progress">'+steps.map(([label,done],i)=>
    '<li class="'+(done?"done":i===current?"current":"")+'"'+(i===current?' aria-current="step"':'')+'><span class="step-dot" aria-hidden="true">'+(done?"✓":i+1)+'</span><span class="step-label">'+label
    +'<span class="sr-only">'+(done?", done":i===current?", current step":"")+'</span></span></li>').join("")+'</ol>';
}

function onboardingSteps(){
  const o=state.onboarding;
  return [
    {key:"letter",title:"Sign your engagement letter",detail:o.letter?"Signed by "+escapeText(o.letter.name):"What we do for you, and the fee",done:Boolean(o.letter)},
    {key:"identity",title:"Verify your identity",detail:o.identity?"Verified":"Required by anti-money-laundering law",done:o.identity},
    {key:"agent",title:"Link Shiel to your Revenue account",detail:o.agent?"Confirmed in ROS":"So we can file tax returns for you",done:o.agent},
    {key:"company",title:"Confirm your company details",detail:o.company?"CRO "+escapeText(o.company.cro)+" · Tax ref. "+escapeText(o.company.tax):"CRO number, tax reference and address",done:Boolean(o.company)}
  ];
}
const setupLeft = () => onboardingSteps().filter(step=>!step.done).length;
const setupRows = () => onboardingSteps().map(step=>tapRow(tile(step.done?"check":"company"),step.title,step.detail,"setup:"+step.key,
  step.done?status("Done","good"):staff?status("Waiting on client","wait"):status("To do","act"))).join("");

function docRequestRows(list=state.docRequests){
  return list.map(r=>{
    const when=r.status==="open"?'<span class="'+(daysUntil(r.due)<=7?"urgent":"")+'">'+countdown(r.due)+'</span>':r.status==="sent"?"Sent "+ago(r.sentAt):"Received by Shiel";
    const files=r.files.length?" · "+r.files.length+" file"+(r.files.length===1?"":"s"):"";
    const badge=r.status==="open"?(staff?status("Waiting on client","wait"):status("To send","act"))
      :r.status==="sent"?(staff?status("To check","act"):status("With Shiel","wait")):status("Received","good");
    return tapRow(tile("documents"),escapeText(r.title),when+files,"docreq:"+r.id,badge);
  }).join("");
}

function clientHome(){
  const stage=accountsStage();
  const pendingQuote=state.requests.find(request=>request.status==="Quoted");
  const reply=state.requests.find(request=>request.unread);
  const left=setupLeft(), firstStep=onboardingSteps().find(step=>!step.done);
  const openDocs=state.docRequests.filter(r=>r.status==="open").sort((a,b)=>a.due.localeCompare(b.due));
  const next = pendingQuote ? ["Review your quote",pendingQuote.category+" · "+currency(pendingQuote.quote.cents),"View quote","quote:"+pendingQuote.id]
    : reply ? ["Victoria replied to you",reply.category,"Read reply","quote:"+reply.id]
    : left ? ["Finish setting up your account",left+" quick step"+(left===1?"":"s")+" left. Next: "+firstStep.title.toLowerCase()+".","Continue setup","setup:"+firstStep.key]
    : openDocs.length && daysUntil(openDocs[0].due)<=7 ? ["Shiel needs a document from you",openDocs[0].title+" · "+countdown(openDocs[0].due).toLowerCase(),"Send document","docreq:"+openDocs[0].id]
    : stage==="locked" ? ["Send your year-end bookkeeping","Add your completed books, bank statements and supporting records.","Upload records","upload"]
    : openDocs.length ? ["Shiel needs a document from you",openDocs[0].title+" · "+countdown(openDocs[0].due).toLowerCase(),"Send document","docreq:"+openDocs[0].id]
    : stage==="ready" ? ["Review your draft accounts","Version "+state.accountsVersion+" is ready. Approve it, or ask for changes.","Review accounts","approve"]
    : stage==="changes" ? ["Shiel is updating your accounts","You asked for changes to version "+state.accountsVersion+". We’ll let you know when the next version is ready.","View your request","approve"]
    : !state.paid ? ["Review your monthly invoice","View the demo invoice and try the payment flow.","View invoice","invoice"]
    : ["You’re up to date","You can follow work in progress or message Victoria any time.","Message Victoria","request"];
  const needs=[stage==="locked",stage==="ready",!state.paid,Boolean(pendingQuote),Boolean(reply),left>0].filter(Boolean).length+openDocs.length;
  const asks=state.docRequests.filter(r=>r.status!=="accepted");
  const subtitle="Year ended 31 Dec 2026 · "+(needs?needs+" thing"+(needs===1?" needs":"s need")+" you":"Nothing needs you right now");
  const activity = state.activity.slice(0,4).map(item=>row(tile("documents"),escapeText(item.title),escapeText(item.detail)+(item.at?' · <time datetime="'+escapeText(item.at)+'">'+ago(item.at)+'</time>':""))).join("");
  return heading("Your workspace",subtitle)
    + '<section class="hero"><div><p class="eyebrow">Your next action</p><h2>'+escapeText(next[0])+'</h2><p>'+escapeText(next[1])+'</p>'+button(next[2],next[3],true)+'</div></section>'
    + (left?panel("Getting set up · "+(4-left)+" of 4 done",setupRows()):"")
    + panel("Year-end 2026",progress())
    + '<div class="grid"><div class="stack">'+(asks.length?panel("Shiel needs from you",docRequestRows(asks),link("documents","All documents")):"")
    + panel("Upcoming dates",deadlines(),link("calendar","View calendar"))
    + panel("Bookkeeping",tapRow(tile("books"),"Bank transactions",state.transactions.length+" sample transactions · "+state.transactions.filter(t=>!t.approved).length+" awaiting review","open-books")) + panel("Recent activity",activity)+'</div><div class="stack">'+panel("Accounts approval",approvals())
    + panel("Your accountant",'<div class="contact"><div class="avatar">VS</div><div><h3>Victoria Shiel</h3><small>Usually replies within 1 working day</small></div>'+button("Message","request",true)+'</div>')
    + panel("Latest Shiel invoice",tapRow(tile("billing"),"Monthly accounting","€79.00 · Demo invoice","invoice",state.paid?status("Paid","good"):status("Payment due","act")))+'</div></div>';
}

function documents(){
  const purposes=["Requested by Shiel","Year-end bookkeeping","Supplier invoices and receipts","Sales invoices","Other supporting records"];
  const groups=purposes.map(purpose=>{
    const entries=state.documents.filter(d=>d.purpose===purpose);
    return entries.length?panel(purpose,entries.map(d=>tapRow(tile("documents"),escapeText(d.name),d.submittedAt?"Submitted "+formatDate(new Date(d.submittedAt),{dateStyle:"medium"}):"Demo submission","document:"+d.id,status(d.reviewed?"Reviewed":"Submitted",d.reviewed?"good":""))).join("")):"";
  }).join("");
  return heading("Documents","Submit records or find documents shared by Shiel.",button("Upload","upload",true))
    + '<div class="stack">'+(state.docRequests.length?panel("Requests from Shiel",docRequestRows()):"")+panel("Shared by Shiel",approvals())
    +(groups||panel("Your submissions",empty("Use the upload button to submit sample records.")))+'</div>';
}

function companyView(){
  const c=state.onboarding.company;
  const details=c?'<dl class="book-report"><dt>Company name</dt><dd>Example Studio Ltd</dd><dt>CRO number</dt><dd>'+escapeText(c.cro)+'</dd><dt>Tax reference</dt><dd>'+escapeText(c.tax)+'</dd><dt>Financial year end</dt><dd>31 December</dd><dt>Registered address</dt><dd class="address">'+escapeText(c.address)+'</dd></dl>'
    :empty("Not confirmed yet.");
  return heading("Company","Your company details and account setup.")
    + '<div class="stack">'+panel("Account setup · "+(4-setupLeft())+" of 4 done",setupRows())
    + panel("Company details",details,staff?"":button(c?"Edit":"Add details","setup:company"))
    + panel("People",row('<div class="avatar">ES</div>',"You","Director · can approve accounts and pay invoices",status("Owner"))
      +'<p class="empty">Inviting another director or your bookkeeper will be available in the live workspace.</p>')+'</div>';
}

function newRequest(category,text){
  const request={id:crypto.randomUUID(),category,message:text,status:"Received",at:now(),thread:[{from:"client",text,at:now()}]};
  state.requests.unshift(request);
  return request;
}

function threadPreview(r){
  const last=r.thread.at(-1);
  return escapeText((last.from==="client"?"You: ":"Victoria: ")+last.text)+' · '+ago(last.at);
}

// Badge from the point of view of whoever is looking (client or staff).
function threadStatus(r){
  if (r.status==="Accepted") return status("Quote accepted","good");
  if (r.status==="Quoted") return staff?status("Quote sent","wait"):status("Quote to review","act");
  const waitingOnShiel=r.thread.at(-1).from==="client";
  if (staff) return waitingOnShiel?status("Needs reply","act"):status("Replied","good");
  if (r.unread) return status("New reply","act");
  return waitingOnShiel?status("Waiting for Shiel","wait"):status("Replied","good");
}

function requests(){
  const entries = state.requests.map(r=>tapRow(tile("requests"),escapeText(r.category),threadPreview(r),"quote:"+r.id,threadStatus(r))).join("");
  return heading("Messages","Talk to Victoria or ask for extra work. Replies usually within 1 working day.",button("New message","request",true))
    + panel("Your conversations",entries||empty("Messages and any quotes from Shiel will appear here."));
}

function staffHome(){
  const submissions = state.documents.map(d=>tapRow(tile("documents"),escapeText(d.name),escapeText(d.purpose),"review:"+d.id,status(d.reviewed?"Reviewed":"Needs review",d.reviewed?"good":"act"))).join("");
  const extras = state.requests.map(r=>tapRow(tile("requests"),escapeText(r.category),threadPreview(r),"quote:"+r.id,threadStatus(r))).join("");
  return heading("Staff work queue","Example Studio Ltd · Year ended 31 Dec 2026")
    + '<div class="stack">'+panel("Records to review",submissions||empty("Client submissions will appear here."))
    + panel("Document requests",docRequestRows()||empty("Ask the client for a document and it will appear here."),button("New request","docreq-new"))
    + (setupLeft()?panel("Client setup · "+(4-setupLeft())+" of 4 done",setupRows()):"")
    + panel("Annual accounts",approvals())
    + panel("Bookkeeping review",tapRow(tile("books"),"Review transactions",state.transactions.filter(t=>!t.approved).length+" transactions awaiting review","open-books")) + panel("Client messages",extras||empty("Client messages will appear here."))
    + panel("Filing workflow",row(tile("calendar"),"CRO annual return",state.filed?"Demo reference "+escapeText(state.filingReference):state.approvals?"Accounts approved":"Waiting for client approval",state.filed?status("Filed","good"):state.approvals?button("Record filing","file"):status("Waiting","wait")))+'</div>';
}

const isoDate = date => [
  String(date.getFullYear()).padStart(4,"0"),
  String(date.getMonth()+1).padStart(2,"0"),
  String(date.getDate()).padStart(2,"0")
].join("-");
const formatDate = (date, options) => new Intl.DateTimeFormat("en-IE",options).format(date);
const fromIso = value => new Date(value+"T12:00:00");
const today = () => isoDate(new Date());
let selectedDay = today();
let visibleMonth = fromIso(selectedDay.slice(0,7)+"-01");

function calendarEntries(){
  return [
    {day:"2027-01-29",title:"Year-end records",detail:"Client target",kind:"deadline"},
    {day:"2027-06-25",title:"Accounts approval",detail:"Client target",kind:"deadline"},
    {day:"2027-07-08",title:"CRO annual return",detail:state.filed?"Filed in demo":"Provisional annual return date",kind:"deadline"},
    {day:"2027-09-23",title:"Corporation Tax return",detail:"Provisional · If required",kind:"deadline"},
    ...state.docRequests.filter(r=>r.status==="open").map(r=>({id:r.id,day:r.due,title:r.title,detail:"Requested by Shiel",kind:"request"})),
    ...state.events.map(event=>({...event,kind:"event"}))
  ];
}

function calendarView(){
  const entries = calendarEntries();
  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const offset = (visibleMonth.getDay()+6)%7;
  const days = new Date(year,month+1,0).getDate();
  const count = Math.ceil((offset+days)/7)*7;
  const cells = Array.from({length:count},(_,index)=>{
    const date = new Date(year,month,index-offset+1,12);
    const day = isoDate(date);
    const matches = entries.filter(entry=>entry.day===day);
    const types = [...new Set(matches.map(entry=>entry.kind))];
    const label = formatDate(date,{dateStyle:"full"})+(matches.length?", "+matches.length+" entries":"");
    return '<button class="calendar-day'+(date.getMonth()!==month?' outside':'')+'" data-action="cal-day:'+day+'" aria-label="'+escapeText(label)+'" aria-pressed="'+(day===selectedDay)+'" '+(day===today()?'aria-current="date"':'')+'><span class="day-number">'+date.getDate()+'</span><span class="day-markers">'+types.map(type=>'<span class="marker '+type+'"></span>').join("")+'</span><span class="day-labels">'+matches.slice(0,2).map(entry=>'<span class="calendar-chip '+entry.kind+'">'+escapeText(entry.title)+'</span>').join("")+(matches.length>2?'<small>+'+(matches.length-2)+' more</small>':'')+'</span></button>';
  }).join("");
  const names = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
  const monthKey=isoDate(visibleMonth).slice(0,7);
  const nextEntry=!entries.some(entry=>entry.day.startsWith(monthKey))&&entries.filter(entry=>entry.day>isoDate(visibleMonth)).sort((a,b)=>a.day.localeCompare(b.day))[0];
  const hint=nextEntry?'<div class="calendar-hint"><span>Nothing this month. Next: <strong>'+escapeText(nextEntry.title)+'</strong> on '+formatDate(fromIso(nextEntry.day),{day:"numeric",month:"long"})+'</span>'+button("Go to date","calendar-jump:"+nextEntry.day)+'</div>':"";
  const agenda = entries.filter(entry=>entry.day===selectedDay).map(entry=>
    tapRow(tile(entry.kind==="event"?"calendar":"documents"),escapeText(entry.title),
      escapeText(entry.kind==="event"?[entry.time,entry.detail].filter(Boolean).join(" · ")||"All day":entry.detail),
      entry.kind==="event"?"cal-edit:"+entry.id:entry.kind==="request"?"docreq:"+entry.id:"deadline:"+entry.day,
      entry.kind==="deadline"?status("Shiel milestone"):entry.kind==="request"?status("To send","act"):"")
  ).join("");
  return heading("Calendar","See your deadlines and keep track of your own plans.",'<div class="page-actions">'+button("Add to my calendar","cal-ics")+button("Add event","cal-add",true)+'</div>')
    + '<section class="card calendar"><div class="calendar-toolbar"><h2 aria-live="polite">'+formatDate(visibleMonth,{month:"long",year:"numeric"})+'</h2><div class="calendar-controls">'
    +'<button class="secondary" data-action="cal-prev" aria-label="Previous month">‹</button>'+button("Today","cal-today")+'<button class="secondary" data-action="cal-next" aria-label="Next month">›</button></div></div>'
    + hint+'<div class="calendar-week">'+names.map(name=>'<span aria-label="'+name+'">'+name.slice(0,3)+'</span>').join("")+'</div><div class="calendar-grid">'+cells+'</div>'
    + '<div class="calendar-legend"><span><i class="marker deadline"></i> Shiel milestones</span><span><i class="marker request"></i> Documents due</span><span><i class="marker event"></i> Your events</span></div></section>'
    + '<div class="calendar-agenda">'+panel(formatDate(fromIso(selectedDay),{weekday:"long",day:"numeric",month:"long"}),agenda||empty("Nothing scheduled for this day."),button("Add to this day","cal-add"))+panel("Upcoming dates",deadlines())+'</div>';
}

function selectDay(day){
  selectedDay=day;
  visibleMonth=fromIso(day.slice(0,7)+"-01");
}

function updateCalendar(action){
  render();
  main.querySelector('[data-action="'+action+'"]')?.focus({preventScroll:!action.startsWith("cal-day:")});
}

function shiftMonth(delta){
  const next = new Date(visibleMonth.getFullYear(),visibleMonth.getMonth()+delta,1,12);
  selectDay(isoDate(next));
  updateCalendar(delta<0?"cal-prev":"cal-next");
}

function calendarForm(event){
  const editing=Boolean(event);
  const fields='<label>Event name<input name="title" maxlength="90" required value="'+escapeText(event?.title??"")+'"></label>'
    +'<div class="calendar-fields"><label>Date<input type="date" name="day" required value="'+escapeText(event?.day??selectedDay)+'"></label>'
    +'<label>Time (optional)<input type="time" name="time" value="'+escapeText(event?.time??"")+'"></label></div>'
    +'<label>Notes (optional)<textarea name="detail" maxlength="300">'+escapeText(event?.detail??"")+'</textarea></label>';
  dialog(editing?"Edit event":"Add event",fields,editing?"Save changes":"Add event",data=>{
    const title=data.get("title").trim();
    if (!title) return fail("Enter an event name.");
    const next={id:event?.id??crypto.randomUUID(),title,day:data.get("day"),time:data.get("time"),detail:data.get("detail").trim()};
    if (editing) state.events=state.events.map(item=>item.id===event.id?next:item);
    else state.events.push(next);
    selectDay(next.day);
    commit(editing?"Calendar event updated":"Calendar event added",next.title);
  });
  if (editing){
    const remove=document.createElement("button");
    remove.type="button";
    remove.className="secondary";
    remove.textContent="Remove event";
    remove.onclick=()=>{
      modal.close();
      dialog("Remove event?",'<p>'+escapeText(event.title)+' will be removed from your calendar.</p>',"Remove event",()=>{
        state.events=state.events.filter(item=>item.id!==event.id);
        commit("Calendar event removed",event.title);
      });
    };
    modal.querySelector("form").append(remove);
  }
}

const calendarActions = {
  "cal-prev":()=>shiftMonth(-1),
  "cal-next":()=>shiftMonth(1),
  "cal-today":()=>{selectDay(today());updateCalendar("cal-today");},
  "cal-day":day=>{selectDay(day);updateCalendar("cal-day:"+day);},
  "cal-add":()=>calendarForm(),
  // An .ics file works with Google Calendar, Outlook and Apple Calendar. Shiel deadlines get a reminder 7 days before.
  "cal-ics":()=>{
    const esc=value=>String(value).replace(/[\\;,]/g,m=>"\\"+m).replace(/\n/g,"\\n");
    const stamp=new Date().toISOString().replace(/[-:]|\.\d+/g,"");
    const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Shiel Accountants//Client workspace demo//EN","CALSCALE:GREGORIAN","X-WR-CALNAME:Shiel · Example Studio Ltd"];
    for (const entry of calendarEntries()) {
      const day=entry.day.replace(/-/g,"");
      const after=isoDate(new Date(fromIso(entry.day).getTime()+864e5)).replace(/-/g,"");
      lines.push("BEGIN:VEVENT","UID:"+(entry.id||entry.day+"-"+entry.title.replace(/\W+/g,"-").toLowerCase())+"@shiel-demo","DTSTAMP:"+stamp,
        ...(entry.time?["DTSTART:"+day+"T"+entry.time.replace(":","")+"00"]:["DTSTART;VALUE=DATE:"+day,"DTEND;VALUE=DATE:"+after]),
        "SUMMARY:"+esc(entry.kind==="event"?entry.title:"Shiel: "+entry.title),
        ...(entry.detail?["DESCRIPTION:"+esc(entry.detail)]:[]),
        ...(entry.kind==="event"?[]:["BEGIN:VALARM","ACTION:DISPLAY","TRIGGER:-P7D","DESCRIPTION:"+esc(entry.title+" is due in 7 days"),"END:VALARM"]),
        "END:VEVENT");
    }
    lines.push("END:VCALENDAR");
    downloadFile("shiel-deadlines.ics",lines.join("\r\n")+"\r\n","text/calendar;charset=utf-8");
    notify("Calendar file downloaded. Open it to add the dates to your calendar.");
  },
  "cal-edit":id=>{
    const event=state.events.find(item=>item.id===id);
    if(event) calendarForm(event);
  }
};

const bookCategories=["Sales income","Software","Professional fees","Travel","Office costs","Marketing","Bank charges","Payroll","Pension","Director funding / transfers","Other","Uncategorised"];
const expenseCategories=new Set(["Software","Professional fees","Travel","Office costs","Marketing","Bank charges","Payroll","Pension"]);
const bookMoney=(n,c=state.bankCurrency)=>new Intl.NumberFormat("en-IE",{style:"currency",currency:c}).format(n/100);
let bookFilter="all",bookQuery="";
function suggestCategory(description,amount){
  if(/upwork|stripe|sales|customer/i.test(description)&&amount>0)return "Sales income";
  if(/adobe|software|hosting|subscription/i.test(description))return "Software";
  if(/accountant|shiel|legal/i.test(description))return "Professional fees";
  if(/bank fee|commission|platform fee/i.test(description))return "Bank charges";
  if(/pension/i.test(description))return "Pension";
  if(/salary|payroll/i.test(description))return "Payroll";
  if(/director loan|transfer/i.test(description))return "Director funding / transfers";
  return "Uncategorised";
}
const bookSample=[
  ["2026-11-03","Upwork consultancy payment",450000],
  ["2026-11-04","Upwork platform fee",-45000],
  ["2026-11-07","Adobe subscription",-2999],
  ["2026-11-10","Shiel Accountants",-22500],
  ["2026-11-15","Unknown supplier",-8500],
  ["2026-11-25","Director payroll",-220000]
];
function addBookRows(rows,source){
  const existing=new Set(state.transactions.map(t=>t.fingerprint));
  let added=0,duplicates=0;
  // Occurrence number distinguishes identical legitimate payments in the same statement.
  const occurrences=new Map();
  for(const [date,description,cents] of rows){
    const base=JSON.stringify([date,description.trim(),cents]);
    const number=(occurrences.get(base)||0)+1; occurrences.set(base,number);
    const fingerprint=base+"#"+number;
    if(existing.has(fingerprint)){duplicates++;continue;}
    existing.add(fingerprint);
    state.transactions.push({id:crypto.randomUUID(),date,description,cents,source,fingerprint,category:suggestCategory(description,cents),receipt:"",vat:0,approved:false,notes:""});
    added++;
  }
  return {added,duplicates};
}
function parseBookCSV(raw){
  const rows=[];let row=[],field="",quoted=false;
  for(let i=0;i<raw.length;i++){
    const ch=raw[i];
    if(ch==='"'){if(quoted&&raw[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}
    else if(ch===","&&!quoted){row.push(field);field="";}
    else if((ch==="\n"||ch==="\r")&&!quoted){if(ch==="\r"&&raw[i+1]==="\n")i++;row.push(field);if(row.some(x=>x.trim()))rows.push(row);row=[];field="";}
    else field+=ch;
  }
  if(quoted)throw Error("A CSV quote is not closed.");
  row.push(field);if(row.some(x=>x.trim()))rows.push(row);
  if(!rows.length)throw Error("The file is empty.");
  const headers=rows.shift().map(x=>x.replace(/^\uFEFF/,"").trim().toLowerCase());
  const indexes=["date","description","amount"].map(x=>headers.indexOf(x));
  if(indexes.some(i=>i<0))throw Error("Use columns date, description, amount.");
  if(rows.length>2000)throw Error("Please import no more than 2,000 sample rows at a time.");
  return rows.map((r,i)=>{
    const [date,description,amount]=indexes.map(j=>String(r[j]??"").trim());
    const d=new Date(date+"T00:00:00Z");
    const n=Number(amount);
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==date||!description||description.length>300||!/^[-+]?\d+(\.\d{1,2})?$/.test(amount)||!Number.isFinite(n)||Math.abs(n)>1e8||n===0)throw Error("Invalid row "+(i+2)+". Use YYYY-MM-DD and a signed decimal amount.");
    return [date,description,Math.round(n*100)];
  });
}
function bookReport(){
  const all=state.transactions,approved=all.filter(t=>t.approved);
  const incoming=all.reduce((n,t)=>n+Math.max(0,t.cents),0),outgoing=all.reduce((n,t)=>n+Math.max(0,-t.cents),0);
  const revenue=approved.filter(t=>t.category==="Sales income").reduce((n,t)=>n+t.cents,0);
  const costs=approved.filter(t=>expenseCategories.has(t.category)).reduce((n,t)=>n-t.cents,0);
  const vat=approved.reduce((n,t)=>n+(t.cents<0?t.vat:0),0);
  return {incoming,outgoing,approved:approved.length,revenue,costs,vat};
}
function bookkeepingView(){
  const report=bookReport(),all=state.transactions;
  const visible=all.filter(t=>(bookFilter==="all"||(bookFilter==="review"&&!t.approved)||(bookFilter==="approved"&&t.approved)||(bookFilter==="missing"&&t.cents<0&&!t.receipt))&&[t.description,t.category,t.date].join(" ").toLowerCase().includes(bookQuery.toLowerCase())).sort((a,b)=>b.date.localeCompare(a.date));
  const metrics=[["Money in",bookMoney(report.incoming)],["Money out",bookMoney(report.outgoing)],["Net movement",bookMoney(report.incoming-report.outgoing)],["Awaiting review",String(all.length-report.approved)]].map(([label,value])=>'<div class="book-metric"><small>'+label+'</small><strong>'+value+'</strong></div>').join("");
  const rows=visible.map(t=>'<button class="book-row" data-action="book-detail:'+t.id+'"><span class="book-symbol '+(t.cents>0?"income":"")+'">'+(t.cents>0?"+":"−")+'</span><span class="book-details"><strong>'+escapeText(t.description)+'</strong><small>'+escapeText(t.date)+' · '+escapeText(t.category)+'</small><span class="book-tags">'+status(t.approved?"Approved":"Needs review",t.approved?"good":"wait")+(t.receipt?status("Receipt matched"):"")+'</span></span><strong class="book-amount '+(t.cents>0?"positive":"")+'">'+bookMoney(t.cents)+'</strong><span aria-hidden="true" class="row-chevron">›</span></button>').join("");
  return heading("Bookkeeping","Review and organise bank activity before your accountant prepares the accounts.")
    + '<div class="book-notice"><strong>Demo only · No live bank connection</strong><p>Use fictional transactions and sample files only. This workspace stores demo records in this browser, not a secure accounting ledger.</p></div>'
    + '<section class="card book-bank"><div><div class="book-bank-icon">'+icon("books")+'</div><h2>'+ (state.bankDemo?"Sample bank account":"Connect a business bank account")+'</h2><p>'+ (state.bankDemo?"Sample feed · "+escapeText(state.bankCurrency)+" · No actual account connected":"Open Banking is not yet configured. Try a sample feed or import a fictional CSV.")+'</p></div><div class="book-actions">'+button(state.bankDemo?"Sample feed":"Connect bank","book-connect",true)+button("Import CSV","book-import")+'</div></section>'
    + '<div class="book-metrics">'+metrics+'</div>'
    + '<div class="book-layout">'+panel("Transactions",'<div class="book-filter"><label for="book-search">Search transactions</label><input id="book-search" value="'+escapeText(bookQuery)+'" placeholder="Search by name or category"><label for="book-filter">Filter</label><select id="book-filter">'+[["all","All transactions"],["review","Needs review"],["approved","Approved"],["missing","Missing receipt"]].map(([v,l])=>'<option value="'+v+'" '+(bookFilter===v?"selected":"")+'>'+l+'</option>').join("")+'</select></div><div class="book-list">'+(rows||empty("No transactions to show. Add sample bank activity to get started."))+'</div>',button("Export CSV","book-export"))
    + '<div class="stack">'+panel("Approved summary",'<p class="subtitle">Illustrative cash-based summary, not statutory accounts or a VAT return.</p><dl class="book-report"><dt>Sales income</dt><dd>'+bookMoney(report.revenue)+'</dd><dt>Expense payments</dt><dd>'+bookMoney(report.costs)+'</dd><dt>Suggested VAT recovery</dt><dd>'+bookMoney(report.vat)+'</dd><dt>Reviewed transactions</dt><dd>'+report.approved+' / '+all.length+'</dd></dl>')
    + panel("Review workflow",'<p class="subtitle">'+(staff?"Staff demo view: review categories, receipts and VAT, then approve.":"Add explanations and match sample receipts; Shiel reviews before approval.")+'</p>'+button(staff?"Client view":"Ask Shiel","book-help"))+'</div></div>';
}
const bookActions={
  "open-books"(){location.hash="books";},
  "book-connect"(){dialog("Connect your bank",'<p>Live Open Banking is not enabled. No credentials, account details or bank authorisation are collected.</p><p>Try a fictional EUR or GBP account and sample transactions.</p><label>Currency<select name="currency"><option>EUR</option><option>GBP</option></select></label>',"Load sample feed",data=>{
    const c=data.get("currency");if(state.transactions.length&&c!==state.bankCurrency)return fail("Use the same currency as existing demo records.");
    state.bankCurrency=c;state.bankDemo=true;const result=addBookRows(bookSample,"Sample feed");commit("Sample feed loaded",result.added+" new · "+result.duplicates+" duplicate rows");
  });},
  "book-import"(){dialog("Import sample bank CSV",'<p>Use fictional data only. Choose a CSV with date, description and amount columns. Income is positive; expenses are negative. Dates must be YYYY-MM-DD.</p><label>Currency<select name="currency"><option>EUR</option><option>GBP</option></select></label><label>Sample CSV<input type="file" accept=".csv,text/csv" name="csv" required></label>'+button("Download example CSV","book-template"),"Import sample transactions",async data=>{
    try{const f=data.get("csv"),c=data.get("currency");if(!f||f.size>1e6)throw Error("Choose a CSV smaller than 1 MB.");if(state.transactions.length&&c!==state.bankCurrency)throw Error("Use the same currency as existing demo records.");
      const rows=parseBookCSV(await f.text());state.bankCurrency=c;const result=addBookRows(rows,"CSV import");commit("Sample CSV imported",result.added+" new · "+result.duplicates+" duplicate rows");
    }catch(e){return fail(e.message);}
  });},
  "book-template"(){downloadBookCSV("sample-bank.csv","date,description,amount\n2026-11-03,Sample client,4500.00\n2026-11-04,Software,-29.99\n");},
  "book-detail"(id){
    const t=state.transactions.find(x=>x.id===id);if(!t)return;
    const options=state.documents.filter(d=>d.purpose==="Supplier invoices and receipts"||d.purpose==="Sales invoices");
    dialog("Transaction details",'<p><strong>'+escapeText(t.description)+'</strong><br>'+escapeText(t.date)+' · '+bookMoney(t.cents)+' · '+escapeText(t.source)+'</p><label>Suggested category<select name="category">'+bookCategories.map(c=>'<option '+(c===t.category?"selected":"")+'>'+c+'</option>').join("")+'</select></label><label>Match sample receipt<select name="receipt"><option value="">No receipt matched</option>'+options.map(d=>'<option value="'+escapeText(d.id)+'" '+(d.id===t.receipt?"selected":"")+'>'+escapeText(d.name)+'</option>').join("")+'</select></label><label>Notes<textarea name="notes" maxlength="600">'+escapeText(t.notes)+'</textarea></label>'+(staff&&t.cents<0?'<label>Eligible VAT amount (demo)<input name="vat" type="number" step="0.01" min="0" max="'+(-t.cents/100)+'" value="'+(t.vat/100).toFixed(2)+'"></label>':"")+(staff?'<label class="check"><input type="checkbox" name="approve" '+(t.approved?"checked":"")+'>Approve transaction for demo reporting</label>':"")+'<div class="book-actions">'+button("Ask about this transaction","book-query:"+id)+button("Upload sample receipt","upload")+'</div>',"Save transaction",data=>{
      const category=data.get("category");if(!bookCategories.includes(category))return;
      const newVat=staff&&t.cents<0?Math.round(Number(data.get("vat"))*100):t.vat;
      if(!Number.isFinite(newVat)||newVat<0||newVat>Math.max(0,-t.cents))return fail("VAT must be between zero and the expense amount.");
      t.category=category;t.receipt=data.get("receipt");t.notes=data.get("notes");t.vat=newVat;
      t.approved=staff&&data.has("approve")&&category!=="Uncategorised";commit("Transaction updated",t.description);
    });
    // Keep the category, receipt and notes if the person leaves through "Ask about this transaction" or "Upload sample receipt".
    modal.onleave=()=>{
      const data=new FormData(modal.querySelector("form"));
      if(bookCategories.includes(data.get("category")))t.category=data.get("category");
      t.receipt=data.get("receipt")??t.receipt;t.notes=data.get("notes")??t.notes;save();
    };
  },
  "book-query"(id){const t=state.transactions.find(x=>x.id===id);if(!t)return;dialog("Transaction query",'<p>'+escapeText(t.description)+' · '+bookMoney(t.cents)+'</p><label>Question or explanation<textarea name="message" required maxlength="600"></textarea></label>',"Send to Shiel",data=>{const text=data.get("message").trim();if(!text)return fail("Write your question or explanation.");newRequest("Bookkeeping query",t.description+" · "+bookMoney(t.cents)+" · "+text);commit("Transaction query sent",t.description);});},
  "book-help"(){if(staff){staff=false;render();}else actions.request();},
  "book-export"(){const safe=v=>'"'+String(v).replace(/^[=+@-](?=\D)/,"'$&").replaceAll('"','""')+'"';const rows=state.transactions.map(t=>[t.date,t.description,(t.cents/100).toFixed(2),state.bankCurrency,t.category,t.approved?"approved":"review",(t.vat/100).toFixed(2),t.notes].map(safe).join(","));downloadBookCSV("shiel-demo-transactions.csv",["date,description,amount,currency,category,status,vat,notes",...rows].join("\n"));}
};
const downloadBookCSV=(name,content)=>downloadFile(name,content,"text/csv;charset=utf-8");
function downloadFile(name,content,type){const a=document.createElement("a");const url=URL.createObjectURL(new Blob([content],{type}));a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
document.addEventListener("change",e=>{if(e.target.id==="book-filter"){bookFilter=e.target.value;render();document.getElementById("book-filter")?.focus();}});
document.addEventListener("input",e=>{if(e.target.id==="book-search"){bookQuery=e.target.value;const start=e.target.selectionStart;render();const search=document.getElementById("book-search");search?.focus();search?.setSelectionRange(start,start);}});

function render(){
  const requested = location.hash.slice(1);
  const screen = Object.hasOwn(links,requested)?requested:"home";
  const unread=state.requests.some(r=>r.unread)&&!staff;
  const navLink=name=>'<a href="#'+name+'" '+(name===screen?'aria-current="page"':'')+'>'+icon(name)+'<span>'+links[name]
    +(name==="requests"&&unread?'<i class="nav-dot"><span class="sr-only">, new reply</span></i>':'')+'</span></a>';
  document.getElementById("desktop").innerHTML=Object.keys(links).map(navLink).join("");
  const inMore=!mobilePrimary.includes(screen);
  document.getElementById("mobile").innerHTML=mobilePrimary.map(navLink).join("")
    +'<button type="button" class="nav-more" data-action="more" aria-haspopup="dialog"'+(inMore?' aria-current="page"':'')+'>'+icon("more")+'<span>'+(inMore?links[screen]:"More")+'</span></button>';
  document.querySelector("#switch").textContent=staff?"Client view":"Staff view";
  const views = {home:staff?staffHome:clientHome,documents,requests,books:bookkeepingView,
    calendar:calendarView,company:companyView,
    billing:()=>heading("Billing","View fees payable to Shiel and your payment history.")
      + panel("Shiel invoices",tapRow(tile("billing"),"Monthly accounting","Demo invoice · €79.00","invoice",state.paid?status("Paid","good"):status("Payment due","act")))};
  main.innerHTML=views[screen]();
}

// onSubmit may return false (usually via fail()) to keep the dialog open with an error message.
function dialog(title, fields, label, onSubmit){
  modal.onleave=null;
  modal.innerHTML='<div class="dialog-top"><h2 id="modal-title">'+title+'</h2><button class="close" type="button" aria-label="Close">×</button></div><form class="fields">'+fields
    +'<p class="form-error" role="alert" hidden></p>'+(label?'<button class="primary" type="submit">'+label+'</button>':'')+'</form>';
  modal.querySelector(".close").onclick=()=>modal.close();
  const form=modal.querySelector("form");
  form.onsubmit=async event=>{
    event.preventDefault();
    const submit=form.querySelector('[type="submit"]');
    if (submit) submit.disabled=true;
    const result=await onSubmit(new FormData(form),form);
    if (submit) submit.disabled=false;
    if (result===false) return;
    if (modal.open && modal.contains(form)) modal.close();
  };
  modal.showModal();
}

const auditLog = () => state.accountsLog.length
  ? '<h3>History</h3><ul class="audit">'+state.accountsLog.map(e=>'<li><strong>'+escapeText(e.action)+'</strong> · Version '+e.version+' · '+escapeText(e.by)
    +'<br><small>'+formatDate(new Date(e.at),{dateStyle:"medium",timeStyle:"short"})+'</small>'+(e.note?'<br>“'+escapeText(e.note)+'”':'')+'</li>').join("")+'</ul>'
  : "";
const logAccounts = (action,by,note="") => state.accountsLog.unshift({action,by,note,version:state.accountsVersion,at:now()});
const accountsSummary = () => '<div class="card statement"><p><strong>Sample summary · Version '+state.accountsVersion+'</strong></p><dl class="book-report"><dt>Revenue</dt><dd>€0.00</dd><dt>Pre-trade costs</dt><dd>€240.00</dd><dt>Loss for the year</dt><dd>(€240.00)</dd></dl></div>';

const currency = cents => new Intl.NumberFormat("en-IE",{style:"currency",currency:"EUR"}).format(cents/100);
const actions = {
  ...calendarActions,
  ...bookActions,
  deadline(day){
    const entry=calendarEntries().find(item=>item.kind==="deadline"&&item.day===day);
    if(!entry) return;
    const descriptions={
      "2027-01-29":"Send your completed bookkeeping, bank statements and supporting records.",
      "2027-06-25":"Review the annual accounts and approve the current version when you are ready.",
      "2027-07-08":state.filed?"Demo filing reference: "+state.filingReference:"Shiel will verify the annual return date in CORE and let you know if it needs your approval.",
      "2027-09-23":"Shiel will confirm the return requirement and filing deadline in ROS."
    };
    const accountsLabel={approved:"View approved accounts",changes:"View your change request",ready:"Review accounts",locked:"About your accounts"}[accountsStage()];
    const next=day==="2027-01-29"?button(hasYearEnd()?"Upload more records":"Upload records","upload",!hasYearEnd()):day==="2027-06-25"?button(accountsLabel,"approve",accountsStage()==="ready"):"";
    dialog(entry.title,'<p><strong>'+formatDate(fromIso(day),{dateStyle:"full"})+'</strong><br>'+entry.detail+'</p><p>'+escapeText(descriptions[day])+'</p><div class="milestone-actions">'+next+button("Show in calendar","calendar-jump:"+day)+'</div>');
  },
  "calendar-jump"(day){
    selectDay(day);
    if(location.hash!=="#calendar") location.hash="calendar";
    else updateCalendar("cal-day:"+day);
  },
  document(id){
    const record=state.documents.find(item=>item.id===id);
    if(!record) return;
    dialog(escapeText(record.name),'<p><strong>'+escapeText(record.purpose)+'</strong></p><p>'+(record.reviewed?"Reviewed by Shiel":"Submitted for review")+'. This demo saves the file name only.</p>');
  },
  upload(){
    dialog("Upload records", '<p>Use sample files only. This demo stores file names on this device.</p><label>What are you sending?<select name="purpose"><option>Year-end bookkeeping</option><option>Supplier invoices and receipts</option><option>Sales invoices</option><option>Other supporting records</option></select></label><label>Choose files<input type="file" name="files" multiple required></label>',"Submit records",
      data=>{
        const files=data.getAll("files").filter(file=>file.name);
        if (!files.length) return fail("Choose at least one file.");
        const firstYearEnd=!hasYearEnd()&&data.get("purpose")==="Year-end bookkeeping";
        state.documents.unshift(...files.map(file=>({id:crypto.randomUUID(),name:file.name,purpose:data.get("purpose"),submittedAt:now(),reviewed:false})));
        // In the demo Shiel "prepares" the draft straight away so the whole journey can be tried in one sitting.
        if (firstYearEnd) {
          state.activity.unshift({title:"Draft accounts ready to review",detail:"Version "+state.accountsVersion+" · Demo: prepared straight away",at:now()});
          logAccounts("Draft issued","Shiel");
        }
        commit("Records submitted", files.length+" file name"+(files.length===1?"":"s")+" saved in this demo");
      });
  },
  approve(){
    const intro='<p>Example Studio Ltd · Year ended 31 December 2026 · Version '+state.accountsVersion+'</p>';
    const stage=accountsStage();
    if (stage==="locked") {
      dialog("Annual accounts",'<p>Your draft accounts will appear here once you’ve sent your year-end records and Shiel has prepared them.</p>'+(staff?"":'<div class="milestone-actions">'+button("Upload records","upload",true)+'</div>'));
      return;
    }
    if (stage==="approved") {
      const r=state.approvalRecord;
      dialog("Approved accounts",intro+(r?'<p>Approved by <strong>'+escapeText(r.name)+'</strong> on '+formatDate(new Date(r.at),{dateStyle:"long",timeStyle:"short"})+'.</p>':'<p>Approval recorded.</p>')+accountsSummary()+auditLog());
      return;
    }
    if (stage==="changes") {
      dialog("Changes requested",intro+'<p>“'+escapeText(state.changeRequest)+'”</p><p>'+(staff?"Update the accounts, then issue a new version for the client to approve.":"Shiel is preparing version "+(state.accountsVersion+1)+". You’ll be asked to review it when it’s ready.")+'</p>'
        +(staff?'<div class="milestone-actions">'+button("Issue version "+(state.accountsVersion+1),"new-version",true)+'</div>':"")+auditLog());
      return;
    }
    if (staff) {
      dialog("Draft accounts",intro+accountsSummary()+'<p>Waiting for the client to approve or ask for changes.</p>'+auditLog());
      return;
    }
    dialog("Review draft accounts",intro+accountsSummary()
      +'<p>Something not right? '+button("Ask for changes","request-changes")+'</p>'
      +'<label>Type your full name to sign<input name="signer" autocomplete="name" maxlength="80" required></label>'
      +'<label class="check"><input name="confirm" type="checkbox" required> As a director of Example Studio Ltd, I approve version '+state.accountsVersion+' of the annual accounts.</label>'+auditLog(),
      "Approve version "+state.accountsVersion,data=>{
        const name=data.get("signer").trim();
        if (name.length<3) return fail("Type your full name to sign.");
        state.approvals=true;
        state.approvalRecord={name,version:state.accountsVersion,at:now()};
        logAccounts("Approved",name);
        commit("Accounts approved","Version "+state.accountsVersion+" · Signed by "+name);
      });
  },
  "request-changes"(){
    dialog("Ask for changes",'<p>Tell Victoria what needs to change in version '+state.accountsVersion+'. Your request also appears in Messages.</p><label>What should change?<textarea name="note" required maxlength="1200"></textarea></label>',"Send change request",data=>{
      const note=data.get("note").trim();
      if (!note) return fail("Describe what should change.");
      state.changeRequest=note;
      logAccounts("Changes requested","Client",note);
      newRequest("Changes to annual accounts · Version "+state.accountsVersion,note);
      commit("Change request sent","Annual accounts · Version "+state.accountsVersion);
    });
  },
  "new-version"(){
    if (!staff || !state.changeRequest) return;
    state.accountsVersion++;
    state.changeRequest="";
    logAccounts("Draft issued","Shiel");
    commit("Version "+state.accountsVersion+" issued","Annual accounts · Sent to client for approval");
  },
  invoice(){
    const summary='<p>Example Studio Ltd · Invoice DEMO-001</p><div class="card"><h3>€79.00</h3><p>Pre-trade accounting · Monthly fee</p></div>';
    if (state.paid) {
      dialog("Paid invoice",summary+'<p>Demo payment recorded'+(state.paidAt?' on '+formatDate(new Date(state.paidAt),{dateStyle:"medium"}):'')+'.</p>');
      return;
    }
    dialog("Monthly accounting invoice",summary+'<p>This demo records a simulated payment. No payment details are collected.</p>',"Simulate payment",()=>{
      state.paid=true;
      state.paidAt=new Date().toISOString();
      commit("Demo invoice paid","DEMO-001 · €79.00");
    });
  },
  request(){
    dialog("Message Victoria",'<label>Topic<select name="category"><option>General question</option><option>VAT registration</option><option>Bookkeeping help</option><option>Payroll support</option><option>Other service</option></select></label><label>Your message<textarea name="message" maxlength="1600" required placeholder="What can we help with?"></textarea></label><p>Victoria usually replies within 1 working day.</p>',"Send message",
      data=>{const message=data.get("message").trim();if(!message)return fail("Write a message before sending.");newRequest(data.get("category"),message);commit("Message sent",data.get("category"));});
  },
  review(id){
    if (!staff) return;
    const record = state.documents.find(item=>item.id===id);
    if (!record) return;
    if (record.reviewed) {dialog("Reviewed submission","<p>"+escapeText(record.name)+" · "+escapeText(record.purpose)+"</p>");return;}
    dialog("Review submission","<p>"+escapeText(record.name)+" · "+escapeText(record.purpose)+"</p><p>Sample file contents are unavailable in this demo.</p>","Mark as reviewed",()=>{record.reviewed=true;commit("Submission reviewed",record.name);});
  },
  staffquote(id){
    if (!staff) return;
    const request = state.requests.find(item=>item.id===id);
    if (!request || request.quote) return;
    dialog("Create a quote",'<p>'+escapeText(request.category)+'</p><label>Scope<textarea name="scope" required maxlength="1600"></textarea></label><label>Fee in euro<input type="number" name="fee" min="0" max="100000" step="0.01" required></label>',"Share demo quote",data=>{
      const scope=data.get("scope").trim();
      if (!scope) return fail("Enter a scope for this quote.");
      request.quote={scope,cents:Math.round(Number(data.get("fee"))*100)};
      request.status="Quoted";
      request.unread=true;
      commit("Quote shared",request.category+" · "+currency(request.quote.cents));
    });
  },
  // Conversation view for both sides; named "quote" because older saved links and rows use that action.
  quote(id){
    const request=state.requests.find(item=>item.id===id);
    if (!request) return;
    if (!staff && request.unread) {request.unread=false;save();render();}
    const who=from=>from==="client"?"Example Studio Ltd":"Victoria Shiel · Shiel";
    const thread='<div class="thread">'+request.thread.map(m=>'<div class="msg '+(m.from==="client"?"client":"shiel")+'"><small>'+who(m.from)+' · '+ago(m.at)+'</small><p>'+escapeText(m.text)+'</p></div>').join("")+'</div>';
    const quote=request.quote?'<div class="card quote"><h3>Quote · '+currency(request.quote.cents)+'</h3><p>'+escapeText(request.quote.scope)+'</p><small>'+(request.status==="Accepted"?"Accepted":"One-off demo fee")+'</small></div>':"";
    const extra=staff&&!request.quote?button("Create a quote","staffquote:"+id):!staff&&request.status==="Quoted"?button("Accept quote","accept-quote:"+id,true):"";
    dialog(escapeText(request.category),thread+quote+(extra?'<div class="milestone-actions">'+extra+'</div>':'')
      +'<label>'+(staff?"Reply to client":"Reply")+'<textarea name="reply" maxlength="1600" required></textarea></label>',"Send reply",data=>{
      const text=data.get("reply").trim();
      if (!text) return fail("Write a reply before sending.");
      request.thread.push({from:staff?"shiel":"client",text,at:now()});
      if (staff) request.unread=true;
      commit(staff?"Reply sent to client":"Reply sent",request.category);
    });
  },
  more(){
    dialog("More",'<nav class="more-list" aria-label="More pages">'+Object.keys(links).filter(name=>!mobilePrimary.includes(name))
      .map(name=>'<a class="row tap-row" href="#'+name+'">'+tile(name)+'<span class="row-body"><strong>'+links[name]+'</strong></span><span class="row-chevron" aria-hidden="true">›</span></a>').join("")+'</nav>');
  },
  setup(step){
    const o=state.onboarding;
    const done=onboardingSteps().find(s=>s.key===step);
    if (!done) return;
    if (staff) {
      dialog(done.title,'<p>'+(done.done?"The client has completed this step. "+done.detail+".":"The client hasn’t done this yet. It shows as a to-do on their home screen.")+'</p>');
      return;
    }
    const finish=(title,detail)=>{
      const next=onboardingSteps().find(s=>!s.done);
      commit(title,detail);
      if (next) notify(title+". Next: "+next.title.toLowerCase()+".");
    };
    if (step==="letter") {
      if (o.letter) {dialog("Engagement letter",'<p>Signed by <strong>'+escapeText(o.letter.name)+'</strong> on '+formatDate(new Date(o.letter.at),{dateStyle:"long"})+'.</p>');return;}
      dialog("Your engagement letter",'<p>This sets out what Shiel does for Example Studio Ltd and what it costs. Sample wording for the demo.</p>'
        +'<div class="card"><h3>We will</h3><ul class="plain"><li>Prepare your annual accounts</li><li>File your CRO annual return</li><li>Prepare and file your Corporation Tax return</li><li>Review your bookkeeping and answer questions</li></ul>'
        +'<h3>Fee</h3><p>€79.00 a month. Extra work is quoted before we start.</p><h3>Ending the agreement</h3><p>Either side can end it with 30 days’ notice.</p></div>'
        +'<label>Type your full name to sign<input name="signer" autocomplete="name" maxlength="80" required></label>'
        +'<label class="check"><input name="confirm" type="checkbox" required> I agree to these terms on behalf of Example Studio Ltd.</label>',"Sign engagement letter",data=>{
        const name=data.get("signer").trim();
        if (name.length<3) return fail("Type your full name to sign.");
        o.letter={name,at:now()};
        finish("Engagement letter signed","Signed by "+name);
      });
      return;
    }
    if (step==="identity") {
      if (o.identity) {dialog("Identity check",'<p>Your identity has been verified. You won’t need to do this again unless your details change.</p>');return;}
      dialog("Verify your identity",'<p>Irish law requires accountants to check who they work for before starting. In the live workspace you’ll take a photo of your passport or driving licence and a short selfie video, through a regulated verification provider.</p>'
        +'<p><strong>Demo:</strong> nothing is collected here. Don’t upload a real ID.</p>',"Simulate a verified check",()=>{o.identity=true;finish("Identity verified","Demo check");});
      return;
    }
    if (step==="agent") {
      if (o.agent) {dialog("Revenue link",'<p>Shiel is linked to your Revenue account as your tax agent.</p>');return;}
      dialog("Link Shiel to your Revenue account",'<p>To file returns for you, Shiel needs to be your tax agent with Revenue.</p><ol class="plain numbered"><li>Shiel sends a link request from our ROS account.</li><li>You sign in to your own ROS account and approve it.</li><li>We confirm it here once it’s through.</li></ol>'
        +'<label class="check"><input name="confirm" type="checkbox" required> I’ve approved Shiel’s request in ROS (demo).</label>',"Confirm",()=>{o.agent=true;finish("Revenue link confirmed","Shiel is your tax agent");});
      return;
    }
    const c=o.company||{};
    dialog("Company details",'<label>CRO number<input name="cro" inputmode="numeric" maxlength="7" required value="'+escapeText(c.cro??"")+'" placeholder="Demo: 654321"></label>'
      +'<label>Tax reference<input name="tax" maxlength="9" required value="'+escapeText(c.tax??"")+'" placeholder="Demo: 1234567FA"></label>'
      +'<label>Financial year end<input value="31 December" disabled></label>'
      +'<label>Registered office address<textarea name="address" maxlength="300" required>'+escapeText(c.address??"")+'</textarea></label>',o.company?"Save details":"Confirm details",data=>{
      const cro=data.get("cro").trim(), tax=data.get("tax").trim().toUpperCase().replace(/\s/g,""), address=data.get("address").trim();
      if (!/^\d{4,7}$/.test(cro)) return fail("A CRO number is 4 to 7 digits.");
      if (!/^\d{7}[A-Z]{1,2}$/.test(tax)) return fail("A tax reference is 7 digits followed by 1 or 2 letters, like 1234567FA.");
      if (!address) return fail("Enter the registered office address.");
      const first=!o.company;
      o.company={cro,tax,address};
      finish(first?"Company details confirmed":"Company details updated","CRO "+cro);
    });
  },
  docreq(id){
    const r=state.docRequests.find(item=>item.id===id);
    if (!r) return;
    const info='<p>'+escapeText(r.detail)+'</p><p><strong>'+(r.status==="open"?"Due "+formatDate(fromIso(r.due),{dateStyle:"full"}):r.status==="sent"?"Sent "+formatDate(new Date(r.sentAt),{dateStyle:"medium",timeStyle:"short"}):"Received by Shiel")+'</strong></p>'
      +(r.files.length?'<ul class="plain">'+r.files.map(name=>'<li>'+escapeText(name)+'</li>').join("")+'</ul>':"")+(r.note?'<p>“'+escapeText(r.note)+'”</p>':"");
    if (staff) {
      if (r.status==="sent") dialog(escapeText(r.title),info,"Mark as received",()=>{r.status="accepted";commit("Document received",r.title);});
      else dialog(escapeText(r.title),info);
      return;
    }
    if (r.status!=="open") {dialog(escapeText(r.title),info);return;}
    dialog(escapeText(r.title),info+'<p>Use sample files only. This demo stores file names on this device.</p><label>Choose files<input type="file" name="files" multiple></label><label>Note for Shiel (optional)<textarea name="note" maxlength="600" placeholder="For example: this was a one-off software purchase"></textarea></label>',"Send to Shiel",data=>{
      const files=data.getAll("files").filter(file=>file.name), note=data.get("note").trim();
      if (!files.length && !note) return fail("Choose a file, or add a note explaining why you can’t send one.");
      state.documents.unshift(...files.map(file=>({id:crypto.randomUUID(),name:file.name,purpose:"Requested by Shiel",submittedAt:now(),reviewed:false})));
      Object.assign(r,{status:"sent",sentAt:now(),files:files.map(file=>file.name),note});
      commit("Sent to Shiel",r.title);
    });
  },
  "docreq-new"(){
    if (!staff) return;
    dialog("Ask the client for a document",'<label>What do you need?<input name="title" maxlength="90" required placeholder="For example: December bank statement"></label><label>Details for the client<textarea name="detail" maxlength="600" required></textarea></label><label>Due date<input type="date" name="due" required value="'+inDays(7)+'" min="'+today()+'"></label>',"Send request",data=>{
      const title=data.get("title").trim(), detail=data.get("detail").trim();
      if (!title||!detail) return fail("Add what you need and a short explanation.");
      state.docRequests.unshift({id:crypto.randomUUID(),title,detail,due:data.get("due"),status:"open",files:[]});
      commit("Document requested",title);
    });
  },
  "accept-quote"(id){
    const request=state.requests.find(item=>item.id===id);
    if (!request || staff || request.status!=="Quoted") return;
    request.status="Accepted";
    commit("Quote accepted",request.category+" · "+currency(request.quote.cents));
  },
  file(){
    if (!staff || !state.approvals || state.filed) return;
    dialog("Record filing confirmation",'<p>Use a fictional reference. This demo sends nothing to the CRO.</p><label>Filing reference<input name="reference" maxlength="60" required></label>',"Record demo filing",data=>{
      const reference=data.get("reference").trim();
      if (!reference) return fail("Enter a filing reference.");
      state.filed=true;
      state.filingReference=reference;
      commit("Filing confirmation recorded","CRO annual return · "+reference);
    });
  }
};
document.addEventListener("click",event=>{
  const trigger=event.target.closest("[data-action]");
  if (!trigger) return;
  const [name,id]=trigger.dataset.action.split(":");
  if (!Object.hasOwn(actions,name)) return;
  // Downloading the example CSV should not close the import dialog the person is filling in.
  if (modal.open && modal.contains(trigger) && name!=="book-template") {modal.onleave?.();modal.close();}
  actions[name](id);
});
document.querySelector("#switch").onclick=()=>{
  staff=!staff;
  if (location.hash!=="#home") location.hash="home";
  render();
};
window.addEventListener("hashchange",()=>{if(modal.open)modal.close();render();window.scrollTo(0,0);main.focus({preventScroll:true});});
render();
