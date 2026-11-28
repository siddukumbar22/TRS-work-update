<script lang="ts">
import { onMount } from 'svelte';
import {
  Activity, ArrowRight, CalendarCheck, CalendarDays, Check, CheckCheck, ChevronDown, ChevronLeft, ChevronRight,
  ClipboardCheck, ClipboardList, Clock3, CloudUpload, Download, FileClock, FileText, Flag, Gauge, LogOut,
  MapPin, Menu, MessageCircle, Moon, MoreHorizontal, Plus, Search, Send, ShieldCheck, Sun, Target,
  UserRound, Bell, X, Briefcase, Building, AlertCircle, KeyRound, Eye, EyeOff, User
} from 'lucide-svelte';
import { exportToCSV } from '$lib/export';

type Section = 'Dashboard' | 'My Attendance' | 'Daily Work Updates' | 'My Tasks' | 'Approval Status' | 'My Profile';
type Status = 'Draft' | 'Pending' | 'Approved' | 'Changes requested';
type Report = { id: string; date: string; project: string; completed: string; hours: number; blockers: string; nextPlan: string; status: Status; feedback?: string };
type Task = { id: string; title: string; project: string; due: string; priority: 'High' | 'Medium' | 'Low'; progress: number; status: string };

let active = $state<Section>('Dashboard');
let mobileOpen = $state(false);
let dark = $state(false);
let loading = $state(true);
let saving = $state(false);
let busy = $state(false);
let toast = $state('');
let toastType = $state('success');
let error = $state('');
let connected = $state(false);
let notifications = $state(false);
let showForm = $state(false);
let showPassword = $state(false);
let showOnDutyModal = $state(false);
let showLeaveModal = $state(false);
let mode = $state<'gps' | 'qr'>('gps');
let filter = $state('All');
let taskFilter = $state('All');
let taskSearch = $state('');
let month = $state(new Date());
let selectedDate = $state(new Date());

// Profile dropdown & modal states
let profileMenuOpen = $state(false);
let showProfileModal = $state(false);
let isEditingProfile = $state(false);
let editName = $state('');
let editPhone = $state('');
let savingProfile = $state(false);

// Change password modal states
let showChangePasswordModal = $state(false);
let oldPassword = $state('');
let modalNewPassword = $state('');
let modalConfirmPassword = $state('');
let showOldPass = $state(false);
let showNewPass = $state(false);
let showConfirmPass = $state(false);
let passwordBusy = $state(false);
let passwordError = $state('');
let passwordSuccess = $state('');

let employee = $state({ id: '', name: '', email: '', department: '', teamLead: '', status: 'Active', temporaryPassword: false });
let attendance = $state<any>({ state: 'not-checked-in' });
let history = $state<any[]>([]);
let reports = $state<Report[]>([]);
let tasks = $state<Task[]>([]);
let onDutyRequests = $state<any[]>([]);
let leaveRequests = $state<any[]>([]);

let profileName = $state('');
let phone = $state('');
let currentPassword = $state('');
let newPassword = $state('');
let confirmPassword = $state('');

let form = $state<Report>({ id: '', date: new Date().toISOString().slice(0, 10), project: '', completed: '', hours: 8, blockers: '', nextPlan: '', status: 'Draft' });
let errors = $state<Record<string, string>>({});

let leaveForm = $state({
  leaveType: 'Casual Leave',
  startDate: new Date().toISOString().slice(0, 10),
  endDate: new Date().toISOString().slice(0, 10),
  days: 1,
  reason: ''
});

function onLeaveDateChange() {
  const startMs = new Date(leaveForm.startDate).getTime();
  const endMs = new Date(leaveForm.endDate).getTime();
  if (!isNaN(startMs) && !isNaN(endMs) && endMs >= startMs) {
    leaveForm.days = Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1);
  } else {
    leaveForm.days = 1;
  }
}

let onDutyForm = $state({
  purpose: 'Client Meeting' as 'Client Meeting' | 'Site Visiting' | 'Field Work' | 'Customer Demo' | 'Other',
  clientName: '',
  location: '',
  date: new Date().toISOString().slice(0, 10),
  duration: 'Full Day' as 'Full Day' | 'Half Day (Morning)' | 'Half Day (Afternoon)' | 'Specific Hours',
  hours: 8,
  notes: ''
});

const nav: { name: Section; icon: any }[] = [
  { name: 'Dashboard', icon: Gauge },
  { name: 'My Attendance', icon: CalendarCheck },
  { name: 'Daily Work Updates', icon: ClipboardList },
  { name: 'My Tasks', icon: Target },
  { name: 'Approval Status', icon: ClipboardCheck },
  { name: 'My Profile', icon: UserRound }
];

const today = new Date().toISOString().slice(0, 10);
const dateLabel = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';
const initials = $derived(employee.name.split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase() || 'ME');
const pending = $derived(
  reports.filter(r => r.status === 'Pending' || r.status === 'Changes requested').length +
  onDutyRequests.filter(o => o.status === 'Pending').length +
  leaveRequests.filter(l => l.status === 'Pending').length
);
const approved = $derived(reports.filter(r => r.status === 'Approved').length);
const shownReports = $derived(reports.filter(r => filter === 'All' || r.status === filter));
const shownTasks = $derived(tasks.filter(t => (t.title + ' ' + t.project).toLowerCase().includes(taskSearch.toLowerCase()) && (taskFilter === 'All' || t.status === taskFilter)));
const monthTitle = $derived(new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(month));
const calendar = $derived.by(() => {
  const start = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return [...Array(start).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
});

function notify(s: string, type = 'success') {
  toast = s;
  toastType = type;
  setTimeout(() => {
    if (toast === s) toast = '';
  }, 4000);
}

async function api(path: string, init: RequestInit = {}) {
  const r = await fetch(path, {
    ...init,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) }
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.message || `Request failed (${r.status})`);
  return data;
}

async function load() {
  loading = true;
  error = '';
  try {
    const d: any = await api('/api/employee/dashboard');
    employee = { ...employee, ...(d.employee || {}) };
    profileName = employee.name;
    phone = d.employee?.phone || '';
    attendance = d.attendance || { state: 'not-checked-in' };
    history = d.attendanceHistory || [];
    reports = d.reports || [];
    tasks = d.tasks || [];
    onDutyRequests = d.onDutyRequests || [];
    leaveRequests = d.leaveRequests || [];
    connected = true;
    if (employee.temporaryPassword) {
      active = 'My Profile';
      showPassword = true;
    }
  } catch (e) {
    connected = false;
    error = e instanceof Error ? e.message : 'Unable to load your workspace.';
  } finally {
    loading = false;
  }
}

onMount(load);

function go(s: Section) {
  active = s;
  mobileOpen = false;
  if (s === 'Daily Work Updates' && !showForm) filter = 'All';
}

function newReport() {
  form = { id: '', date: today, project: '', completed: '', hours: 8, blockers: '', nextPlan: '', status: 'Draft' };
  errors = {};
  showForm = true;
  active = 'Daily Work Updates';
}

async function checkin() {
  busy = true;
  try {
    let verification: any = { method: mode };
    if (mode === 'gps') {
      if (!navigator.geolocation) throw new Error('GPS is unavailable. Use office QR verification.');
      const p = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 })
      );
      verification = { method: 'gps', latitude: p.coords.latitude, longitude: p.coords.longitude, accuracyMeters: p.coords.accuracy };
    } else {
      const code = prompt('Enter the current office QR verification code:');
      if (!code?.trim()) throw new Error('QR verification cancelled.');
      verification = { method: 'qr', code: code.trim() };
    }
    const d: any = await api('/api/employee/attendance/check-in', { method: 'POST', body: JSON.stringify(verification) });
    notify(d.message || 'Check-in verified and recorded.');
    await load();
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Check-in failed', 'error');
  } finally {
    busy = false;
  }
}

async function checkout() {
  busy = true;
  try {
    const d: any = await api('/api/employee/attendance/check-out', { method: 'POST', body: '{}' });
    notify(d.message || 'Check-out recorded.');
    await load();
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Check-out failed', 'error');
  } finally {
    busy = false;
  }
}

async function submitOnDuty(e: SubmitEvent) {
  e.preventDefault();
  if (!onDutyForm.clientName.trim()) {
    notify('Client or Site Name is required.', 'error');
    return;
  }
  if (!onDutyForm.location.trim()) {
    notify('Location or Address is required.', 'error');
    return;
  }
  busy = true;
  try {
    const d: any = await api('/api/employee/attendance/on-duty', {
      method: 'POST',
      body: JSON.stringify(onDutyForm)
    });
    notify(d.message || 'On-Duty request submitted for Admin approval.');
    showOnDutyModal = false;
    onDutyForm = { purpose: 'Client Meeting', clientName: '', location: '', date: today, duration: 'Full Day', hours: 8, notes: '' };
    await load();
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Failed to submit On-Duty request', 'error');
  } finally {
    busy = false;
  }
}

async function submitLeave(e: SubmitEvent) {
  e.preventDefault();
  if (!leaveForm.reason.trim()) {
    notify('Please describe the reason for your leave.', 'error');
    return;
  }
  busy = true;
  try {
    const d: any = await api('/api/employee/leave', {
      method: 'POST',
      body: JSON.stringify(leaveForm)
    });
    notify(d.message || 'Leave request submitted for Admin approval.');
    showLeaveModal = false;
    leaveForm = {
      leaveType: 'Casual Leave',
      startDate: today,
      endDate: today,
      days: 1,
      reason: ''
    };
    await load();
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Failed to submit leave request', 'error');
  } finally {
    busy = false;
  }
}

function validate() {
  const e: Record<string, string> = {};
  if (!form.project.trim()) e.project = 'Project name is required.';
  if (form.completed.trim().length < 10) e.completed = 'Describe your completed work in at least 10 characters.';
  if (!Number.isFinite(Number(form.hours)) || form.hours <= 0 || form.hours > 24) e.hours = 'Enter hours between 0.1 and 24.';
  if (!form.nextPlan.trim()) e.nextPlan = 'Add your next-day plan.';
  errors = e;
  return !Object.keys(e).length;
}

async function saveReport(submit: boolean) {
  if (!validate()) return;
  saving = true;
  try {
    const d: any = await api(form.id ? `/api/employee/reports/${encodeURIComponent(form.id)}` : '/api/employee/reports', {
      method: form.id ? 'PATCH' : 'POST',
      body: JSON.stringify({ ...form, action: submit ? 'submit' : 'draft', status: undefined })
    });
    notify(d.message || (submit ? 'Submitted for approval.' : 'Draft saved.'));
    showForm = false;
    await load();
    active = submit ? 'Approval Status' : 'Daily Work Updates';
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Could not save report', 'error');
  } finally {
    saving = false;
  }
}

function editReport(r: Report) {
  form = { ...r };
  errors = {};
  showForm = true;
  active = 'Daily Work Updates';
}

async function saveProfile(e: SubmitEvent) {
  e.preventDefault();
  saving = true;
  try {
    const d: any = await api('/api/employee/profile', {
      method: 'PATCH',
      body: JSON.stringify({ name: profileName.trim(), phone: phone.trim() })
    });
    employee = { ...employee, ...(d.employee || {}), name: profileName.trim() };
    notify(d.message || 'Profile updated');
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Could not update profile', 'error');
  } finally {
    saving = false;
  }
}

async function changePassword(e: SubmitEvent) {
  e.preventDefault();
  if (newPassword.length < 12) return notify('Use at least 12 characters for your new password.', 'error');
  if (newPassword !== confirmPassword) return notify('New passwords do not match.', 'error');
  saving = true;
  try {
    const d: any = await api('/api/employee/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword })
    });
    currentPassword = '';
    newPassword = '';
    confirmPassword = '';
    showPassword = false;
    notify(d.message || 'Password changed');
    await load();
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Could not change password', 'error');
  } finally {
    saving = false;
  }
}

async function logout() {
  profileMenuOpen = false;
  try {
    await api('/api/auth/logout', { method: 'POST', body: '{}' });
    location.assign('/');
  } catch (e) {
    location.assign('/');
  }
}

function openProfileModal() {
  profileMenuOpen = false;
  isEditingProfile = false;
  editName = employee.name || '';
  editPhone = phone || '';
  showProfileModal = true;
}

function openChangePasswordModal() {
  profileMenuOpen = false;
  oldPassword = '';
  modalNewPassword = '';
  modalConfirmPassword = '';
  passwordError = '';
  passwordSuccess = '';
  showChangePasswordModal = true;
}

async function handleSaveProfile(e: SubmitEvent) {
  e.preventDefault();
  if (!editName.trim()) {
    notify('Name is required.', 'error');
    return;
  }
  savingProfile = true;
  try {
    const res: any = await api('/api/users/me', {
      method: 'PATCH',
      body: JSON.stringify({ name: editName.trim(), phone: editPhone.trim() })
    });
    employee.name = res.user?.name || editName.trim();
    phone = res.user?.phone || editPhone.trim();
    profileName = employee.name;
    isEditingProfile = false;
    notify('Profile updated successfully!');
  } catch (err: any) {
    notify(err.message || 'Failed to update profile.', 'error');
  } finally {
    savingProfile = false;
  }
}

async function handleModalPasswordChange(e: SubmitEvent) {
  e.preventDefault();
  passwordError = '';
  passwordSuccess = '';
  if (!oldPassword) {
    passwordError = 'Enter your current password.';
    return;
  }
  if (modalNewPassword.length < 12) {
    passwordError = 'New password must be at least 12 characters.';
    return;
  }
  if (modalNewPassword === oldPassword) {
    passwordError = 'New password cannot be the same as your old password.';
    return;
  }
  if (modalNewPassword !== modalConfirmPassword) {
    passwordError = 'The new passwords do not match.';
    return;
  }
  passwordBusy = true;
  try {
    const res: any = await api('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword: oldPassword, newPassword: modalNewPassword })
    });
    passwordSuccess = res.message || 'Password updated successfully.';
    oldPassword = '';
    modalNewPassword = '';
    modalConfirmPassword = '';
    notify('Password updated successfully!');
    setTimeout(() => {
      showChangePasswordModal = false;
    }, 1200);
  } catch (err: any) {
    passwordError = err.message || 'Could not update password.';
  } finally {
    passwordBusy = false;
  }
}

function statusClass(s: string) {
  return ['Approved', 'Active', 'Completed'].includes(s)
    ? 'good'
    : ['Pending', 'In progress', 'Invited', 'On-Duty'].includes(s)
    ? 'waiting'
    : ['Changes requested', 'Blocked', 'Rejected'].includes(s)
    ? 'attention'
    : 'neutral';
}

function tm(s: string) {
  if (!s) return '—';
  const d = new Date(s);
  return isNaN(d.getTime()) ? s : d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function downloadAttendanceCSV() {
  const headers = ['Date', 'Check In', 'Check Out', 'Hours', 'Status', 'Verification', 'On-Duty', 'Purpose', 'Client / Site', 'Location', 'OD Approval'];
  const rows = history.map(a => [
    a.date || String(a.checkInTime || '').slice(0, 10),
    tm(a.checkInTime),
    tm(a.checkOutTime),
    Number(a.workingHours || 0).toFixed(1),
    a.status || 'Recorded',
    a.verificationMethod || '—',
    a.isOnDuty ? 'Yes' : 'No',
    a.onDutyPurpose || '',
    a.clientName || '',
    a.location || '',
    a.onDutyStatus || ''
  ]);
  exportToCSV(`Attendance_History_${employee.name.replace(/\s+/g, '_')}_${today}`, headers, rows);
  notify('Attendance report downloaded successfully.');
}

function downloadReportsCSV() {
  const headers = ['Work Date', 'Project', 'Completed Tasks', 'Hours Logged', 'Status', 'Blockers', 'Next Plan', 'Reviewer Feedback'];
  const rows = shownReports.map(r => [
    r.date,
    r.project,
    r.completed,
    r.hours,
    r.status,
    r.blockers || 'None',
    r.nextPlan,
    r.feedback || 'None'
  ]);
  exportToCSV(`Daily_Work_Updates_${employee.name.replace(/\s+/g, '_')}_${today}`, headers, rows);
  notify('Work updates report downloaded successfully.');
}
</script>

<svelte:head>
  <title>{active} · TRS Work Updates</title>
  <meta name="description" content="Your personal TRS Work Updates employee workspace" />
</svelte:head>

<div class:dark class="app">
  {#if mobileOpen}
    <button class="scrim" aria-label="Close menu" onclick={() => mobileOpen = false}></button>
  {/if}

  <aside class:open={mobileOpen} class="sidebar">
    <a class="brand" href="/employee" aria-label="TRS Work Updates Employee Portal">
      <span class="logo">
        <img src="/trs-logo.svg" alt="TRS Logo" class="brand-logo-img" />
      </span>
      <span class="brand-text">TRS <span>Work Updates</span></span>
    </a>
    <p class="nav-caption">MENU</p>
    <nav>
      {#each nav as n}
        <button class:active={active === n.name} class="nav-item" onclick={() => go(n.name)}>
          <svelte:component this={n.icon} size={18} />
          <span>{n.name}</span>
          {#if n.name === 'Approval Status' && pending}
            <i>{pending}</i>
          {/if}
        </button>
      {/each}
      <button class="nav-item logout" onclick={logout}>
        <LogOut size={18} />
        <span>Logout</span>
      </button>
    </nav>

    <div class="side-bottom">
      <button class="side-user" onclick={openProfileModal} title="View and edit your profile">
        <span class="avatar">{initials}</span>
        <span>
          <b>{employee.name || 'Employee'}</b>
          <small>{employee.email || 'Loading account…'}</small>
        </span>
        <MoreHorizontal size={18} />
      </button>
    </div>
  </aside>

  <main class="main">
    <header class="topbar">
      <button class="mobile-menu" aria-label="Open navigation" onclick={() => mobileOpen = true}>
        <Menu size={20} />
      </button>
      <div class="crumb">
        Employee <ChevronRight size={14} /><b>{active}</b>
      </div>
      <div class="top-actions">
        <button class="icon-button" aria-label="Toggle dark mode" onclick={() => dark = !dark}>
          {#if dark}<Sun size={17} />{:else}<Moon size={17} />{/if}
        </button>
        <button class="icon-button bell" aria-label="Notifications" onclick={() => notifications = !notifications}>
          <Bell size={17} />
          {#if pending}<i></i>{/if}
        </button>
        {#if notifications}
          <div class="notice-pop">
            <b>Notifications</b>
            <p>{pending ? `${pending} request(s) / report(s) need attention.` : 'You’re all caught up.'}</p>
            <button onclick={() => { notifications = false; go('Approval Status'); }}>View approvals</button>
          </div>
        {/if}
      </div>
    </header>

    <div class="content">
      {#if error}
        <div class="error-banner" role="alert">
          <ShieldCheck size={20} />
          <div>
            <b>We couldn’t load your workspace</b>
            <p>{error}</p>
          </div>
          <button onclick={load}>Retry <ArrowRight size={14} /></button>
        </div>
      {/if}

      {#if loading}
        <div class="sk-title"></div>
        <div class="sk-sub"></div>
        <div class="sk-grid">
          {#each [1, 2, 3, 4] as x}<div></div>{/each}
        </div>
        <div class="sk-wide"></div>
      {:else if active === 'Dashboard'}
        <div class="welcome">
          <div>
            <div class="kicker"><i></i>{dateLabel}</div>
            <h1>{greeting}, {employee.name.split(' ')[0] || 'there'} <span>✦</span></h1>
            <p>Here’s your day at a glance. Let’s make it count.</p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button class="outline" onclick={() => showLeaveModal = true}>
              <CalendarDays size={15} /> Apply for Leave
            </button>
            <button class="outline" onclick={() => showOnDutyModal = true}>
              <Briefcase size={15} /> Apply On-Duty (Client/Site)
            </button>
            <button class="primary" onclick={newReport}>
              <Plus size={16} /> Add work update
            </button>
          </div>
        </div>

        {#if employee.temporaryPassword}
          <div class="temp-banner">
            <ShieldCheck size={19} />
            <div>
              <b>Password update required</b>
              <p>Change your temporary password before continuing.</p>
            </div>
            <button onclick={() => { active = 'My Profile'; showPassword = true; }}>
              Change password <ArrowRight size={14} />
            </button>
          </div>
        {/if}

        <section class="hero">
          <div class="hero-copy">
            <div class="hero-kicker"><i></i>TODAY’S ATTENDANCE</div>
            <h2>
              {attendance.state === 'on-duty'
                ? `On-Duty: ${attendance.onDutyPurpose || 'Client Visit'}`
                : attendance.state === 'checked-in'
                ? 'You’re checked in.'
                : attendance.state === 'checked-out'
                ? 'Workday completed.'
                : 'Ready to start your day?'}
            </h2>
            <p>
              {#if attendance.state === 'on-duty'}
                {attendance.onDutyStatus === 'Approved' ? '✓ Approved by Admin' : '⏳ Awaiting Admin Approval'} · {attendance.clientName || 'Client Site'} ({attendance.location || 'External'})
              {:else if attendance.state === 'checked-in'}
                Checked in at {tm(attendance.checkInTime)}. Have a productive day!
              {:else if attendance.state === 'checked-out'}
                Checked out at {tm(attendance.checkOutTime)}. Great work today!
              {:else}
                Check in at your verified office location or apply On-Duty if visiting a client or site.
              {/if}
            </p>
            <div class="hero-actions">
              {#if attendance.state === 'not-checked-in'}
                <button class="check-btn" disabled={busy || employee.temporaryPassword} onclick={checkin}>
                  <MapPin size={16} />{busy ? 'Verifying…' : 'Check in now'}
                </button>
                <button class="check-btn" style="background:rgba(255,255,255,0.2);color:#fff;border:1px solid rgba(255,255,255,0.4);" onclick={() => showOnDutyModal = true}>
                  <Briefcase size={16} /> On-Duty (Client / Site)
                </button>
              {:else if attendance.state === 'checked-in'}
                <button class="check-btn checkout" disabled={busy} onclick={checkout}>
                  <ArrowRight size={16} />{busy ? 'Recording…' : 'Check out'}
                </button>
              {:else if attendance.state === 'on-duty'}
                <span class="done">
                  <Briefcase size={15} /> On-Duty ({attendance.onDutyStatus || 'Pending'})
                </span>
              {:else}
                <span class="done"><Check size={15} /> Attendance complete</span>
              {/if}
              <button class="hero-link" onclick={() => go('My Attendance')}>
                View attendance <ArrowRight size={14} />
              </button>
            </div>
          </div>
          <div class="clock-art">
            <div class="orbit"></div>
            <div class="clock">
              <Clock3 size={31} />
              <b>{new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</b>
              <small>LOCAL TIME</small>
            </div>
            <span class="chip chip-a"><Check size={13} /> Attendance tracked</span>
            <span class="chip chip-b"><ShieldCheck size={15} /> Secure verification</span>
          </div>
        </section>

        <div class="stats">
          {#each [
            { label: 'Check-in time', value: tm(attendance.checkInTime), note: attendance.checkInTime ? 'Server recorded' : attendance.isOnDuty ? 'On-Duty' : 'Not checked in', icon: ArrowRight, kind: 'purple' },
            { label: 'Check-out time', value: tm(attendance.checkOutTime), note: attendance.checkOutTime ? 'Server recorded' : 'End of day', icon: Clock3, kind: 'peach' },
            { label: 'Working hours', value: `${Number(attendance.workingHours || 0).toFixed(1)} hrs`, note: attendance.state === 'checked-in' ? 'Workday in progress' : 'Today’s recorded total', icon: Activity, kind: 'mint' },
            { label: 'Report approval', value: `${pending} pending`, note: `${approved} approved reports`, icon: FileClock, kind: 'gold' }
          ] as c}
            <article class="stat">
              <div>
                <span>{c.label}</span>
                <i class={c.kind}><svelte:component this={c.icon} size={16} /></i>
              </div>
              <strong>{c.value}</strong>
              <small>{c.note}</small>
              {#if c.label === 'Report approval'}
                <button class="inline-link" onclick={() => go('Approval Status')}>View status <ArrowRight size={13} /></button>
              {/if}
            </article>
          {/each}
        </div>

        <div class="two-col">
          <section class="panel">
            <div class="panel-head">
              <div>
                <h2>My tasks</h2>
                <p>Keep your priorities moving</p>
              </div>
              <button class="link" onclick={() => go('My Tasks')}>View all <ArrowRight size={13} /></button>
            </div>
            {#if !tasks.length}
              <div class="empty compact">
                <span><Target size={20} /></span>
                <b>No tasks assigned yet</b>
                <p>Your Team Lead’s assigned tasks will appear here.</p>
              </div>
            {:else}
              {#each tasks.slice(0, 3) as t}
                <div class="task-row">
                  <i class:high={t.priority === 'High'}></i>
                  <div>
                    <b>{t.title}</b>
                    <small>{t.project} · Due {t.due}</small>
                    <div class="progress"><span style={`width:${t.progress}%`}></span></div>
                  </div>
                  <span class={`priority ${t.priority.toLowerCase()}`}>{t.priority}</span>
                </div>
              {/each}
            {/if}
          </section>

          <section class="panel">
            <div class="panel-head">
              <div>
                <h2>Daily work updates</h2>
                <p>Your recent submissions</p>
              </div>
              <button class="link" onclick={() => go('Daily Work Updates')}>View all <ArrowRight size={13} /></button>
            </div>
            {#if !reports.length}
              <div class="empty compact">
                <span><FileText size={20} /></span>
                <b>No work updates yet</b>
                <p>Submit your first update to keep your Team Lead in the loop.</p>
                <button class="small-primary" onclick={newReport}>Write an update <Plus size={13} /></button>
              </div>
            {:else}
              {#each reports.slice(0, 3) as r}
                <div class="report-row">
                  <span class="file-icon"><FileText size={17} /></span>
                  <div>
                    <b>{r.project}</b>
                    <small>{r.date} · {r.hours}h logged</small>
                  </div>
                  <span class={`badge ${statusClass(r.status)}`}>{r.status}</span>
                </div>
              {/each}
            {/if}
          </section>
        </div>

        <div class="privacy-foot">
          <span><ShieldCheck size={14} /> Your work data is private to your account.</span>
          <button onclick={() => notify('Contact your assigned Team Lead: ' + (employee.teamLead || 'Team Lead'), 'info')}>
            Contact your Team Lead
          </button>
        </div>

      {:else if active === 'My Attendance'}
        <div class="section-title">
          <div>
            <div class="kicker"><i></i>YOUR TIME, AT A GLANCE</div>
            <h1>My Attendance</h1>
            <p>Check in securely, submit On-Duty for client visits, and download reports.</p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button class="primary" onclick={() => showLeaveModal = true}>
              <CalendarDays size={15} /> Apply for Leave
            </button>
            <button class="outline" onclick={() => showOnDutyModal = true}>
              <Briefcase size={15} /> Apply On-Duty
            </button>
            <button class="outline" onclick={downloadAttendanceCSV}>
              <Download size={15} /> Download Report (.csv)
            </button>
            <button class="outline" onclick={load}>
              <Activity size={15} /> Refresh
            </button>
          </div>
        </div>

        <section class="panel attendance-panel">
          <span class="section-icon"><CalendarCheck size={21} /></span>
          <h2>Today’s attendance status</h2>
          <p>{dateLabel}</p>
          <span class={`badge ${statusClass(attendance.isOnDuty ? (attendance.onDutyStatus === 'Approved' ? 'Approved' : 'Pending') : attendance.state === 'checked-out' ? 'Approved' : attendance.state === 'checked-in' ? 'Pending' : 'Draft')}`}>
            {attendance.isOnDuty ? `On-Duty (${attendance.onDutyStatus || 'Pending'})` : attendance.state === 'checked-out' ? 'Checked out' : attendance.state === 'checked-in' ? 'Checked in' : 'Not checked in'}
          </span>

          {#if attendance.isOnDuty}
            <div style="margin-top:14px;padding:12px;background:var(--soft);border-radius:10px;font-size:11px;">
              <b>On-Duty Details:</b>
              <div style="margin-top:5px;display:flex;gap:16px;flex-wrap:wrap;">
                <span><b>Purpose:</b> {attendance.onDutyPurpose || 'Client Meeting'}</span>
                <span><b>Client / Site:</b> {attendance.clientName || 'External Site'}</span>
                <span><b>Location:</b> {attendance.location || 'Assigned Site'}</span>
                <span><b>Status:</b> <span class={`badge ${statusClass(attendance.onDutyStatus === 'Approved' ? 'Approved' : 'Pending')}`}>{attendance.onDutyStatus || 'Pending Admin Approval'}</span></span>
              </div>
            </div>
          {/if}

          <div class="time-stats">
            <div>
              <small>CHECK IN</small>
              <b>{tm(attendance.checkInTime)}</b>
            </div>
            <div>
              <small>CHECK OUT</small>
              <b>{tm(attendance.checkOutTime)}</b>
            </div>
            <div>
              <small>HOURS WORKED</small>
              <b>{Number(attendance.workingHours || 0).toFixed(1)} hrs</b>
            </div>
          </div>

          <div class="verify-row">
            <div>
              <b>Office verification method</b>
              <p>GPS and Office QR verification are validated by the platform.</p>
            </div>
            <div class="mode">
              <button class:chosen={mode === 'gps'} onclick={() => mode = 'gps'}>
                <MapPin size={14} /> GPS location
              </button>
              <button class:chosen={mode === 'qr'} onclick={() => mode = 'qr'}>
                <ShieldCheck size={14} /> Office QR
              </button>
            </div>
          </div>

          <div class="actions">
            {#if attendance.state === 'not-checked-in'}
              <button class="primary" disabled={busy || employee.temporaryPassword} onclick={checkin}>
                {busy ? 'Verifying…' : 'Check in now'}
              </button>
              <button class="outline" onclick={() => showOnDutyModal = true}>
                <Briefcase size={14} /> Out on site? Apply On-Duty
              </button>
            {:else if attendance.state === 'checked-in'}
              <button class="primary" disabled={busy} onclick={checkout}>
                {busy ? 'Recording…' : 'Check out'}
              </button>
            {:else if attendance.isOnDuty}
              <span class="done-light">
                <Briefcase size={15} /> On-Duty recorded ({attendance.onDutyStatus || 'Pending'})
              </span>
            {:else}
              <span class="done-light"><Check size={15} /> Attendance completed</span>
            {/if}
            <small><ShieldCheck size={14} /> Server-verified record</small>
          </div>
        </section>

        <!-- On-Duty Requests Section -->
        {#if onDutyRequests.length}
          <section class="panel">
            <div class="panel-head">
              <div>
                <h2>My On-Duty requests</h2>
                <p>Submitted client meetings and site visits requiring admin approval</p>
              </div>
              <button class="primary" onclick={() => showOnDutyModal = true}>
                <Plus size={14} /> New On-Duty Request
              </button>
            </div>
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>DATE</th>
                    <th>PURPOSE</th>
                    <th>CLIENT / SITE</th>
                    <th>LOCATION</th>
                    <th>DURATION</th>
                    <th>STATUS</th>
                    <th>FEEDBACK</th>
                  </tr>
                </thead>
                <tbody>
                  {#each onDutyRequests as od}
                    <tr>
                      <td>{od.date}</td>
                      <td><b>{od.purpose}</b></td>
                      <td>{od.clientName}</td>
                      <td>{od.location}</td>
                      <td>{od.duration} ({od.hours}h)</td>
                      <td><span class={`badge ${statusClass(od.status)}`}>{od.status}</span></td>
                      <td>{od.feedback || '—'}</td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          </section>
        {/if}

        <section class="panel calendar-panel">
          <div class="panel-head">
            <div>
              <h2>Attendance calendar</h2>
              <p>Your recorded attendance and site visits</p>
            </div>
            <div class="month-nav">
              <button aria-label="Previous month" onclick={() => month = new Date(month.getFullYear(), month.getMonth() - 1, 1)}>
                <ChevronLeft size={16} />
              </button>
              <b>{monthTitle}</b>
              <button aria-label="Next month" onclick={() => month = new Date(month.getFullYear(), month.getMonth() + 1, 1)}>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
          <div class="calendar">
            {#each ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as d}
              <span>{d}</span>
            {/each}
            {#each calendar as day}
              {#if day}
                {@const dateStr = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`}
                {@const isRec = history.some(a => String(a.date || a.checkInTime || '').slice(0, 10) === dateStr)}
                <button
                  class:today={day === new Date().getDate() && month.getMonth() === new Date().getMonth() && month.getFullYear() === new Date().getFullYear()}
                  class:recorded={isRec}
                  onclick={() => selectedDate = new Date(month.getFullYear(), month.getMonth(), day)}
                >
                  {day}
                </button>
              {:else}
                <i></i>
              {/if}
            {/each}
          </div>
          <small class="muted">
            Selected: {selectedDate.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
          </small>
        </section>

        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>Attendance history records</h2>
              <p>Full check-in, check-out, and On-Duty log</p>
            </div>
            <button class="outline" onclick={downloadAttendanceCSV}>
              <Download size={14} /> Download (.csv)
            </button>
          </div>
          {#if !history.length}
            <div class="empty">
              <span><CalendarDays size={22} /></span>
              <b>No attendance history found</b>
              <p>Records will appear after your first verified check-in or On-Duty submission.</p>
            </div>
          {:else}
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>DATE</th>
                    <th>CHECK IN</th>
                    <th>CHECK OUT</th>
                    <th>HOURS</th>
                    <th>TYPE / VERIFICATION</th>
                    <th>DETAILS</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {#each history as a}
                    <tr>
                      <td>{a.date || String(a.checkInTime || '').slice(0, 10)}</td>
                      <td>{tm(a.checkInTime)}</td>
                      <td>{tm(a.checkOutTime)}</td>
                      <td>{Number(a.workingHours || 0).toFixed(1)}h</td>
                      <td>
                        {#if a.isOnDuty}
                          <span class="badge waiting">On-Duty ({a.onDutyPurpose || 'Visit'})</span>
                        {:else}
                          {a.verificationMethod || 'GPS'}
                        {/if}
                      </td>
                      <td>
                        {#if a.isOnDuty}
                          <small>{a.clientName || ''} · {a.location || ''}</small>
                        {:else}
                          —
                        {/if}
                      </td>
                      <td>
                        <span class={`badge ${statusClass(a.status || 'Recorded')}`}>
                          {a.status || 'Recorded'}
                        </span>
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {/if}
        </section>

      {:else if active === 'Daily Work Updates'}
        <div class="section-title">
          <div>
            <div class="kicker"><i></i>SHARE YOUR PROGRESS</div>
            <h1>Daily Work Updates</h1>
            <p>Document your work, capture blockers, and plan what comes next.</p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button class="outline" onclick={downloadReportsCSV}>
              <Download size={14} /> Download Updates (.csv)
            </button>
            <button class="primary" onclick={newReport}>
              <Plus size={15} /> New update
            </button>
          </div>
        </div>

        {#if showForm}
          <section class="panel form-panel">
            <div class="panel-head">
              <div>
                <h2>{form.id ? 'Edit work update' : 'Create daily work update'}</h2>
                <p>Be clear about what you completed and what you need next.</p>
              </div>
              <button class="icon-button" aria-label="Close form" onclick={() => showForm = false}>
                <X size={17} />
              </button>
            </div>
            <form onsubmit={e => { e.preventDefault(); saveReport(true); }} class="work-form">
              <div class="form-two">
                <div class="field">
                  <label for="project">Project name *</label>
                  <input id="project" bind:value={form.project} placeholder="e.g. TRS Work Updates platform" />
                  {#if errors.project}<small class="field-error">{errors.project}</small>{/if}
                </div>
                <div class="field">
                  <label for="work-date">Work date</label>
                  <input id="work-date" type="date" bind:value={form.date} max={today} />
                </div>
              </div>
              <div class="field">
                <label for="completed">Completed tasks and description *</label>
                <textarea id="completed" rows="4" bind:value={form.completed} placeholder="Tasks, progress, outcomes…" />
                {#if errors.completed}<small class="field-error">{errors.completed}</small>{/if}
              </div>
              <div class="form-two">
                <div class="field">
                  <label for="hours">Hours spent *</label>
                  <input id="hours" type="number" min="0.1" max="24" step="0.25" bind:value={form.hours} />
                  {#if errors.hours}<small class="field-error">{errors.hours}</small>{/if}
                </div>
                <div class="field">
                  <label for="blockers">Blockers or challenges</label>
                  <input id="blockers" bind:value={form.blockers} placeholder="Write “None” if clear" />
                </div>
              </div>
              <div class="field">
                <label for="next-plan">Next-day plan *</label>
                <textarea id="next-plan" rows="3" bind:value={form.nextPlan} placeholder="What will you focus on next?" />
                {#if errors.nextPlan}<small class="field-error">{errors.nextPlan}</small>{/if}
              </div>
              <div class="form-bottom">
                <span><ShieldCheck size={15} /> Visible to your assigned Team Lead and Super Admin.</span>
                <div>
                  <button type="button" class="outline" disabled={saving} onclick={() => saveReport(false)}>
                    <CloudUpload size={15} /> Save draft
                  </button>
                  <button type="submit" class="primary" disabled={saving}>
                    {#if saving}Saving…{:else}<Send size={14} /> Submit for approval{/if}
                  </button>
                </div>
              </div>
            </form>
          </section>
        {/if}

        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>Submission history</h2>
              <p>Review your drafts and submitted work reports.</p>
            </div>
            <div style="display:flex;gap:10px;align-items:center;">
              <select class="filter" bind:value={filter} aria-label="Filter reports">
                <option>All</option>
                <option>Draft</option>
                <option>Pending</option>
                <option>Approved</option>
                <option>Changes requested</option>
              </select>
              <button class="outline" onclick={downloadReportsCSV}>
                <Download size={14} /> Export CSV
              </button>
            </div>
          </div>
          {#if !shownReports.length}
            <div class="empty">
              <span><ClipboardList size={22} /></span>
              <b>No work reports to show</b>
              <p>Create a daily update to keep a record of your progress.</p>
              <button class="small-primary" onclick={newReport}>Create your first report <Plus size={13} /></button>
            </div>
          {:else}
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>WORK DATE</th>
                    <th>PROJECT</th>
                    <th>HOURS</th>
                    <th>STATUS</th>
                    <th>TEAM LEAD FEEDBACK</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {#each shownReports as r}
                    <tr>
                      <td>{r.date}</td>
                      <td><b>{r.project}</b><small class="table-sub">{r.completed.slice(0, 60)}</small></td>
                      <td>{r.hours}h</td>
                      <td><span class={`badge ${statusClass(r.status)}`}>{r.status}</span></td>
                      <td class="feedback">{r.feedback || 'No feedback yet'}</td>
                      <td>
                        {#if r.status === 'Draft' || r.status === 'Changes requested'}
                          <button class="table-action" onclick={() => editReport(r)}>
                            {r.status === 'Draft' ? 'Edit draft' : 'Revise'}
                          </button>
                        {:else}
                          <button class="table-action" onclick={() => notify(r.feedback || 'No reviewer feedback yet', 'info')}>Details</button>
                        {/if}
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {/if}
        </section>

      {:else if active === 'My Tasks'}
        <div class="section-title">
          <div>
            <div class="kicker"><i></i>YOUR PRIORITIES</div>
            <h1>My Tasks</h1>
            <p>Tasks assigned to you by your Team Lead.</p>
          </div>
          <button class="outline" onclick={load}><Activity size={15} /> Refresh</button>
        </div>
        <div class="stats three">
          {#each [
            { label: 'Total assigned', n: tasks.length, icon: Target },
            { label: 'In progress', n: tasks.filter(t => t.status === 'In progress').length, icon: Activity },
            { label: 'Completed', n: tasks.filter(t => t.status === 'Completed').length, icon: CheckCheck }
          ] as c}
            <article class="stat">
              <div><span>{c.label}</span><i class="purple"><svelte:component this={c.icon} size={16} /></i></div>
              <strong>{c.n}</strong>
            </article>
          {/each}
        </div>
        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>Assigned tasks</h2>
              <p>Your Team Lead manages assignments and priorities.</p>
            </div>
            <select class="filter" bind:value={taskFilter}>
              <option>All</option>
              <option>To do</option>
              <option>In progress</option>
              <option>Completed</option>
              <option>Blocked</option>
            </select>
          </div>
          <div class="searchbox">
            <Search size={15} />
            <input bind:value={taskSearch} placeholder="Search your tasks…" />
            <small>{shownTasks.length} tasks</small>
          </div>
          {#if !shownTasks.length}
            <div class="empty">
              <span><Target size={22} /></span>
              <b>No tasks found</b>
              <p>Tasks will appear here when your Team Lead assigns them.</p>
            </div>
          {:else}
            <div class="task-grid">
              {#each shownTasks as t}
                <article class="task-card">
                  <div class="task-meta">
                    <small><Flag size={13} />{t.project}</small>
                    <span class={`priority ${t.priority.toLowerCase()}`}>{t.priority} priority</span>
                  </div>
                  <h3>{t.title}</h3>
                  <div class="task-meta">
                    <small>Due {t.due}</small>
                    <span class={`badge ${statusClass(t.status)}`}>{t.status}</span>
                  </div>
                  <div class="progress-label">
                    <span>Progress</span><b>{t.progress}%</b>
                  </div>
                  <div class="progress large">
                    <span style={`width:${t.progress}%`}></span>
                  </div>
                </article>
              {/each}
            </div>
          {/if}
        </section>

      {:else if active === 'Approval Status'}
        <div class="section-title">
          <div>
            <div class="kicker"><i></i>REVIEW YOUR SUBMISSIONS</div>
            <h1>Approval Status</h1>
            <p>Track your On-Duty requests and Team Lead’s review on work updates.</p>
          </div>
          <button class="outline" onclick={load}><Activity size={15} /> Refresh status</button>
        </div>

        <div class="stats three">
          {#each [
            { label: 'Awaiting review', n: pending, icon: FileClock, kind: 'gold' },
            { label: 'Approved reports', n: approved, icon: CheckCheck, kind: 'mint' },
            { label: 'Changes requested', n: reports.filter(r => r.status === 'Changes requested').length, icon: MessageCircle, kind: 'peach' }
          ] as c}
            <article class="stat">
              <div><span>{c.label}</span><i class={c.kind}><svelte:component this={c.icon} size={16} /></i></div>
              <strong>{c.n}</strong>
            </article>
          {/each}
        </div>

        <!-- Leave Approval Requests List -->
        {#if leaveRequests.length}
          <section class="panel">
            <div class="panel-head">
              <div>
                <h2>Leave Request Approvals</h2>
                <p>Planned leave applications reviewed by your Admin</p>
              </div>
              <button class="primary" onclick={() => showLeaveModal = true}>
                <Plus size={14} /> Apply for Leave
              </button>
            </div>
            {#each leaveRequests as lv}
              <article class="approval-item">
                <span class="approval-icon" class:approved={lv.status === 'Approved'} class:changes={lv.status === 'Rejected'}>
                  <CalendarDays size={19} />
                </span>
                <div>
                  <div class="approval-title">
                    <b>{lv.leaveType} · {lv.days} {lv.days === 1 ? 'Day' : 'Days'}</b>
                    <span class={`badge ${statusClass(lv.status)}`}>{lv.status}</span>
                  </div>
                  <p>{lv.startDate} to {lv.endDate} · Reviewed by: {lv.adminName || 'Admin'}</p>
                  {#if lv.reason}
                    <small style="color:var(--muted);display:block;margin:3px 0;">Reason: {lv.reason}</small>
                  {/if}
                  {#if lv.feedback}
                    <div class="feedback-box">
                      <MessageCircle size={14} />
                      <div>
                        <b>Admin review feedback</b>
                        <p>{lv.feedback}</p>
                      </div>
                    </div>
                  {:else}
                    <small class="muted">Awaiting Admin decision.</small>
                  {/if}
                </div>
              </article>
            {/each}
          </section>
        {/if}

        <!-- On-Duty Approval Requests List -->
        {#if onDutyRequests.length}
          <section class="panel">
            <div class="panel-head">
              <div>
                <h2>On-Duty Request Approvals</h2>
                <p>Client meetings and site visits reviewed by your Admin</p>
              </div>
            </div>
            {#each onDutyRequests as od}
              <article class="approval-item">
                <span class="approval-icon" class:approved={od.status === 'Approved'} class:changes={od.status === 'Rejected'}>
                  <Briefcase size={19} />
                </span>
                <div>
                  <div class="approval-title">
                    <b>{od.purpose}: {od.clientName}</b>
                    <span class={`badge ${statusClass(od.status)}`}>{od.status}</span>
                  </div>
                  <p>{od.date} · Location: {od.location} · {od.duration} ({od.hours}h)</p>
                  {#if od.notes}
                    <small style="color:var(--muted);display:block;margin:3px 0;">Notes: {od.notes}</small>
                  {/if}
                  {#if od.feedback}
                    <div class="feedback-box">
                      <MessageCircle size={14} />
                      <div>
                        <b>Admin review feedback</b>
                        <p>{od.feedback}</p>
                      </div>
                    </div>
                  {:else}
                    <small class="muted">Awaiting Admin decision.</small>
                  {/if}
                </div>
              </article>
            {/each}
          </section>
        {/if}

        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>Work report review history</h2>
              <p>Feedback from your assigned Team Lead.</p>
            </div>
          </div>
          {#if !reports.some(r => r.status !== 'Draft')}
            <div class="empty">
              <span><ClipboardCheck size={22} /></span>
              <b>No submitted reports yet</b>
              <p>Submit a daily work update to see its review status here.</p>
              <button class="small-primary" onclick={() => go('Daily Work Updates')}>
                Go to work updates <ArrowRight size={13} />
              </button>
            </div>
          {:else}
            {#each reports.filter(r => r.status !== 'Draft') as r}
              <article class="approval-item">
                <span class="approval-icon" class:approved={r.status === 'Approved'} class:changes={r.status === 'Changes requested'}>
                  <svelte:component this={r.status === 'Approved' ? CheckCheck : r.status === 'Changes requested' ? MessageCircle : FileClock} size={19} />
                </span>
                <div>
                  <div class="approval-title">
                    <b>{r.project}</b>
                    <span class={`badge ${statusClass(r.status)}`}>{r.status}</span>
                  </div>
                  <p>{r.date} · {r.hours} hours reported</p>
                  {#if r.feedback}
                    <div class="feedback-box">
                      <MessageCircle size={14} />
                      <div>
                        <b>Team Lead feedback</b>
                        <p>{r.feedback}</p>
                      </div>
                    </div>
                  {:else}
                    <small class="muted">No reviewer feedback yet.</small>
                  {/if}
                  {#if r.status === 'Changes requested'}
                    <button class="small-primary" onclick={() => editReport(r)}>
                      Make requested changes <ArrowRight size={13} />
                    </button>
                  {/if}
                </div>
              </article>
            {/each}
          {/if}
        </section>

      {:else if active === 'My Profile'}
        <div class="section-title">
          <div>
            <div class="kicker"><i></i>YOUR ACCOUNT</div>
            <h1>My Profile</h1>
            <p>Manage your personal details and account security.</p>
          </div>
          <span class={`badge ${statusClass(employee.status)}`}>{employee.status} account</span>
        </div>

        {#if employee.temporaryPassword}
          <div class="temp-banner">
            <ShieldCheck size={19} />
            <div>
              <b>Password update required</b>
              <p>Your temporary password must be replaced before accessing work features.</p>
            </div>
            <button onclick={() => showPassword = true}>
              Change password <ArrowRight size={14} />
            </button>
          </div>
        {/if}

        <div class="profile-grid">
          <section class="panel profile-panel">
            <div class="cover"></div>
            <div class="profile-head">
              <span class="profile-avatar">{initials}</span>
              <div>
                <h2>{employee.name || 'Employee'}</h2>
                <p>{employee.department || 'Department not assigned'} · {employee.id || 'Employee ID unavailable'}</p>
              </div>
              <span class={`badge ${statusClass(employee.status)}`}>{employee.status}</span>
            </div>
            <form class="profile-form" onsubmit={saveProfile}>
              <div class="panel-head">
                <div>
                  <h2>Personal information</h2>
                  <p>Only permitted fields can be edited.</p>
                </div>
              </div>
              <div class="form-two">
                <div class="field">
                  <label for="pname">Full name</label>
                  <input id="pname" bind:value={profileName} required maxlength="100" />
                </div>
                <div class="field">
                  <label for="pemail">Company email</label>
                  <input id="pemail" value={employee.email} readonly />
                  <small>Contact your administrator to change your company email.</small>
                </div>
                <div class="field">
                  <label for="phone">Phone number</label>
                  <input id="phone" bind:value={phone} maxlength="25" placeholder="Contact number" />
                </div>
                <div class="field">
                  <label for="pid">Employee ID</label>
                  <input id="pid" value={employee.id} readonly />
                </div>
                <div class="field">
                  <label for="dept">Department</label>
                  <input id="dept" value={employee.department} readonly />
                </div>
                <div class="field">
                  <label for="lead">Assigned Team Lead</label>
                  <input id="lead" value={employee.teamLead} readonly />
                </div>
              </div>
              <div class="form-bottom">
                <span><ShieldCheck size={15} /> Changes save to your account.</span>
                <button class="primary" disabled={saving}>{saving ? 'Saving…' : 'Save profile changes'}</button>
              </div>
            </form>
          </section>

          <aside>
            <section class="panel">
              <span class="section-icon"><ShieldCheck size={20} /></span>
              <h2>Account security</h2>
              <p class="muted">Use a strong, unique password to protect your account.</p>
              <button class="outline full" onclick={() => showPassword = !showPassword}>
                {showPassword ? 'Cancel password change' : 'Change password'} <ArrowRight size={14} />
              </button>
              {#if showPassword}
                <form class="password-form" onsubmit={changePassword}>
                  <div class="field">
                    <label for="current">Current password</label>
                    <input id="current" type="password" bind:value={currentPassword} autocomplete="current-password" required />
                  </div>
                  <div class="field">
                    <label for="newpass">New password</label>
                    <input id="newpass" type="password" bind:value={newPassword} minlength="12" autocomplete="new-password" required />
                    <small>At least 12 characters.</small>
                  </div>
                  <div class="field">
                    <label for="confirm">Confirm new password</label>
                    <input id="confirm" type="password" bind:value={confirmPassword} autocomplete="new-password" required />
                  </div>
                  <button class="primary full" disabled={saving}>{saving ? 'Updating…' : 'Update password'}</button>
                </form>
              {/if}
            </section>
            <section class="panel account-details">
              <h2>Account details</h2>
              <div><span>Account status</span><b class="green">● {employee.status}</b></div>
              <div><span>Role</span><b>Employee</b></div>
              <div><span>Sign-in method</span><b>Company credentials</b></div>
              <div><span>Data access</span><b>Personal records only</b></div>
            </section>
          </aside>
        </div>
      {/if}
    </div>
  </main>

  <!-- APPLY FOR LEAVE MODAL -->
  {#if showLeaveModal}
    <div class="modal-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) showLeaveModal = false; }}>
      <section class="review-modal" role="dialog" aria-modal="true" aria-label="Apply for Leave">
        <div class="panel-head">
          <div>
            <h2>Apply for Leave</h2>
            <p>Submit a planned leave request to your Admin for review and approval</p>
          </div>
          <button class="icon-button" aria-label="Close modal" onclick={() => showLeaveModal = false}>
            <X size={17} />
          </button>
        </div>
        <form onsubmit={submitLeave} class="work-form">
          <div class="form-two">
            <div class="field">
              <label for="leave-type">Leave Type *</label>
              <select id="leave-type" bind:value={leaveForm.leaveType} required>
                <option value="Casual Leave">Casual Leave (CL)</option>
                <option value="Sick Leave">Sick Leave (SL)</option>
                <option value="Earned Leave">Earned Leave (EL)</option>
                <option value="Maternity / Paternity Leave">Maternity / Paternity Leave</option>
                <option value="Compensatory Off">Compensatory Off (Comp-Off)</option>
                <option value="Unpaid Leave">Unpaid Leave (LWP)</option>
              </select>
            </div>
            <div class="field">
              <label for="leave-days">Total Days</label>
              <input id="leave-days" type="number" min="0.5" max="90" step="0.5" bind:value={leaveForm.days} required />
            </div>
          </div>
          <div class="form-two">
            <div class="field">
              <label for="leave-start">Start Date *</label>
              <input id="leave-start" type="date" bind:value={leaveForm.startDate} onchange={onLeaveDateChange} required />
            </div>
            <div class="field">
              <label for="leave-end">End Date *</label>
              <input id="leave-end" type="date" bind:value={leaveForm.endDate} onchange={onLeaveDateChange} required />
            </div>
          </div>
          <div class="field">
            <label for="leave-reason">Reason for Leave *</label>
            <textarea id="leave-reason" rows="3" bind:value={leaveForm.reason} placeholder="Please explain the reason for your leave application…" required></textarea>
          </div>
          <div style="font-size:11px;color:var(--muted);display:flex;align-items:center;gap:6px;background:var(--soft);padding:10px;border-radius:8px;">
            <ShieldCheck size={14} style="color:var(--purple);flex-shrink:0;" />
            <span>This leave request will be routed directly to your Admin (<strong>{employee.teamLead || 'Assigned Admin'}</strong>) for approval.</span>
          </div>
          <div class="review-actions">
            <button type="button" class="outline" onclick={() => showLeaveModal = false}>Cancel</button>
            <button type="submit" class="primary" disabled={busy}>
              {busy ? 'Submitting…' : 'Submit Leave Request'}
            </button>
          </div>
        </form>
      </section>
    </div>
  {/if}

  <!-- ON-DUTY REQUEST MODAL -->
  {#if showOnDutyModal}
    <div class="modal-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) showOnDutyModal = false; }}>
      <section class="review-modal" role="dialog" aria-modal="true" aria-label="Apply for On-Duty">
        <div class="panel-head">
          <div>
            <h2>Apply for On-Duty (OD)</h2>
            <p>For client meetings, site visits, or field audits requiring admin approval</p>
          </div>
          <button class="icon-button" aria-label="Close modal" onclick={() => showOnDutyModal = false}>
            <X size={17} />
          </button>
        </div>
        <form onsubmit={submitOnDuty} class="work-form">
          <div class="form-two">
            <div class="field">
              <label for="od-purpose">Purpose / Reason *</label>
              <select id="od-purpose" bind:value={onDutyForm.purpose} required>
                <option value="Client Meeting">Client Meeting</option>
                <option value="Site Visiting">Site Visiting / Inspection</option>
                <option value="Field Work">Field Work / Installation</option>
                <option value="Customer Demo">Customer Demo / Presentation</option>
                <option value="Other">Other Official Outstation Work</option>
              </select>
            </div>
            <div class="field">
              <label for="od-date">Date *</label>
              <input id="od-date" type="date" bind:value={onDutyForm.date} required />
            </div>
          </div>
          <div class="form-two">
            <div class="field">
              <label for="od-client">Client / Site / Company Name *</label>
              <input id="od-client" bind:value={onDutyForm.clientName} placeholder="e.g. L&T Infotech / Metro Phase 2 Site" required />
            </div>
            <div class="field">
              <label for="od-loc">Location / Site Address *</label>
              <input id="od-loc" bind:value={onDutyForm.location} placeholder="e.g. Electronic City Phase 1, Bengaluru" required />
            </div>
          </div>
          <div class="form-two">
            <div class="field">
              <label for="od-duration">Duration</label>
              <select id="od-duration" bind:value={onDutyForm.duration}>
                <option value="Full Day">Full Day (8 Hours)</option>
                <option value="Half Day (Morning)">Half Day (Morning - 4 Hours)</option>
                <option value="Half Day (Afternoon)">Half Day (Afternoon - 4 Hours)</option>
                <option value="Specific Hours">Specific Hours</option>
              </select>
            </div>
            <div class="field">
              <label for="od-hours">Hours</label>
              <input id="od-hours" type="number" min="0.5" max="16" step="0.5" bind:value={onDutyForm.hours} required />
            </div>
          </div>
          <div class="field">
            <label for="od-notes">Meeting Agenda / Site Objective</label>
            <textarea id="od-notes" rows="3" bind:value={onDutyForm.notes} placeholder="Describe the purpose, agenda, or outcome of the site visit…" />
          </div>
          <div style="font-size:10px;color:var(--muted);display:flex;align-items:center;gap:6px;background:var(--soft);padding:10px;border-radius:8px;">
            <ShieldCheck size={14} style="color:var(--purple);flex-shrink:0;" />
            <span>This request will be routed to your Admin for verification and approval. Once approved, it shows as Present (On-Duty) in Super Admin attendance records.</span>
          </div>
          <div class="review-actions">
            <button type="button" class="outline" onclick={() => showOnDutyModal = false}>Cancel</button>
            <button type="submit" class="primary" disabled={busy}>
              {busy ? 'Submitting…' : 'Submit On-Duty Request'}
            </button>
          </div>
        </form>
      </section>
    </div>
  {/if}

  <!-- VIEW / EDIT PROFILE MODAL -->
  {#if showProfileModal}
    <div class="modal-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) showProfileModal = false; }}>
      <section class="review-modal" role="dialog" aria-modal="true" aria-label="Employee Profile">
        <div class="panel-head">
          <div>
            <h2>Employee Profile</h2>
            <p>Your authenticated WorkPulse details and employment record.</p>
          </div>
          <button class="icon-button" aria-label="Close modal" onclick={() => showProfileModal = false}>
            <X size={17} />
          </button>
        </div>

        {#if !isEditingProfile}
          <div class="review-content">
            <div class="profile-detail-grid">
              <div class="profile-detail-item">
                <small>Full Name</small>
                <b>{employee.name || 'Employee'}</b>
              </div>
              <div class="profile-detail-item">
                <small>Company Email</small>
                <b>{employee.email || '—'}</b>
              </div>
              <div class="profile-detail-item">
                <small>Employee ID</small>
                <b>{employee.id || 'EMP-001'}</b>
              </div>
              <div class="profile-detail-item">
                <small>Role</small>
                <b><span class="badge waiting">Employee</span></b>
              </div>
              <div class="profile-detail-item">
                <small>Department</small>
                <b>{employee.department || 'General'}</b>
              </div>
              <div class="profile-detail-item">
                <small>Assigned Team Lead / Admin</small>
                <b>{employee.teamLead || 'Not Assigned'}</b>
              </div>
              <div class="profile-detail-item">
                <small>Account Status</small>
                <b><span class="badge good">{employee.status || 'Active'}</span></b>
              </div>
              <div class="profile-detail-item">
                <small>Phone Number</small>
                <b>{phone || 'Not provided'}</b>
              </div>
            </div>
            <div class="review-actions" style="margin-top: 18px; display: flex; gap: 8px;">
              <button class="outline" onclick={() => showProfileModal = false}>Close</button>
              <button class="outline" onclick={() => { showProfileModal = false; openChangePasswordModal(); }}>
                Change Password
              </button>
              <button class="primary" onclick={() => { editName = employee.name || ''; editPhone = phone || ''; isEditingProfile = true; }}>
                Edit Profile
              </button>
            </div>
          </div>
        {:else}
          <form onsubmit={handleSaveProfile} class="work-form">
            <div class="field">
              <label for="emp-edit-name">Full Name *</label>
              <input id="emp-edit-name" bind:value={editName} required maxlength="100" />
            </div>
            <div class="field">
              <label for="emp-edit-phone">Phone Number</label>
              <input id="emp-edit-phone" type="tel" bind:value={editPhone} placeholder="+91 9876543210" maxlength="32" />
            </div>
            <div class="review-actions">
              <button type="button" class="outline" onclick={() => isEditingProfile = false}>Cancel</button>
              <button type="submit" class="primary" disabled={savingProfile}>
                {savingProfile ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        {/if}
      </section>
    </div>
  {/if}

  <!-- CHANGE PASSWORD MODAL -->
  {#if showChangePasswordModal}
    <div class="modal-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) showChangePasswordModal = false; }}>
      <section class="review-modal" role="dialog" aria-modal="true" aria-label="Change Password">
        <div class="panel-head">
          <div>
            <h2>Change Password</h2>
            <p>Update your account password. Must be at least 12 characters.</p>
          </div>
          <button class="icon-button" aria-label="Close modal" onclick={() => showChangePasswordModal = false}>
            <X size={17} />
          </button>
        </div>

        {#if passwordError}
          <div class="notice notice-error" style="margin-bottom: 14px; padding: 10px 14px; border-radius: 8px; background: #fff0f1; color: #a92e3e; border: 1px solid #f9d5d8; font-size: 13px; font-weight: 600;">
            {passwordError}
          </div>
        {/if}

        {#if passwordSuccess}
          <div class="notice notice-success" style="margin-bottom: 14px; padding: 10px 14px; border-radius: 8px; background: #effaf3; color: #237648; border: 1px solid #d4f1df; font-size: 13px; font-weight: 600;">
            {passwordSuccess}
          </div>
        {/if}

        <form onsubmit={handleModalPasswordChange} class="work-form">
          <div class="field">
            <label for="modal-old-pass">Old Password *</label>
            <div class="password-input-wrap">
              <input
                id="modal-old-pass"
                type={showOldPass ? 'text' : 'password'}
                bind:value={oldPassword}
                placeholder="Enter current password"
                required
                autocomplete="current-password"
              />
              <button type="button" class="password-toggle-btn" aria-label={showOldPass ? 'Hide password' : 'Show password'} onclick={() => showOldPass = !showOldPass}>
                {#if showOldPass}<EyeOff size={16} />{:else}<Eye size={16} />{/if}
              </button>
            </div>
          </div>

          <div class="field">
            <label for="modal-new-pass">New Password (Min 12 characters) *</label>
            <div class="password-input-wrap">
              <input
                id="modal-new-pass"
                type={showNewPass ? 'text' : 'password'}
                bind:value={modalNewPassword}
                placeholder="Enter new strong password"
                minlength="12"
                required
                autocomplete="new-password"
              />
              <button type="button" class="password-toggle-btn" aria-label={showNewPass ? 'Hide password' : 'Show password'} onclick={() => showNewPass = !showNewPass}>
                {#if showNewPass}<EyeOff size={16} />{:else}<Eye size={16} />{/if}
              </button>
            </div>
          </div>

          <div class="field">
            <label for="modal-confirm-pass">Confirm New Password *</label>
            <div class="password-input-wrap">
              <input
                id="modal-confirm-pass"
                type={showConfirmPass ? 'text' : 'password'}
                bind:value={modalConfirmPassword}
                placeholder="Re-enter new password"
                minlength="12"
                required
                autocomplete="new-password"
              />
              <button type="button" class="password-toggle-btn" aria-label={showConfirmPass ? 'Hide password' : 'Show password'} onclick={() => showConfirmPass = !showConfirmPass}>
                {#if showConfirmPass}<EyeOff size={16} />{:else}<Eye size={16} />{/if}
              </button>
            </div>
          </div>

          <div class="review-actions" style="margin-top: 18px;">
            <button type="button" class="outline" onclick={() => showChangePasswordModal = false}>Cancel</button>
            <button type="submit" class="primary" disabled={passwordBusy}>
              {passwordBusy ? 'Updating…' : 'Update Password'}
            </button>
          </div>
        </form>
      </section>
    </div>
  {/if}

  {#if toast}
    <div class={`toast ${toastType}`} role={toastType === 'error' ? 'alert' : 'status'}>
      <span>{toastType === 'error' ? '!' : toastType === 'info' ? 'i' : '✓'}</span>
      <p>{toast}</p>
      <button aria-label="Dismiss" onclick={() => toast = ''}><X size={15} /></button>
    </div>
  {/if}
</div>
