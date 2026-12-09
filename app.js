// app.js — واجهة نظام الحضور والانصراف (نسخة تجريبية، كل البيانات في المتصفح)
import { SEED } from './demo.js';
import * as L from './logic.js';

const KEY = 'hr-demo-v1';
const $ = (s, r = document) => r.querySelector(s);

let state = load();
let timer = null;

/* ---------------- الحالة ---------------- */

function fresh() {
  return {
    v: 1,
    view: 'login',
    empId: null,
    tab: 'today',
    employees: JSON.parse(JSON.stringify(SEED.employees)),
    records: JSON.parse(JSON.stringify(SEED.records)),
    requests: JSON.parse(JSON.stringify(SEED.requests)),
    swaps: JSON.parse(JSON.stringify(SEED.swaps || [])),
    seq: 100,
  };
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.v === 1 && Array.isArray(s.employees)) return s;
    }
  } catch (e) {}
  return fresh();
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {}
}

function reset() {
  state = fresh();
  save();
  render();
  toast('رجّعت البيانات التجريبية');
}

/* ---------------- أدوات عرض ---------------- */

const AR = (n) => String(n);

const ICON = {
  home: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.6 12 3.2l9 7.4"/><path d="M5.2 9.6V21h13.6V9.6"/></svg>',
  list: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.8" cy="6" r="1.1"/><circle cx="3.8" cy="12" r="1.1"/><circle cx="3.8" cy="18" r="1.1"/></svg>',
  cal: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.2" y="5" width="17.6" height="15.8" rx="2.4"/><path d="M8 3v4M16 3v4M3.2 11h17.6"/></svg>',
  sun: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.2 5.2l1.6 1.6M17.2 17.2l1.6 1.6M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6"/></svg>',
  moon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 14.2A8.6 8.6 0 0 1 9.8 3.5a8.8 8.8 0 1 0 10.7 10.7Z"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg>',
  back: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
  clock: '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.4V12l3.2 2"/></svg>',
  user: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M4.5 20.5c1.4-3.6 4.2-5.4 7.5-5.4s6.1 1.8 7.5 5.4"/></svg>',
};

function arDate(key, withYear) {
  const d = L.fromKey(key);
  const s = `${L.WEEKDAYS[d.getDay()]} ${d.getDate()} ${L.MONTHS[d.getMonth()]}`;
  return withYear ? `${s} ${d.getFullYear()}` : s;
}

function nowHM(d) {
  d = d || new Date();
  return L.fmtHM(d.getHours() * 60 + d.getMinutes());
}

function initials(name) {
  return name.trim().split(/\s+/).slice(0, 1).map((w) => w[0]).join('');
}

function toast(msg) {
  const old = document.querySelector('.toast');
  if (old) old.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function emp(id) {
  return state.employees.find((e) => e.id === id);
}

function recs(id) {
  return state.records[id] || (state.records[id] = {});
}

function empById() {
  const m = {};
  for (const e of state.employees) m[e.id] = e;
  return m;
}

function swapNote(sch) {
  return sch.swappedWith ? ` · مبدّل مع ${sch.swappedWith}` : '';
}

/* ---------------- تسجيل الدخول ---------------- */

function renderLogin() {
  const rows = state.employees
    .map(
      (e) => `
      <button class="emp-row" data-act="login" data-id="${e.id}">
        <div class="avatar" style="background:${e.color}">${initials(e.name)}</div>
        <div class="who">
          <div class="nm">${e.name}</div>
          <div class="rl">${e.role} · ${e.dept}</div>
          <div class="sched">شيفت ${e.schedule.start} – ${e.schedule.end}</div>
        </div>
        <div class="chev">‹</div>
      </button>`
    )
    .join('');

  return `
  <div class="login-hero">
    <div class="logo">${ICON.clock}</div>
    <h2>حضور وانصراف</h2>
    <p>${SEED.org} · نظام الموظفين والإجازات</p>
  </div>
  <div class="login-body">
    <div class="section-title">ادخل كموظف</div>
    ${rows}
    <button class="admin-row" data-act="admin">
      <div class="avatar" style="background:rgba(255,255,255,.16)">${ICON.user}</div>
      <div class="who">
        <div class="nm">دخول الأدمن</div>
        <div class="rl">كل الموظفين · حضور النهاردة · إجمالي الشهر</div>
      </div>
      <div class="chev" style="color:#9fc4bd">‹</div>
    </button>
    <div class="note">
      نسخة تجريبية · البيانات وهمية ومحفوظة على جهازك بس، مفيش سيرفر ولا تسجيل حقيقي.<br>
      <button class="btn ghost small" style="margin-top:10px" data-act="reset">رجّع البيانات التجريبية</button>
    </div>
  </div>`;
}

/* ---------------- شاشة الموظف ---------------- */

function renderEmployee() {
  const e = emp(state.empId);
  if (!e) return renderLogin();
  const now = new Date();
  const today = L.todayKey(now);
  const leaves = L.leaveMap(state);
  const sch = L.scheduleFor(e, today, state.swaps, empById());
  const day = L.computeDay(e, today, recs(e.id)[today], today, leaves[e.id], sch);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const body =
    state.tab === 'today' ? tabToday(e, day, today, now, nowMin) : state.tab === 'log' ? tabLog(e, today, leaves) : tabLeave(e, today);

  return `
  <div class="hero">
    <div class="hero-top">
      <button class="iconbtn" data-act="logout" title="خروج">${ICON.back}</button>
      <div class="avatar" style="background:rgba(255,255,255,.18)">${initials(e.name)}</div>
      <div style="flex:1">
        <div class="nm">${e.name}</div>
        <div class="rl">${e.role} · شيفت ${sch.start} – ${sch.end}${swapNote(sch)}</div>
      </div>
    </div>
    <div class="date">${arDate(today, true)} · <span data-clock>${nowHM(now)}</span></div>
    ${punchBlock(e, day, today, now, nowMin)}
  </div>
  <div class="wrap">
    ${body}
  </div>
  ${tabbar()}`;
}

function punchBlock(e, day, today, now, nowMin) {
  const r = recs(e.id)[today] || {};
  if (day.status === 'leave') {
    return `<div class="punch done">في إجازة ${L.LEAVE_LABEL[day.leaveType]} النهاردة</div>`;
  }
  let btn;
  if (!r.in) {
    btn = `<button class="punch" data-act="punch"><span class="ico">${ICON.sun}</span> سجّل حضور</button>`;
  } else if (!r.out) {
    btn = `<button class="punch out" data-act="punch"><span class="ico">${ICON.moon}</span> سجّل انصراف</button>`;
  } else {
    btn = `<div class="punch done"><span class="ico">${ICON.check}</span> اليوم متسجل · ${r.in} – ${r.out}</div>`;
  }

  let line = '';
  if (day.status === 'open') {
    const elapsed = nowMin - day.inMin;
    line = `<div class="statusline">
      حاضر من <b>${r.in}</b> · شغال دلوقتي <b data-elapsed data-in="${day.inMin}">${L.fmtDur(elapsed)}</b>
      ${day.lateMin > 0 ? `<span class="chip chip-warn">متأخر ${L.fmtMinutes(day.lateMin)}</span>` : `<span class="chip chip-ok">في الميعاد</span>`}
    </div>`;
  } else if (day.status === 'done') {
    line = `<div class="statusline">
      حاضر <b>${r.in}</b> · انصراف <b>${r.out}</b> · إجمالي <b>${L.fmtDur(day.workedMin)}</b>
      ${day.lateMin > 0 ? `<span class="chip chip-warn">متأخر ${L.fmtMinutes(day.lateMin)}</span>` : ''}
      ${day.otMin > 0 ? `<span class="chip chip-info">إضافي ${L.fmtMinutes(day.otMin)}</span>` : ''}
      ${day.earlyMin > 0 ? `<span class="chip chip-bad">انصراف بدري ${L.fmtMinutes(day.earlyMin)}</span>` : ''}
    </div>`;
  } else if (day.status === 'weekend') {
    line = `<div class="statusline">النهاردة ${L.WEEKDAYS[L.fromKey(today).getDay()]} · أجازة أسبوعية</div>`;
  } else if (day.status === 'absent' || day.status === 'upcoming') {
    line = `<div class="statusline">لسه مسجلتش حضور النهاردة · شيفتك بتبدأ ${day.schedStart}</div>`;
  }
  return btn + line;
}

function tabToday(e, day, today, now, nowMin) {
  const t = L.monthTotals(e, recs(e.id), today, L.leaveMap(state)[e.id], SEED.year, SEED.month, state.swaps, empById());
  const annual = L.leaveBalance(e, state.requests, 'annual');
  const r = recs(e.id)[today] || {};
  const liveWorked = day.status === 'open' ? nowMin - day.inMin : day.workedMin;

  return `
  <div class="card">
    <div class="card-head">
      <div class="card-title">يومك</div>
      <div class="card-sub">${L.WEEKDAYS[L.fromKey(today).getDay()]}</div>
    </div>
    <div class="grid2">
      <div class="metric"><div class="k">الحضور</div><div class="v">${r.in || '—'}</div></div>
      <div class="metric"><div class="k">الانصراف</div><div class="v">${r.out || '—'}</div></div>
      <div class="metric"><div class="k">ساعات العمل</div><div class="v ${liveWorked ? '' : ''}">${liveWorked != null ? L.fmtDur(liveWorked) : '—'}</div></div>
      <div class="metric"><div class="k">التأخير</div><div class="v ${day.lateMin > 0 ? 'warn' : day.inMin != null ? 'ok' : ''}">${day.inMin == null ? '—' : day.lateMin > 0 ? L.fmtMinutes(day.lateMin) : 'مفيش'}</div></div>
      <div class="metric"><div class="k">الإضافي</div><div class="v ${day.otMin > 0 ? 'info' : ''}">${day.otMin > 0 ? L.fmtMinutes(day.otMin) : '—'}</div></div>
      <div class="metric"><div class="k">انصراف بدري</div><div class="v ${day.earlyMin > 0 ? 'warn' : ''}">${day.earlyMin > 0 ? L.fmtMinutes(day.earlyMin) : '—'}</div></div>
    </div>
    <div class="card-sub" style="margin-top:10px">المطلوب النهاردة ${L.fmtDur(L.parseHM(day.schedEnd) - L.parseHM(day.schedStart))}${day.swappedWith ? ` · شيفت مبدّل مع ${day.swappedWith}` : ''}</div>
  </div>

  <details class="calc">
    <summary>طريقة الحساب</summary>
    <ul>
      <li>شيفتك النهاردة من <code>${day.schedStart}</code> لـ <code>${day.schedEnd}</code> = ${L.fmtDur(L.parseHM(day.schedEnd) - L.parseHM(day.schedStart))}${day.swappedWith ? ` (مبدّل مع ${day.swappedWith})` : ''}.</li>
      <li>الحضور بعد <code>${day.schedStart}</code> بيتحسب تأخير بالدقايق.</li>
      <li>الانصراف بعد <code>${day.schedEnd}</code> بيتحسب إضافي، وقبله بيتحسب انصراف بدري.</li>
      <li>ساعات العمل = الانصراف ناقص الحضور.</li>
      <li>أيام الشغل من الأحد للخميس. الجمعة والسبت أجازة.</li>
    </ul>
  </details>

  <div class="card">
    <div class="card-head">
      <div class="card-title">إجمالي ${L.MONTHS[SEED.month - 1]}</div>
      <div class="card-sub">لحد النهاردة</div>
    </div>
    <div class="grid3">
      <div class="metric"><div class="k">حضور</div><div class="v">${t.present} يوم</div></div>
      <div class="metric"><div class="k">ساعات</div><div class="v">${L.fmtDur(t.worked)}</div></div>
      <div class="metric"><div class="k">تأخير</div><div class="v ${t.late > 0 ? 'warn' : 'ok'}">${t.late > 0 ? L.fmtMinutes(t.late) : 'مفيش'}</div></div>
      <div class="metric"><div class="k">إضافي</div><div class="v ${t.ot > 0 ? 'info' : ''}">${t.ot > 0 ? L.fmtMinutes(t.ot) : '—'}</div></div>
      <div class="metric"><div class="k">إجازات</div><div class="v">${t.leaveDays} يوم</div></div>
      <div class="metric"><div class="k">غياب</div><div class="v ${t.absent > 0 ? 'warn' : 'ok'}">${t.absent}</div></div>
    </div>
    <div class="card-sub" style="margin-top:10px">رصيد الإجازة السنوية: <b>${annual.remaining}</b> من ${annual.total} يوم</div>
    <div class="bar"><i style="width:${annual.total ? Math.round((annual.remaining / annual.total) * 100) : 0}%"></i></div>
  </div>

  <div class="banner">دي نسخة تجريبية بأسماء وبيانات وهمية. سجّل حضور وانصراف وشوف الأرقام بتتحسب إزاي.</div>
  `;
}

function tabLog(e, today, leaves) {
  const byId = empById();
  const keys = L.monthKeys(SEED.year, SEED.month).filter((k) => k <= today).reverse();
  const rows = keys
    .map((k) => {
      const d = L.computeDay(e, k, recs(e.id)[k], today, leaves[e.id], L.scheduleFor(e, k, state.swaps, byId));
      if (d.status === 'weekend') return '';
      const chip =
        d.status === 'leave'
          ? `<span class="chip chip-muted">إجازة ${L.LEAVE_LABEL[d.leaveType]}</span>`
          : d.status === 'absent'
          ? `<span class="chip chip-bad">غياب</span>`
          : d.status === 'open'
          ? `<span class="chip chip-info">شغال</span>`
          : d.lateMin > 0
          ? `<span class="chip chip-warn">متأخر ${L.fmtMinutes(d.lateMin)}</span>`
          : `<span class="chip chip-ok">تمام</span>`;
      const times = d.inMin != null ? `${L.fmtHM(d.inMin)} – ${d.outMin != null ? L.fmtHM(d.outMin) : '…'}` : '—';
      const dur = d.workedMin != null ? L.fmtDur(d.workedMin) : '—';
      return `<div class="row">
        <div class="grow">
          <div class="t1">${arDate(k)}</div>
          <div class="t2">${times}</div>
        </div>
        <div class="t3">${dur}</div>
        ${chip}
      </div>`;
    })
    .join('');

  return `<div class="card">
    <div class="card-head">
      <div class="card-title">سجلي في ${L.MONTHS[SEED.month - 1]}</div>
      <div class="card-sub">${keys.length} يوم</div>
    </div>
    <div class="rows">${rows || '<div class="empty">مفيش أيام لسه</div>'}</div>
  </div>`;
}

function tabLeave(e, today) {
  const annual = L.leaveBalance(e, state.requests, 'annual');
  const sick = L.leaveBalance(e, state.requests, 'sick');
  const mine = state.requests.filter((r) => r.empId === e.id).sort((a, b) => (a.from < b.from ? 1 : -1));
  const byId = empById();
  const colleagues = state.employees.filter((x) => x.id !== e.id);
  const mySwaps = (state.swaps || [])
    .filter((s) => s.empId === e.id || s.withId === e.id)
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const rows = mine
    .map((r) => {
      const chip =
        r.status === 'approved'
          ? `<span class="chip chip-ok">معتمدة</span>`
          : r.status === 'rejected'
          ? `<span class="chip chip-bad">مرفوضة</span>`
          : `<span class="chip chip-warn">تحت المراجعة</span>`;
      const cancel =
        r.status === 'pending'
          ? `<button class="btn ghost small" data-act="cancel" data-id="${r.id}">إلغاء</button>`
          : '';
      return `<div class="row">
        <div class="grow">
          <div class="t1">${L.LEAVE_LABEL[r.type]} · ${r.days} يوم</div>
          <div class="t2">${arDate(r.from)}${r.to !== r.from ? ' → ' + arDate(r.to) : ''}${r.reason ? ' · ' + r.reason : ''}</div>
        </div>
        ${cancel}
        ${chip}
      </div>`;
    })
    .join('');

  const swapRows = mySwaps
    .map((sw) => {
      const a = byId[sw.empId];
      const b = byId[sw.withId];
      const other = sw.empId === e.id ? b : a;
      const title = sw.empId === e.id ? `تبديل مع ${other.name}` : `طلب من ${a.name}`;
      const chip =
        sw.status === 'approved'
          ? `<span class="chip chip-ok">معتمد</span>`
          : sw.status === 'rejected'
          ? `<span class="chip chip-bad">مرفوض</span>`
          : `<span class="chip chip-warn">تحت المراجعة</span>`;
      const cancel =
        sw.status === 'pending' && sw.empId === e.id
          ? `<button class="btn ghost small" data-act="cancel" data-id="${sw.id}">إلغاء</button>`
          : '';
      return `<div class="row">
        <div class="grow">
          <div class="t1">${title}</div>
          <div class="t2">${arDate(sw.date)} · شيفتك ${a.schedule.start}–${a.schedule.end} وبتاعه ${b.schedule.start}–${b.schedule.end}${sw.reason ? ' · ' + sw.reason : ''}</div>
        </div>
        ${cancel}
        ${chip}
      </div>`;
    })
    .join('');

  return `
  <div class="card">
    <div class="card-head"><div class="card-title">رصيد إجازاتي</div></div>
    <div class="grid2">
      <div class="metric">
        <div class="k">سنوية · متبقي</div>
        <div class="v ok">${annual.remaining} يوم</div>
        <div class="k" style="margin-top:4px">من ${annual.total} · استخدمت ${annual.used}${annual.pending ? ` · معلّق ${annual.pending}` : ''}</div>
      </div>
      <div class="metric">
        <div class="k">مرضية · متبقي</div>
        <div class="v ok">${sick.remaining} يوم</div>
        <div class="k" style="margin-top:4px">من ${sick.total} · استخدمت ${sick.used}${sick.pending ? ` · معلّق ${sick.pending}` : ''}</div>
      </div>
    </div>
  </div>

  <div class="card">
    <div class="card-head"><div class="card-title">طلب إجازة جديد</div></div>
    <form data-form="leave">
      <div class="field">
        <label>نوع الإجازة</label>
        <select name="type">
          <option value="annual">سنوية</option>
          <option value="sick">مرضية</option>
          <option value="unpaid">بدون راتب</option>
        </select>
      </div>
      <div class="split">
        <div class="field"><label>من</label><input type="date" name="from" required></div>
        <div class="field"><label>لـ</label><input type="date" name="to" required></div>
      </div>
      <div class="field"><label>السبب (اختياري)</label><textarea name="reason" placeholder="مثلاً: ظروف عائلية"></textarea></div>
      <button class="btn" type="submit">ابعت الطلب</button>
    </form>
  </div>

  <div class="card">
    <div class="card-head"><div class="card-title">طلباتي</div></div>
    <div class="rows">${rows || '<div class="empty">مفيش طلبات لسه</div>'}</div>
  </div>

  <div class="card">
    <div class="card-head">
      <div class="card-title">تبديل شيفت</div>
      <div class="card-sub">بيحتاج موافقة الأدمن</div>
    </div>
    <form data-form="swap">
      <div class="field">
        <label>أبدّل مع مين</label>
        <select name="withId">
          ${colleagues.map((c) => `<option value="${c.id}">${c.name} · ${c.schedule.start}–${c.schedule.end}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>يوم التبديل</label><input type="date" name="date" required></div>
      <div class="field"><label>السبب (اختياري)</label><textarea name="reason" placeholder="مثلاً: ظرف عائلي"></textarea></div>
      <button class="btn" type="submit">ابعت طلب التبديل</button>
    </form>
    <div class="rows" style="margin-top:12px">${swapRows || '<div class="empty">مفيش طلبات تبديل</div>'}</div>
  </div>`;
}

function tabbar() {
  const t = state.tab;
  const item = (id, ico, label) =>
    `<button class="tab ${t === id ? 'on' : ''}" data-act="tab" data-tab="${id}"><span class="ico">${ico}</span>${label}</button>`;
  return `<div class="tabs"><div class="tabs-inner">
    ${item('today', ICON.home, 'النهاردة')}
    ${item('log', ICON.list, 'سجلي')}
    ${item('leave', ICON.cal, 'إجازاتي')}
  </div></div>`;
}

/* ---------------- شاشة الأدمن ---------------- */

function renderAdmin() {
  const now = new Date();
  const today = L.todayKey(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const leaves = L.leaveMap(state);
  const byId = empById();

  let present = 0,
    lateNow = 0,
    onLeave = 0,
    notIn = 0;

  const todayRows = state.employees
    .map((e) => {
      const d = L.computeDay(e, today, recs(e.id)[today], today, leaves[e.id], L.scheduleFor(e, today, state.swaps, byId));
      let chip;
      if (d.status === 'leave') {
        chip = `<span class="chip chip-muted">في إجازة ${L.LEAVE_LABEL[d.leaveType]}</span>`;
        onLeave++;
      } else if (d.status === 'open') {
        present++;
        if (d.lateMin > 0) lateNow++;
        chip = d.lateMin > 0 ? `<span class="chip chip-warn">متأخر ${L.fmtMinutes(d.lateMin)}</span>` : `<span class="chip chip-ok">حاضر</span>`;
      } else if (d.status === 'done') {
        present++;
        if (d.lateMin > 0) lateNow++;
        chip = `<span class="chip chip-ok">انصرف</span>`;
      } else if (d.status === 'weekend') {
        chip = `<span class="chip chip-muted">أجازة أسبوعية</span>`;
      } else {
        const start = L.parseHM(e.schedule.start);
        notIn++;
        chip = nowMin >= start ? `<span class="chip chip-bad">لسه مجاش</span>` : `<span class="chip chip-muted">لسه مجاش</span>`;
      }
      const r = recs(e.id)[today] || {};
      const lateTxt = d.lateMin > 0 ? ` · متأخر ${L.fmtMinutes(d.lateMin)}` : '';
      return `<div class="row">
        <div class="avatar" style="background:${e.color};width:38px;height:38px;border-radius:11px;font-size:15px">${initials(e.name)}</div>
        <div class="grow">
          <div class="t1">${e.name}</div>
          <div class="t2">${r.in ? `${r.in} – ${r.out || '…'}${lateTxt}` : 'مفيش تسجيل'} · شيفت ${d.schedStart}–${d.schedEnd}${d.swappedWith ? ` (مبدّل مع ${d.swappedWith})` : ''}</div>
        </div>
        ${chip}
      </div>`;
    })
    .join('');

  const totals = state.employees.map((e) => {
    const t = L.monthTotals(e, recs(e.id), today, leaves[e.id], SEED.year, SEED.month, state.swaps, byId);
    const bal = L.leaveBalance(e, state.requests, 'annual');
    return { e, t, bal };
  });

  const sum = totals.reduce(
    (a, x) => {
      a.worked += x.t.worked;
      a.late += x.t.late;
      a.ot += x.t.ot;
      a.present += x.t.present;
      a.leave += x.t.leaveDays;
      return a;
    },
    { worked: 0, late: 0, ot: 0, present: 0, leave: 0 }
  );

  const tableRows = totals
    .map(
      ({ e, t, bal }) => `<tr>
      <td><b>${e.name}</b><div class="card-sub">${e.role}</div><div class="card-sub">إجازات ${t.leaveDays} · غياب ${t.absent}</div></td>
      <td class="num">${t.present}</td>
      <td class="num">${L.fmtDur(t.worked)}</td>
      <td class="num" style="color:${t.late ? '#b45309' : '#15803d'}">${t.late ? L.fmtMinutes(t.late) : '—'}</td>
      <td class="num" style="color:${t.ot ? '#1d4ed8' : '#6b7c78'}">${t.ot ? L.fmtMinutes(t.ot) : '—'}</td>
      <td class="num">${bal.remaining} / ${bal.total}</td>
    </tr>`
    )
    .join('');

  const pendingLeaves = state.requests.filter((r) => r.status === 'pending');
  const pendingSwaps = (state.swaps || []).filter((s) => s.status === 'pending');
  const pendingRows = [
    ...pendingLeaves.map((r) => {
      const e = emp(r.empId);
      const bal = L.leaveBalance(e, state.requests, r.type);
      return `<div class="row" style="align-items:flex-start;flex-wrap:wrap;gap:8px">
        <div class="grow" style="flex:1 1 100%">
          <div class="t1">${e.name} · ${L.LEAVE_LABEL[r.type]} ${r.days} يوم</div>
          <div class="t2">${arDate(r.from)}${r.to !== r.from ? ' → ' + arDate(r.to) : ''}${r.reason ? ' · ' + r.reason : ''} · متبقي ${bal.remaining} يوم</div>
        </div>
        <button class="btn ok small" data-act="approve" data-id="${r.id}">موافقة</button>
        <button class="btn bad small" data-act="reject" data-id="${r.id}">رفض</button>
      </div>`;
    }),
    ...pendingSwaps.map((sw) => {
      const a = emp(sw.empId);
      const b = emp(sw.withId);
      return `<div class="row" style="align-items:flex-start;flex-wrap:wrap;gap:8px">
        <div class="grow" style="flex:1 1 100%">
          <div class="t1">${a.name} ⇄ ${b.name} · تبديل شيفت</div>
          <div class="t2">${arDate(sw.date)} · ${a.schedule.start}–${a.schedule.end} ⇄ ${b.schedule.start}–${b.schedule.end}${sw.reason ? ' · ' + sw.reason : ''}</div>
        </div>
        <button class="btn ok small" data-act="approve" data-id="${sw.id}">موافقة</button>
        <button class="btn bad small" data-act="reject" data-id="${sw.id}">رفض</button>
      </div>`;
    }),
  ].join('');

  return `
  <div class="topbar">
    <div class="topbar-inner">
      <button class="iconbtn" data-act="logout">${ICON.back}</button>
      <div>
        <h1>لوحة الأدمن</h1>
        <p>${SEED.org} · ${arDate(today, true)}</p>
      </div>
      <div class="spacer"></div>
      <div class="iconbtn" style="width:auto;padding:0 10px;font-size:12px">${nowHM(now)}</div>
    </div>
  </div>
  <div class="wrap admin">
    <div class="card">
      <div class="grid2">
        <div class="metric">
          <div class="k">حاضر النهاردة</div>
          <div class="v ok">${present}</div>
          <div class="k">من أصل ${state.employees.length} موظفين</div>
        </div>
        <div class="metric">
          <div class="k">منهم متأخر</div>
          <div class="v ${lateNow ? 'warn' : ''}">${lateNow}</div>
          <div class="k">اتأخر عن شيفته</div>
        </div>
        <div class="metric">
          <div class="k">في إجازة</div>
          <div class="v">${onLeave}</div>
          <div class="k">إجازة معتمدة النهاردة</div>
        </div>
        <div class="metric">
          <div class="k">لسه مجاش</div>
          <div class="v ${notIn ? 'warn' : ''}">${notIn}</div>
          <div class="k">مفيش تسجيل لسه</div>
        </div>
      </div>
      <div class="card-sub" style="margin-top:10px">حاضر + في إجازة + لسه مجاش = ${present + onLeave + notIn} من ${state.employees.length}</div>
    </div>

    <div class="card">
      <div class="card-head">
        <div class="card-title">النهاردة</div>
        <div class="card-sub">${L.WEEKDAYS[L.fromKey(today).getDay()]}</div>
      </div>
      <div class="rows">${todayRows}</div>
    </div>

    <div class="card tight">
      <div class="card-head" style="padding:14px 14px 0;margin:0">
        <div class="card-title">إجمالي ${L.MONTHS[SEED.month - 1]} ${SEED.year}</div>
        <div class="card-sub">لحد النهاردة</div>
      </div>
      <div class="tablewrap" style="padding-top:8px">
        <table>
          <thead>
            <tr><th>الموظف</th><th>حضور</th><th>ساعات</th><th>تأخير</th><th>إضافي</th><th>رصيد</th></tr>
          </thead>
          <tbody>${tableRows}</tbody>
          <tfoot>
            <tr>
              <td>الإجمالي</td>
              <td class="num">${sum.present}</td>
              <td class="num">${L.fmtDur(sum.worked)}</td>
              <td class="num">${sum.late ? L.fmtMinutes(sum.late) : '—'}</td>
              <td class="num">${sum.ot ? L.fmtMinutes(sum.ot) : '—'}</td>
              <td class="num">—</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div class="card-title">طلبات تحتاج موافقتك</div>
        <div class="card-sub">${pendingLeaves.length + pendingSwaps.length}</div>
      </div>
      <div class="rows">${pendingRows || '<div class="empty">مفيش طلبات معلقة</div>'}</div>
    </div>

    <div class="note" style="margin-bottom:8px">
      نسخة تجريبية · البيانات وهمية ومحفوظة على المتصفح<br>
      <button class="btn ghost small" style="margin-top:10px" data-act="reset">رجّع البيانات التجريبية</button>
    </div>
  </div>`;
}

/* ---------------- أحداث ---------------- */

function punch() {
  const e = emp(state.empId);
  const k = L.todayKey();
  const r = recs(e.id)[k] || (recs(e.id)[k] = { in: null, out: null });
  const hm = nowHM();
  if (!r.in) {
    r.in = hm;
    toast('اتسجل حضورك ' + hm);
  } else if (!r.out) {
    if (hm < r.in) {
      toast('الوقت الحالي قبل وقت الحضور، مش هينفع');
      return;
    }
    r.out = hm;
    toast('اتسجل انصرافك ' + hm);
  }
  save();
  render();
}

function submitLeave(form) {
  const e = emp(state.empId);
  const type = form.type.value;
  const from = form.from.value;
  const to = form.to.value;
  if (!from || !to) return toast('اختار التاريخ');
  if (to < from) return toast('تاريخ النهاية قبل البداية');
  const days = L.workdaysBetween(e, from, to).length;
  if (!days) return toast('المدة دي مفيش فيها أيام شغل');
  const bal = L.leaveBalance(e, state.requests, type);
  if (type !== 'unpaid' && days > bal.remaining - bal.pending) {
    return toast(`رصيدك ${bal.remaining} يوم ومعلّق ${bal.pending}، الطلب ${days} يوم`);
  }
  state.requests.push({
    id: 'req-' + ++state.seq,
    empId: e.id,
    type,
    from,
    to,
    days,
    reason: (form.reason.value || '').trim(),
    status: 'pending',
    createdAt: L.todayKey(),
  });
  save();
  state.tab = 'leave';
  render();
  toast('اتبعث الطلب، مستني موافقة الأدمن');
}

function submitSwap(form) {
  const e = emp(state.empId);
  const withId = form.withId.value;
  const date = form.date.value;
  if (!withId) return toast('اختار الزميل');
  if (!date) return toast('اختار يوم التبديل');
  const other = emp(withId);
  if (!other || other.id === e.id) return toast('اختار زميل تاني');
  const clash = (state.swaps || []).find(
    (sw) => sw.status !== 'rejected' && sw.date === date && [sw.empId, sw.withId].some((id) => id === e.id || id === other.id)
  );
  if (clash) return toast('في طلب تبديل على اليوم ده بالفعل');
  state.swaps.push({
    id: 'sw-' + ++state.seq,
    empId: e.id,
    withId: other.id,
    date,
    reason: (form.reason.value || '').trim(),
    status: 'pending',
    createdAt: L.todayKey(),
  });
  save();
  state.tab = 'leave';
  render();
  toast('اتبعث طلب التبديل، مستني موافقة الأدمن');
}

function findItem(id) {
  const lr = state.requests.find((x) => x.id === id);
  if (lr) return { item: lr, kind: 'leave' };
  const sw = (state.swaps || []).find((x) => x.id === id);
  if (sw) return { item: sw, kind: 'swap' };
  return null;
}

function approve(id) {
  const found = findItem(id);
  if (!found) return;
  if (found.kind === 'swap') {
    found.item.status = 'approved';
    save();
    render();
    toast('اتعمد تبديل الشيفت');
    return;
  }
  const r = found.item;
  const e = emp(r.empId);
  const bal = L.leaveBalance(e, state.requests, r.type);
  if (r.type !== 'unpaid' && r.days > bal.remaining) {
    toast(`رصيد ${e.name} مش كفاية (متبقي ${bal.remaining} يوم)`);
    return;
  }
  r.status = 'approved';
  save();
  render();
  toast(`اتعمدت إجازة ${e.name}`);
}

function reject(id) {
  const found = findItem(id);
  if (!found) return;
  found.item.status = 'rejected';
  save();
  render();
  toast(found.kind === 'swap' ? 'اترفض تبديل الشيفت' : 'اترفض الطلب');
}

function cancel(id) {
  if (state.requests.some((x) => x.id === id)) state.requests = state.requests.filter((x) => x.id !== id);
  else state.swaps = (state.swaps || []).filter((x) => x.id !== id);
  save();
  render();
  toast('اتلغى الطلب');
}

document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  if (act === 'login') {
    state.view = 'emp';
    state.empId = el.dataset.id;
    state.tab = 'today';
    save();
    render();
  } else if (act === 'admin') {
    state.view = 'admin';
    save();
    render();
  } else if (act === 'logout') {
    state.view = 'login';
    state.empId = null;
    save();
    render();
  } else if (act === 'tab') {
    state.tab = el.dataset.tab;
    save();
    render();
  } else if (act === 'punch') {
    punch();
  } else if (act === 'approve') {
    approve(el.dataset.id);
  } else if (act === 'reject') {
    reject(el.dataset.id);
  } else if (act === 'cancel') {
    cancel(el.dataset.id);
  } else if (act === 'reset') {
    reset();
  }
});

document.addEventListener('submit', (ev) => {
  const leave = ev.target.closest('[data-form="leave"]');
  if (leave) {
    ev.preventDefault();
    submitLeave(leave);
    return;
  }
  const swap = ev.target.closest('[data-form="swap"]');
  if (swap) {
    ev.preventDefault();
    submitSwap(swap);
  }
});

/* ---------------- الرسم ---------------- */

function render() {
  const app = $('#app');
  if (state.view === 'emp') app.innerHTML = renderEmployee();
  else if (state.view === 'admin') app.innerHTML = renderAdmin();
  else app.innerHTML = renderLogin();

  if (timer) clearInterval(timer);
  timer = setInterval(tick, 1000);
  tick();
}

function tick() {
  const d = new Date();
  document.querySelectorAll('[data-clock]').forEach((el) => (el.textContent = nowHM(d)));
  const nowMin = d.getHours() * 60 + d.getMinutes();
  document.querySelectorAll('[data-elapsed]').forEach((el) => {
    const inMin = Number(el.dataset.in);
    el.textContent = L.fmtDur(nowMin - inMin);
  });
}

// روابط سريعة: ?as=admin أو ?as=ahmed
(function deepLink() {
  const p = new URLSearchParams(location.search);
  const as = p.get('as');
  if (!as) return;
  if (as === 'admin') {
    state.view = 'admin';
  } else if (state.employees.some((e) => e.id === as)) {
    state.view = 'emp';
    state.empId = as;
    const tab = p.get('tab');
    if (tab === 'log' || tab === 'leave' || tab === 'today') state.tab = tab;
  }
})();

render();
