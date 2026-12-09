// logic.js — الحسابات الأساسية (من غير أي مكتبات)

export const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

export const LEAVE_LABEL = { annual: 'سنوية', sick: 'مرضية', unpaid: 'بدون راتب' };

// "09:30" -> 570
export function parseHM(s) {
  const [h, m] = String(s).split(':').map(Number);
  return h * 60 + m;
}

// 570 -> "09:30"
export function fmtHM(mins) {
  const v = ((mins % 1440) + 1440) % 1440;
  return String(Math.floor(v / 60)).padStart(2, '0') + ':' + String(v % 60).padStart(2, '0');
}

// 495 -> "8 س 15 د"
export function fmtDur(mins) {
  if (mins == null || isNaN(mins)) return '—';
  const sign = mins < 0 ? '-' : '';
  const a = Math.abs(Math.round(mins));
  const h = Math.floor(a / 60);
  const m = a % 60;
  if (h && m) return `${sign}${h} س ${m} د`;
  if (h) return `${sign}${h} س`;
  return `${sign}${m} د`;
}

export function fmtMinutes(mins) {
  const a = Math.abs(Math.round(mins || 0));
  const h = Math.floor(a / 60);
  const m = a % 60;
  if (h && m) return `${h} س ${m} د`;
  if (h) return `${h} س`;
  return `${m} د`;
}

export function dateKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

export function fromKey(k) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayKey(now) {
  return dateKey(now || new Date());
}

export function daysInMonth(year, month /* 1-12 */) {
  return new Date(year, month, 0).getDate();
}

export function monthKeys(year, month) {
  const n = daysInMonth(year, month);
  const out = [];
  for (let d = 1; d <= n; d++) out.push(`${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  return out;
}

export function workdaysBetween(emp, fromKeyStr, toKeyStr) {
  const out = [];
  const a = fromKey(fromKeyStr);
  const b = fromKey(toKeyStr);
  for (let d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) {
    if (emp.schedule.days.includes(d.getDay())) out.push(dateKey(d));
  }
  return out;
}

// خريطة الإجازات المعتمدة: { empId: { '2026-12-06': 'annual' } }
export function leaveMap(state) {
  const map = {};
  for (const e of state.employees) map[e.id] = {};
  for (const r of state.requests) {
    if (r.status !== 'approved') continue;
    const emp = state.employees.find((x) => x.id === r.empId);
    if (!emp) continue;
    for (const k of workdaysBetween(emp, r.from, r.to)) map[r.empId][k] = r.type;
  }
  return map;
}

// جدول الموظف في يوم معين، مع مراعاة تبديل الشيفت المعتمد
export function scheduleFor(emp, key, swaps, byId) {
  const base = emp.schedule;
  if (!swaps || !swaps.length) return base;
  for (const s of swaps) {
    if (s.status !== 'approved' || s.date !== key) continue;
    let otherId = null;
    if (s.empId === emp.id) otherId = s.withId;
    else if (s.withId === emp.id) otherId = s.empId;
    if (!otherId) continue;
    const other = byId && byId[otherId];
    if (!other) continue;
    return { start: other.schedule.start, end: other.schedule.end, days: [0, 1, 2, 3, 4, 5, 6], swappedWith: other.name };
  }
  return base;
}

// حساب يوم واحد
export function computeDay(emp, key, rec, today, leaves, sched) {
  const sch = sched || emp.schedule;
  const d = fromKey(key);
  const wd = d.getDay();
  const isWork = sch.days.includes(wd);
  const startMin = parseHM(sch.start);
  const endMin = parseHM(sch.end);
  const scheduledMin = endMin - startMin;

  const out = {
    key,
    weekday: wd,
    isWorkday: isWork,
    scheduledMin: isWork ? scheduledMin : 0,
    status: '',
    inMin: null,
    outMin: null,
    workedMin: null,
    lateMin: 0,
    earlyMin: 0,
    otMin: 0,
    leaveType: null,
    open: false,
    schedStart: sch.start,
    schedEnd: sch.end,
    swappedWith: sch.swappedWith || null,
  };

  if (leaves && leaves[key]) {
    out.status = 'leave';
    out.leaveType = leaves[key];
    return out;
  }
  if (!isWork) {
    out.status = 'weekend';
    return out;
  }
  if (rec && rec.in) {
    out.inMin = parseHM(rec.in);
    out.lateMin = Math.max(0, out.inMin - startMin);
    if (rec.out) {
      out.outMin = parseHM(rec.out);
      out.workedMin = out.outMin - out.inMin;
      out.earlyMin = Math.max(0, endMin - out.outMin);
      out.otMin = Math.max(0, out.outMin - endMin);
      out.status = 'done';
    } else {
      out.status = 'open';
      out.open = true;
    }
    return out;
  }
  out.status = key < today ? 'absent' : 'upcoming';
  return out;
}

// إجمالي الشهر للموظف
export function monthTotals(emp, records, today, leaves, year, month, swaps, byId) {
  const keys = monthKeys(year, month).filter((k) => k <= today);
  const t = {
    present: 0,
    worked: 0,
    late: 0,
    ot: 0,
    early: 0,
    absent: 0,
    leaveDays: 0,
    leaveByType: {},
    days: [],
  };
  for (const k of keys) {
    const day = computeDay(emp, k, records[k], today, leaves, scheduleFor(emp, k, swaps, byId));
    t.days.push(day);
    if (day.status === 'done' || day.status === 'open') t.present++;
    if (day.workedMin) t.worked += day.workedMin;
    t.late += day.lateMin;
    t.ot += day.otMin;
    t.early += day.earlyMin;
    if (day.status === 'absent') t.absent++;
    if (day.status === 'leave') {
      t.leaveDays++;
      t.leaveByType[day.leaveType] = (t.leaveByType[day.leaveType] || 0) + 1;
    }
  }
  return t;
}

// رصيد الإجازات: الإجمالي ناقص المستخدم قبل الشهر ده وناقص المعتمد في السنة
export function leaveBalance(emp, requests, type) {
  const cfg = emp.leave[type] || { total: 0, usedBefore: 0 };
  const approved = requests.filter((r) => r.empId === emp.id && r.type === type && r.status === 'approved');
  const usedNow = approved.reduce((s, r) => s + r.days, 0);
  const pending = requests
    .filter((r) => r.empId === emp.id && r.type === type && r.status === 'pending')
    .reduce((s, r) => s + r.days, 0);
  const used = cfg.usedBefore + usedNow;
  return {
    total: cfg.total,
    usedBefore: cfg.usedBefore,
    usedNow,
    used,
    remaining: Math.max(0, cfg.total - used),
    pending,
  };
}
