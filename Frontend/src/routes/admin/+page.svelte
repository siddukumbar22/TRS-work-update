<script lang="ts">
import { onMount } from 'svelte';
import {
  Activity, ArrowDownRight, ArrowUpRight, Bell, CalendarCheck, CalendarDays, Check, CheckCheck, ChevronDown, ChevronRight,
  ClipboardCheck, ClipboardList, Clock3, Download, FileClock, Filter, LayoutDashboard, LogOut, Menu,
  MessageSquareText, Moon, MoreHorizontal, Plus, Search, Send, ShieldCheck, Sun, Target, Users, UserRound, X,
  Briefcase, MapPin, KeyRound, UserPlus, Eye, EyeOff, User, Lock, RefreshCw
} from 'lucide-svelte';
import { exportToCSV } from '$lib/export';

type Section = 'Dashboard' | 'Team Members' | 'Attendance' | 'Work Reports' | 'Task Management';
type Member = { id: string; name: string; email: string; department: string; status: string; checkIn?: string; checkOut?: string; hours?: number; attendanceStatus?: string; isOnDuty?: boolean; onDutyPurpose?: string };
type Report = { id: string; employeeId: string; employeeName: string; project: string; date: string; completed: string; hours: number; status: string; feedback?: string };
type Task = { id: string; title: string; employeeId: string; employeeName?: string; project: string; dueDate: string; priority: string; status: string; progress: number };
type OnDuty = { id: string; userId: string; userName: string; department: string; date: string; purpose: string; clientName: string; location: string; duration: string; hours: number; notes: string; status: string; feedback?: string; requestedAt: string };
type Leave = { id: string; userId: string; userName: string; department: string; leaveType: string; startDate: string; endDate: string; days: number; reason: string; status: string; feedback?: string; appliedAt: string; reviewedBy?: string };

let active = $state<Section>('Dashboard');
let loading = $state(true);
let busy = $state(false);
let mobileOpen = $state(false);
let dark = $state(false);
let toast = $state('');
let toastType = $state('success');
let error = $state('');
let notifications = $state(false);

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
let newPassword = $state('');
let confirmPassword = $state('');
let showOldPass = $state(false);
let showNewPass = $state(false);
let showConfirmPass = $state(false);
let passwordBusy = $state(false);
let passwordError = $state('');
let passwordSuccess = $state('');

// Employee creation modal states
let showCreateEmployeeModal = $state(false);
let employeeForm = $state({
  name: '',
  email: '',
  employeeId: '',
  department: '',
  phone: ''
});
let creatingEmployee = $state(false);
let resendingId = $state<string | null>(null);
let credentialsBanner = $state<{
  name: string;
  email: string;
  id: string;
  temporaryPassword?: string;
  emailSent: boolean;
  message: string;
} | null>(null);

let members = $state<Member[]>([]);
let attendance = $state<any[]>([]);
let reports = $state<Report[]>([]);
let tasks = $state<Task[]>([]);
let onDutyRequests = $state<OnDuty[]>([]);
let leaveRequests = $state<Leave[]>([]);
let adminLeaveRequests = $state<Leave[]>([]);
let stats = $state<any>({});

// Admin's own attendance & leaves
let adminUser = $state<any>({ name: 'Admin', email: '', role: 'ADMIN' });
let adminAttendance = $state<any>({ state: 'not-checked-in', workingHours: 0 });
let adminAttendanceHistory = $state<any[]>([]);
let adminMode = $state<'gps' | 'qr'>('gps');
let showAdminOnDutyModal = $state(false);
let showAdminLeaveModal = $state(false);
let adminOnDutyForm = $state({
  purpose: 'Client Meeting',
  clientName: '',
  location: '',
  date: new Date().toISOString().slice(0, 10),
  duration: 'Full Day',
  hours: 8,
  notes: ''
});

let adminLeaveForm = $state({
  leaveType: 'Casual Leave',
  startDate: new Date().toISOString().slice(0, 10),
  endDate: new Date().toISOString().slice(0, 10),
  days: 1,
  reason: ''
});

function onAdminLeaveDateChange() {
  const startMs = new Date(adminLeaveForm.startDate).getTime();
  const endMs = new Date(adminLeaveForm.endDate).getTime();
  if (!isNaN(startMs) && !isNaN(endMs) && endMs >= startMs) {
    adminLeaveForm.days = Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1);
  } else {
    adminLeaveForm.days = 1;
  }
}

// Filters & Sub-tabs
let attendanceTab = $state<'team' | 'leaves' | 'onduty' | 'my'>('team');
let search = $state('');
let memberFilter = $state('All');
let reportFilter = $state('All');
let taskFilter = $state('All');
let onDutyFilter = $state('All');
let leaveFilter = $state('All');
let showTaskForm = $state(false);

// Review modals
let reviewing = $state<Report | null>(null);
let feedback = $state('');
let reviewAction = $state<'approve' | 'changes'>('approve');

let reviewingOnDuty = $state<OnDuty | null>(null);
let onDutyFeedback = $state('');
let onDutyAction = $state<'approve' | 'reject'>('approve');

let reviewingLeave = $state<Leave | null>(null);
let leaveFeedback = $state('');
let leaveAction = $state<'approve' | 'reject'>('approve');

let taskForm = $state({ title: '', employeeId: '', project: '', dueDate: '', priority: 'Medium', description: '' });
let taskErrors = $state<Record<string, string>>({});

const nav: { name: Section; icon: any }[] = [
  { name: 'Dashboard', icon: LayoutDashboard },
  { name: 'Team Members', icon: Users },
  { name: 'Attendance', icon: CalendarCheck },
  { name: 'Work Reports', icon: ClipboardCheck },
  { name: 'Task Management', icon: Target }
];

const today = new Date().toISOString().slice(0, 10);
const dateLabel = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

const shownMembers = $derived(members.filter(m => (m.name + ' ' + m.email + ' ' + m.id).toLowerCase().includes(search.toLowerCase()) && (memberFilter === 'All' || m.status === memberFilter)));
const shownReports = $derived(reports.filter(r => (r.employeeName + ' ' + r.project + ' ' + r.completed).toLowerCase().includes(search.toLowerCase()) && (reportFilter === 'All' || r.status === reportFilter)));
const shownTasks = $derived(tasks.filter(t => (t.title + ' ' + t.project + ' ' + (t.employeeName || '')).toLowerCase().includes(search.toLowerCase()) && (taskFilter === 'All' || t.status === taskFilter)));
const shownOnDuty = $derived(onDutyRequests.filter(o => (o.userName + ' ' + o.clientName + ' ' + o.purpose + ' ' + o.location).toLowerCase().includes(search.toLowerCase()) && (onDutyFilter === 'All' || o.status === onDutyFilter)));
const shownLeaves = $derived(leaveRequests.filter(l => (l.userName + ' ' + l.leaveType + ' ' + l.reason).toLowerCase().includes(search.toLowerCase()) && (leaveFilter === 'All' || l.status === leaveFilter)));

const pendingReports = $derived(reports.filter(r => r.status === 'Pending').length);
const pendingOnDuty = $derived(onDutyRequests.filter(o => o.status === 'Pending').length);
const pendingLeaves = $derived(leaveRequests.filter(l => l.status === 'Pending').length);
const totalPending = $derived(pendingReports + pendingOnDuty + pendingLeaves);

const initials = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase() || 'EM';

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
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.message || `Request failed (${r.status})`);
  return d;
}

async function load() {
  loading = true;
  error = '';
  try {
    const d: any = await api('/api/admin/dashboard');
    members = d.members || [];
    attendance = d.attendance || [];
    reports = d.reports || [];
    tasks = d.tasks || [];
    onDutyRequests = d.onDutyRequests || [];
    leaveRequests = d.leaveRequests || [];
    adminLeaveRequests = d.adminLeaveRequests || [];
    stats = d.stats || {};
    adminUser = d.adminUser || adminUser;
    adminAttendance = d.adminAttendance || { state: 'not-checked-in', workingHours: 0 };
    adminAttendanceHistory = d.adminAttendanceHistory || [];
  } catch (e) {
    error = e instanceof Error ? e.message : 'Unable to load team data.';
  } finally {
    loading = false;
  }
}

onMount(load);

function go(s: Section) {
  active = s;
  mobileOpen = false;
  search = '';
}

// Admin Personal Clock-In
async function adminCheckin() {
  busy = true;
  try {
    let verification: any = { method: adminMode };
    if (adminMode === 'gps') {
      if (!navigator.geolocation) throw new Error('GPS is unavailable.');
      const p = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 })
      );
      verification = { method: 'gps', latitude: p.coords.latitude, longitude: p.coords.longitude };
    } else {
      const code = prompt('Enter the office verification code:');
      if (!code?.trim()) throw new Error('Verification cancelled.');
      verification = { method: 'qr', code: code.trim() };
    }
    const d: any = await api('/api/admin/attendance/check-in', { method: 'POST', body: JSON.stringify(verification) });
    notify(d.message || 'Admin check-in recorded.');
    await load();
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Check-in failed', 'error');
  } finally {
    busy = false;
  }
}

// Admin Personal Clock-Out
async function adminCheckout() {
  busy = true;
  try {
    const d: any = await api('/api/admin/attendance/check-out', { method: 'POST', body: '{}' });
    notify(d.message || 'Admin check-out recorded.');
    await load();
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Check-out failed', 'error');
  } finally {
    busy = false;
  }
}

// Admin Personal On-Duty
async function submitAdminOnDuty(e: SubmitEvent) {
  e.preventDefault();
  if (!adminOnDutyForm.clientName.trim() || !adminOnDutyForm.location.trim()) {
    notify('Client/site name and location are required.', 'error');
    return;
  }
  busy = true;
  try {
    const d: any = await api('/api/admin/attendance/on-duty', { method: 'POST', body: JSON.stringify(adminOnDutyForm) });
    notify(d.message || 'On-Duty record saved.');
    showAdminOnDutyModal = false;
    await load();
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Could not submit On-Duty', 'error');
  } finally {
    busy = false;
  }
}

// Review Work Report
async function review(r: Report, action: 'approve' | 'changes') {
  if (action === 'changes' && !feedback.trim()) return notify('Add feedback explaining the requested changes.', 'error');
  busy = true;
  try {
    const d: any = await api(`/api/admin/reports/${encodeURIComponent(r.id)}/review`, {
      method: 'POST',
      body: JSON.stringify({ action, feedback: feedback.trim() })
    });
    notify(d.message || (action === 'approve' ? 'Report approved.' : 'Changes requested.'));
    reviewing = null;
    feedback = '';
    await load();
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Could not review report', 'error');
  } finally {
    busy = false;
  }
}

// Review On-Duty Request
async function reviewOD(od: OnDuty, action: 'approve' | 'reject') {
  busy = true;
  try {
    const d: any = await api(`/api/admin/on-duty/${encodeURIComponent(od.id)}/review`, {
      method: 'POST',
      body: JSON.stringify({ action, feedback: onDutyFeedback.trim() })
    });
    notify(d.message || (action === 'approve' ? 'On-Duty approved.' : 'On-Duty rejected.'));
    reviewingOnDuty = null;
    onDutyFeedback = '';
    await load();
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Could not review On-Duty request', 'error');
  } finally {
    busy = false;
  }
}

// Admin Personal Leave (to Super Admin)
async function submitAdminLeave(e: SubmitEvent) {
  e.preventDefault();
  if (!adminLeaveForm.reason.trim()) {
    notify('Please provide a reason for the leave application.', 'error');
    return;
  }
  busy = true;
  try {
    const d: any = await api('/api/admin/leave', {
      method: 'POST',
      body: JSON.stringify(adminLeaveForm)
    });
    notify(d.message || 'Leave request submitted for Super Admin approval.');
    showAdminLeaveModal = false;
    adminLeaveForm = {
      leaveType: 'Casual Leave',
      startDate: today,
      endDate: today,
      days: 1,
      reason: ''
    };
    await load();
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Could not submit leave request', 'error');
  } finally {
    busy = false;
  }
}

// Review Employee Leave Request
async function reviewLeaveAction(lv: Leave, action: 'approve' | 'reject') {
  busy = true;
  try {
    const d: any = await api(`/api/admin/leaves/${encodeURIComponent(lv.id)}/review`, {
      method: 'POST',
      body: JSON.stringify({ action, feedback: leaveFeedback.trim() })
    });
    notify(d.message || (action === 'approve' ? 'Leave approved.' : 'Leave rejected.'));
    reviewingLeave = null;
    leaveFeedback = '';
    await load();
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Could not review leave request', 'error');
  } finally {
    busy = false;
  }
}

function downloadLeavesCSV() {
  const headers = ['Leave ID', 'Employee Name', 'Department', 'Leave Type', 'Start Date', 'End Date', 'Days', 'Reason', 'Status', 'Reviewer', 'Feedback'];
  const rows = leaveRequests.map(l => [
    l.id,
    l.userName,
    l.department,
    l.leaveType,
    l.startDate,
    l.endDate,
    l.days,
    `"${(l.reason || '').replace(/"/g, '""')}"`,
    l.status,
    l.reviewedBy || '',
    `"${(l.feedback || '').replace(/"/g, '""')}"`
  ]);
  exportToCSV(`employee_leaves_${today}.csv`, headers, rows);
}

function validateTask() {
  const e: Record<string, string> = {};
  if (!taskForm.title.trim()) e.title = 'Task title is required';
  if (!taskForm.employeeId) e.employeeId = 'Choose a team member';
  if (!taskForm.project.trim()) e.project = 'Project is required';
  if (!taskForm.dueDate) e.dueDate = 'Deadline is required';
  else if (taskForm.dueDate < today) e.dueDate = 'Deadline cannot be in the past';
  taskErrors = e;
  return !Object.keys(e).length;
}

async function assignTask(e: SubmitEvent) {
  e.preventDefault();
  if (!validateTask()) return;
  busy = true;
  try {
    const d: any = await api('/api/admin/tasks', { method: 'POST', body: JSON.stringify(taskForm) });
    notify(d.message || 'Task assigned successfully.');
    showTaskForm = false;
    taskForm = { title: '', employeeId: '', project: '', dueDate: '', priority: 'Medium', description: '' };
    await load();
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Could not assign task', 'error');
  } finally {
    busy = false;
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
  editName = adminUser.name || '';
  editPhone = adminUser.phone || '';
  showProfileModal = true;
}

function openChangePasswordModal() {
  profileMenuOpen = false;
  oldPassword = '';
  newPassword = '';
  confirmPassword = '';
  passwordError = '';
  passwordSuccess = '';
  showChangePasswordModal = true;
}

async function saveProfile(e: SubmitEvent) {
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
    adminUser.name = res.user?.name || editName.trim();
    adminUser.phone = res.user?.phone || editPhone.trim();
    isEditingProfile = false;
    notify('Profile updated successfully!');
  } catch (err: any) {
    notify(err.message || 'Failed to update profile.', 'error');
  } finally {
    savingProfile = false;
  }
}

async function handlePasswordChange(e: SubmitEvent) {
  e.preventDefault();
  passwordError = '';
  passwordSuccess = '';
  if (!oldPassword) {
    passwordError = 'Enter your current password.';
    return;
  }
  if (newPassword.length < 12) {
    passwordError = 'New password must be at least 12 characters.';
    return;
  }
  if (newPassword === oldPassword) {
    passwordError = 'New password cannot be the same as your old password.';
    return;
  }
  if (newPassword !== confirmPassword) {
    passwordError = 'The new passwords do not match.';
    return;
  }
  passwordBusy = true;
  try {
    const res: any = await api('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword: oldPassword, newPassword })
    });
    passwordSuccess = res.message || 'Password updated successfully.';
    oldPassword = '';
    newPassword = '';
    confirmPassword = '';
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

async function handleCreateEmployee(e: SubmitEvent) {
  e.preventDefault();
  if (!employeeForm.name.trim() || !employeeForm.email.trim()) {
    notify('Employee name and email are required.', 'error');
    return;
  }
  creatingEmployee = true;
  credentialsBanner = null;
  try {
    const res: any = await api('/api/employees', {
      method: 'POST',
      body: JSON.stringify({
        name: employeeForm.name.trim(),
        email: employeeForm.email.trim().toLowerCase(),
        employeeId: employeeForm.employeeId.trim() || undefined,
        department: employeeForm.department.trim() || adminUser.department,
        phone: employeeForm.phone.trim() || undefined
      })
    });
    credentialsBanner = {
      name: res.employee?.name || employeeForm.name,
      email: res.employee?.email || employeeForm.email,
      id: res.employee?.id || '',
      temporaryPassword: res.temporaryPassword,
      emailSent: res.emailSent === true,
      message: res.message || 'Employee created successfully.'
    };
    notify(res.message || 'Employee created successfully.');
    employeeForm = { name: '', email: '', employeeId: '', department: '', phone: '' };
    showCreateEmployeeModal = false;
    await load();
  } catch (err: any) {
    notify(err.message || 'Failed to create employee.', 'error');
  } finally {
    creatingEmployee = false;
  }
}

async function handleResendCredentials(empId: string) {
  resendingId = empId;
  try {
    const res: any = await api(`/api/admin/employees/${empId}/resend-credentials`, { method: 'POST' });
    if (res.emailSent) {
      notify(`Credentials resent to employee email.`);
    } else {
      notify(`Email delivery failed (${res.emailError || 'SMTP error'}). Temporary password: ${res.temporaryPassword}`, 'info');
    }
  } catch (err: any) {
    notify(err.message || 'Failed to resend credentials.', 'error');
  } finally {
    resendingId = null;
  }
}

function time(s?: string) {
  if (!s) return '—';
  const d = new Date(s);
  return isNaN(d.getTime()) ? s : d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function cls(s: string) {
  return ['Approved', 'Active', 'Completed'].includes(s)
    ? 'good'
    : ['Pending', 'In progress', 'Present', 'On-Duty'].includes(s)
    ? 'waiting'
    : ['Changes requested', 'Absent', 'Blocked', 'Rejected'].includes(s)
    ? 'attention'
    : 'neutral';
}

// Download CSV Handlers
function downloadTeamAttendanceCSV() {
  const headers = ['Employee Name', 'Date', 'Check In', 'Check Out', 'Hours', 'Type', 'On-Duty Purpose', 'Client / Site', 'Location', 'Status'];
  const rows = attendance.map(a => [
    a.userName || a.employeeName || a.userId,
    a.date || String(a.checkInTime || '').slice(0, 10),
    time(a.checkInTime),
    time(a.checkOutTime),
    Number(a.workingHours || a.hours || 0).toFixed(1),
    a.isOnDuty ? 'On-Duty' : (a.verificationMethod || 'Regular'),
    a.onDutyPurpose || '',
    a.clientName || '',
    a.location || '',
    a.status || 'Recorded'
  ]);
  exportToCSV(`Team_Attendance_Report_${today}`, headers, rows);
  notify('Team attendance report downloaded.');
}

function downloadOnDutyCSV() {
  const headers = ['Request ID', 'Employee Name', 'Department', 'Date', 'Purpose', 'Client / Site', 'Location', 'Duration', 'Hours', 'Status', 'Feedback', 'Notes'];
  const rows = shownOnDuty.map(o => [
    o.id,
    o.userName,
    o.department,
    o.date,
    o.purpose,
    o.clientName,
    o.location,
    o.duration,
    o.hours,
    o.status,
    o.feedback || '',
    o.notes || ''
  ]);
  exportToCSV(`On_Duty_Requests_Report_${today}`, headers, rows);
  notify('On-Duty requests report downloaded.');
}

function downloadMyAdminAttendanceCSV() {
  const headers = ['Date', 'Check In', 'Check Out', 'Hours Worked', 'Status', 'Type', 'Verification'];
  const rows = adminAttendanceHistory.map(a => [
    a.date || String(a.checkInTime || '').slice(0, 10),
    time(a.checkInTime),
    time(a.checkOutTime),
    Number(a.workingHours || 0).toFixed(1),
    a.status || 'Recorded',
    a.isOnDuty ? 'On-Duty' : 'Office',
    a.verificationMethod || 'GPS'
  ]);
  exportToCSV(`Admin_Personal_Attendance_${today}`, headers, rows);
  notify('Admin attendance report downloaded.');
}

function downloadWorkReportsCSV() {
  const headers = ['Employee Name', 'Work Date', 'Project', 'Completed Work', 'Hours Logged', 'Status', 'Feedback'];
  const rows = shownReports.map(r => [
    r.employeeName,
    r.date,
    r.project,
    r.completed,
    r.hours,
    r.status,
    r.feedback || ''
  ]);
  exportToCSV(`Team_Work_Reports_${today}`, headers, rows);
  notify('Team work reports downloaded.');
}

function downloadTasksCSV() {
  const headers = ['Task Title', 'Assigned To', 'Project', 'Due Date', 'Priority', 'Status', 'Progress %'];
  const rows = shownTasks.map(t => [
    t.title,
    t.employeeName || t.employeeId,
    t.project,
    t.dueDate,
    t.priority,
    t.status,
    `${t.progress}%`
  ]);
  exportToCSV(`Team_Tasks_Report_${today}`, headers, rows);
  notify('Team tasks report downloaded.');
}
</script>

<svelte:head>
  <title>{active} · TRS Work Updates Admin</title>
  <meta name="description" content="TRS Work Updates team lead and admin workspace" />
</svelte:head>

<div class:dark class="app">
  {#if mobileOpen}
    <button class="scrim" aria-label="Close menu" onclick={() => mobileOpen = false}></button>
  {/if}

  <aside class:open={mobileOpen} class="sidebar">
    <a class="brand" href="/admin" aria-label="TRS Work Updates Admin Portal">
      <span class="logo">
        <img src="/trs-logo.svg" alt="TRS Logo" class="brand-logo-img" />
      </span>
      <span class="brand-text">TRS <span>Work Updates</span></span>
    </a>

    <p class="nav-caption">TEAM MANAGEMENT</p>
    <nav>
      {#each nav as n}
        <button class:active={active === n.name} class="nav-item" onclick={() => go(n.name)}>
          <svelte:component this={n.icon} size={18} />
          <span>{n.name}</span>
          {#if n.name === 'Attendance' && (pendingOnDuty + pendingLeaves)}
            <i>{pendingOnDuty + pendingLeaves}</i>
          {:else if n.name === 'Work Reports' && pendingReports}
            <i>{pendingReports}</i>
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
        <span class="avatar">{initials(adminUser.name || 'Admin')}</span>
        <span>
          <b>{adminUser.name || 'Team Lead / Admin'}</b>
          <small>{adminUser.email || 'Admin access'}</small>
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
        Admin <ChevronRight size={14} /><b>{active}</b>
      </div>
      <div class="top-actions">
        <button class="icon-button" aria-label="Toggle dark mode" onclick={() => dark = !dark}>
          {#if dark}<Sun size={17} />{:else}<Moon size={17} />{/if}
        </button>
        <button class="icon-button bell" aria-label="Notifications" onclick={() => notifications = !notifications}>
          <Bell size={17} />
          {#if totalPending}<i></i>{/if}
        </button>
        {#if notifications}
          <div class="notice-pop">
            <b>Team notifications</b>
            <p>{pendingReports} work report(s), {pendingOnDuty} On-Duty request(s), and {pendingLeaves} Leave request(s) awaiting review.</p>
            <button onclick={() => { notifications = false; go('Attendance'); attendanceTab = pendingLeaves ? 'leaves' : 'onduty'; }}>Review requests</button>
          </div>
        {/if}
      </div>
    </header>

    <div class="content">
      {#if error}
        <div class="error-banner" role="alert">
          <ShieldCheck size={20} />
          <div>
            <b>We couldn’t load your team data</b>
            <p>{error}</p>
          </div>
          <button onclick={load}>Retry <ChevronRight size={14} /></button>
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
            <h1>Team overview <span>✦</span></h1>
            <p>Track attendance, review submitted work, and manage your own clock-in/out.</p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button class="outline" onclick={() => showAdminLeaveModal = true}>
              <CalendarDays size={15} /> Apply for Leave
            </button>
            <button class="outline" onclick={() => { go('Attendance'); attendanceTab = 'leaves'; }}>
              <CalendarCheck size={15} /> Leave Approvals ({pendingLeaves})
            </button>
            <button class="outline" onclick={() => { go('Attendance'); attendanceTab = 'onduty'; }}>
              <Briefcase size={15} /> On-Duty Approvals ({pendingOnDuty})
            </button>
            <button class="primary" onclick={() => { showTaskForm = true; active = 'Task Management'; }}>
              <Plus size={16} /> Assign a task
            </button>
          </div>
        </div>

        <!-- ADMIN'S OWN ATTENDANCE CLOCK IN / CLOCK OUT BANNER -->
        <section class="panel" style="background:linear-gradient(135deg,var(--surface),var(--soft));border-color:var(--purple);margin-bottom:20px;">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:15px;">
            <div>
              <div class="kicker" style="color:var(--purple);"><Briefcase size={13} /> ADMIN ATTENDANCE (MY CLOCK-IN)</div>
              <h2 style="font-size:16px;margin:6px 0 3px;">
                {adminAttendance.state === 'checked-in'
                  ? 'You are currently Clocked In'
                  : adminAttendance.state === 'checked-out'
                  ? 'You have Clocked Out for today'
                  : adminAttendance.state === 'on-duty'
                  ? 'You are recorded On-Duty (Client / Site Visit)'
                  : 'You have not Clocked In yet today'}
              </h2>
              <p style="font-size:11px;color:var(--muted);margin:0;">
                {adminAttendance.state === 'checked-in'
                  ? `Clocked in at ${time(adminAttendance.checkInTime)}. Working hours: ${Number(adminAttendance.workingHours || 0).toFixed(1)}h`
                  : adminAttendance.state === 'checked-out'
                  ? `Clocked out at ${time(adminAttendance.checkOutTime)}. Total logged: ${Number(adminAttendance.workingHours || 0).toFixed(1)}h`
                  : 'Record your arrival, apply for Leave, or record On-Duty if out for client visits.'}
              </p>
            </div>
            <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
              {#if adminAttendance.state === 'not-checked-in'}
                <button class="primary" disabled={busy} onclick={adminCheckin}>
                  <MapPin size={15} /> {busy ? 'Clocking in…' : 'Clock In Now'}
                </button>
                <button class="outline" onclick={() => showAdminOnDutyModal = true}>
                  <Briefcase size={15} /> Out on Site? (On-Duty)
                </button>
              {:else if adminAttendance.state === 'checked-in'}
                <button class="primary" style="background:#c14e43;border-color:#c14e43;" disabled={busy} onclick={adminCheckout}>
                  <Clock3 size={15} /> {busy ? 'Recording…' : 'Clock Out Now'}
                </button>
              {:else}
                <span class="badge good" style="font-size:11px;padding:8px 12px;">
                  <Check size={14} /> Attendance Recorded ({Number(adminAttendance.workingHours || 0).toFixed(1)}h)
                </span>
              {/if}
              <button class="outline" onclick={() => showAdminLeaveModal = true}>
                <CalendarDays size={14} /> Apply for Leave
              </button>
              <button class="outline" onclick={() => { go('Attendance'); attendanceTab = 'my'; }}>
                My Attendance & Leaves <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </section>

        <!-- TEAM OVERVIEW STATS -->
        <div class="stats">
          {#each [
            { label: 'Team members', value: stats.totalMembers ?? members.length, note: `${stats.activeMembers ?? members.filter(m => m.status === 'Active').length} active members`, icon: Users, kind: 'purple' },
            { label: 'Present today', value: stats.presentToday ?? attendance.filter(a => a.status === 'Present' || a.checkInTime || a.isOnDuty).length, note: 'Including On-Duty members', icon: CalendarCheck, kind: 'mint' },
            { label: 'Pending reviews', value: totalPending, note: `${pendingReports} reports · ${pendingOnDuty} OD · ${pendingLeaves} leaves`, icon: FileClock, kind: 'gold' },
            { label: 'Tasks in progress', value: stats.tasksInProgress ?? tasks.filter(t => t.status === 'In progress').length, note: `${tasks.filter(t => t.status === 'Completed').length} completed`, icon: Target, kind: 'peach' }
          ] as c}
            <article class="stat">
              <div>
                <span>{c.label}</span>
                <i class={c.kind}><svelte:component this={c.icon} size={16} /></i>
              </div>
              <strong>{c.value}</strong>
              <small>{c.note}</small>
            </article>
          {/each}
        </div>

        <div class="two-col">
          <section class="panel">
            <div class="panel-head">
              <div>
                <h2>Today’s team attendance</h2>
                <p>Team check-ins and on-duty status</p>
              </div>
              <button class="link" onclick={() => { go('Attendance'); attendanceTab = 'team'; }}>
                View attendance <ChevronRight size={13} />
              </button>
            </div>
            {#if !attendance.length}
              <div class="empty compact">
                <span><CalendarCheck size={20} /></span>
                <b>No attendance records yet</b>
                <p>Verified employee check-ins will appear here.</p>
              </div>
            {:else}
              {#each attendance.slice(0, 5) as a}
                <div class="report-row">
                  <span class="avatar">{initials(a.userName || a.employeeName || 'Employee')}</span>
                  <div>
                    <b>{a.userName || a.employeeName || 'Team member'}</b>
                    <small>
                      {#if a.isOnDuty}
                        On-Duty: {a.onDutyPurpose || 'Client Site'} ({a.clientName || 'External'})
                      {:else}
                        In {time(a.checkInTime)} · Out {time(a.checkOutTime)}
                      {/if}
                    </small>
                  </div>
                  <span class={`badge ${cls(a.isOnDuty ? (a.onDutyStatus === 'Approved' ? 'Approved' : 'On-Duty') : (a.status || 'Present'))}`}>
                    {a.isOnDuty ? `On-Duty (${a.onDutyStatus || 'Pending'})` : (a.status || 'Present')}
                  </span>
                </div>
              {/each}
            {/if}
          </section>

          <section class="panel">
            <div class="panel-head">
              <div>
                <h2>Pending On-Duty & Work Reports</h2>
                <p>Requires your review and approval</p>
              </div>
              <button class="link" onclick={() => { go('Attendance'); attendanceTab = 'onduty'; }}>
                Review all <ChevronRight size={13} />
              </button>
            </div>
            {#if !onDutyRequests.filter(o => o.status === 'Pending').length && !reports.filter(r => r.status === 'Pending').length}
              <div class="empty compact">
                <span><CheckCheck size={20} /></span>
                <b>All caught up!</b>
                <p>There are no pending reports or On-Duty requests waiting for approval.</p>
              </div>
            {:else}
              {#each onDutyRequests.filter(o => o.status === 'Pending').slice(0, 3) as od}
                <div class="report-row">
                  <span class="file-icon" style="background:#fff4df;color:#c28b2d;"><Briefcase size={17} /></span>
                  <div>
                    <b>{od.userName} · On-Duty ({od.purpose})</b>
                    <small>{od.clientName} ({od.location}) · {od.date}</small>
                  </div>
                  <button class="table-action" onclick={() => { reviewingOnDuty = od; onDutyFeedback = ''; onDutyAction = 'approve'; go('Attendance'); attendanceTab = 'onduty'; }}>
                    Review OD
                  </button>
                </div>
              {/each}
              {#each reports.filter(r => r.status === 'Pending').slice(0, 3) as r}
                <div class="report-row">
                  <span class="file-icon"><ClipboardList size={17} /></span>
                  <div>
                    <b>{r.employeeName} · {r.project}</b>
                    <small>{r.date} · {r.hours} hours</small>
                  </div>
                  <button class="table-action" onclick={() => { reviewing = r; feedback = ''; reviewAction = 'approve'; active = 'Work Reports'; }}>
                    Review Report
                  </button>
                </div>
              {/each}
            {/if}
          </section>
        </div>

      {:else if active === 'Team Members'}
        <div class="section-title">
          <div>
            <div class="kicker"><i></i>YOUR ASSIGNED TEAM</div>
            <h1>Team Members</h1>
            <p>View team member profiles, check-in status, and department assignments.</p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button class="outline" onclick={load}><Activity size={15} /> Refresh</button>
            <button class="primary" onclick={() => { showCreateEmployeeModal = true; employeeForm.department = adminUser.department || 'General'; }}>
              <UserPlus size={15} /> Create Employee
            </button>
          </div>
        </div>

        {#if credentialsBanner}
          <div class="panel" style="margin-bottom: 20px; border-left: 4px solid var(--primary); padding: 18px 22px;">
            <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;">
              <div>
                <b style="font-size: 14.5px; color: var(--text);">Account Provisioned: {credentialsBanner.name} ({credentialsBanner.id})</b>
                <p style="margin: 4px 0 0; font-size: 13px; color: var(--muted);">{credentialsBanner.message}</p>
                {#if credentialsBanner.temporaryPassword}
                  <div style="margin-top: 10px; display: inline-flex; align-items: center; gap: 8px; background: var(--soft); padding: 6px 12px; border-radius: 8px; border: 1px solid var(--line);">
                    <small style="font-weight: 700; color: var(--muted); text-transform: uppercase;">Temporary Password:</small>
                    <code style="font-weight: 800; color: var(--primary); font-family: monospace; font-size: 14px;">{credentialsBanner.temporaryPassword}</code>
                  </div>
                {/if}
              </div>
              <button class="icon-button" aria-label="Dismiss banner" onclick={() => credentialsBanner = null}><X size={16} /></button>
            </div>
          </div>
        {/if}

        <div class="stats three">
          {#each [
            { label: 'Total members', n: members.length, icon: Users },
            { label: 'Active', n: members.filter(m => m.status === 'Active').length, icon: CheckCheck },
            { label: 'Inactive', n: members.filter(m => m.status !== 'Active').length, icon: UserRound }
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
              <h2>Your team directory</h2>
              <p>Scoped to your assigned team and department.</p>
            </div>
            <select class="filter" bind:value={memberFilter}>
              <option>All</option>
              <option>Active</option>
              <option>Inactive</option>
            </select>
          </div>
          <div class="searchbox">
            <Search size={15} />
            <input bind:value={search} placeholder="Search team members by name, email or ID…" />
            <small>{shownMembers.length} members</small>
          </div>
          {#if !shownMembers.length}
            <div class="empty">
              <span><Users size={22} /></span>
              <b>No team members found</b>
              <p>Team members assigned to you will appear here.</p>
            </div>
          {:else}
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>EMPLOYEE</th>
                    <th>EMPLOYEE ID</th>
                    <th>DEPARTMENT</th>
                    <th>STATUS</th>
                    <th>TODAY STATUS</th>
                    <th>HOURS</th>
                    <th>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {#each shownMembers as m}
                    <tr>
                      <td>
                        <div class="person-cell">
                          <span class="avatar">{initials(m.name)}</span>
                          <div><b>{m.name}</b><small>{m.email}</small></div>
                        </div>
                      </td>
                      <td>{m.id}</td>
                      <td>{m.department || '—'}</td>
                      <td><span class={`badge ${cls(m.status)}`}>{m.status}</span></td>
                      <td>
                        {#if m.isOnDuty}
                          <span class="badge waiting">On-Duty ({m.onDutyPurpose || 'Client Site'})</span>
                        {:else}
                          <span class={`badge ${cls(m.attendanceStatus || 'Recorded')}`}>{m.attendanceStatus || (m.checkIn ? 'Present' : 'Not Checked In')}</span>
                        {/if}
                      </td>
                      <td>{Number(m.hours || 0).toFixed(1)}h</td>
                      <td>
                        <button
                          class="table-action outline"
                          style="white-space: nowrap;"
                          disabled={resendingId === m.id}
                          onclick={() => handleResendCredentials(m.id)}
                          title="Generate new temporary password and resend to employee email"
                        >
                          {resendingId === m.id ? 'Resending…' : 'Resend Credentials'}
                        </button>
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {/if}
        </section>

      {:else if active === 'Attendance'}
        <div class="section-title">
          <div>
            <div class="kicker"><i></i>TIME TRACKING & ON-DUTY APPROVALS</div>
            <h1>Attendance Management</h1>
            <p>Clock in as Admin, review team records, and approve On-Duty client/site visits.</p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            {#if attendanceTab === 'team'}
              <button class="primary" onclick={downloadTeamAttendanceCSV}>
                <Download size={14} /> Download Team Report (.csv)
              </button>
            {:else if attendanceTab === 'leaves'}
              <button class="primary" onclick={downloadLeavesCSV}>
                <Download size={14} /> Download Leaves Report (.csv)
              </button>
            {:else if attendanceTab === 'onduty'}
              <button class="primary" onclick={downloadOnDutyCSV}>
                <Download size={14} /> Download On-Duty Report (.csv)
              </button>
            {:else}
              <button class="primary" onclick={downloadMyAdminAttendanceCSV}>
                <Download size={14} /> Download My Attendance (.csv)
              </button>
            {/if}
            <button class="outline" onclick={load}><Activity size={15} /> Refresh</button>
          </div>
        </div>

        <!-- SUB-NAVIGATION TABS -->
        <div style="display:flex;gap:10px;margin-bottom:18px;border-bottom:1px solid var(--line);padding-bottom:12px;overflow-x:auto;">
          <button class="nav-item" style="width:auto;height:38px;padding:0 16px;border-radius:8px;" class:active={attendanceTab === 'team'} onclick={() => attendanceTab = 'team'}>
            <Users size={16} /> <span>Team Attendance</span>
          </button>
          <button class="nav-item" style="width:auto;height:38px;padding:0 16px;border-radius:8px;" class:active={attendanceTab === 'leaves'} onclick={() => attendanceTab = 'leaves'}>
            <CalendarCheck size={16} /> <span>Leave Approvals</span> {#if pendingLeaves}<i>{pendingLeaves}</i>{/if}
          </button>
          <button class="nav-item" style="width:auto;height:38px;padding:0 16px;border-radius:8px;" class:active={attendanceTab === 'onduty'} onclick={() => attendanceTab = 'onduty'}>
            <Briefcase size={16} /> <span>On-Duty Approvals</span> {#if pendingOnDuty}<i>{pendingOnDuty}</i>{/if}
          </button>
          <button class="nav-item" style="width:auto;height:38px;padding:0 16px;border-radius:8px;" class:active={attendanceTab === 'my'} onclick={() => attendanceTab = 'my'}>
            <Clock3 size={16} /> <span>My Attendance & Leaves</span>
          </button>
        </div>

        <!-- TAB 1: TEAM ATTENDANCE -->
        {#if attendanceTab === 'team'}
          <div class="stats three">
            {#each [
              { label: 'Present today', n: attendance.filter(a => a.status === 'Present' || a.checkInTime || a.isOnDuty).length, icon: CheckCheck },
              { label: 'On-Duty today', n: attendance.filter(a => a.isOnDuty).length, icon: Briefcase },
              { label: 'Completed check-out', n: attendance.filter(a => a.checkOutTime).length, icon: CalendarCheck }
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
                <h2>Team attendance records</h2>
                <p>Verified check-in, check-out, and On-Duty records for your assigned team.</p>
              </div>
              <button class="outline" onclick={downloadTeamAttendanceCSV}>
                <Download size={14} /> Export CSV
              </button>
            </div>
            {#if !attendance.length}
              <div class="empty">
                <span><CalendarCheck size={22} /></span>
                <b>No attendance records</b>
                <p>Employee check-ins and approved On-Duty visits will appear here.</p>
              </div>
            {:else}
              <div class="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>EMPLOYEE</th>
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
                    {#each attendance as a}
                      <tr>
                        <td><b>{a.userName || a.employeeName || a.userId}</b></td>
                        <td>{a.date || String(a.checkInTime || '').slice(0, 10)}</td>
                        <td>{time(a.checkInTime)}</td>
                        <td>{time(a.checkOutTime)}</td>
                        <td>{Number(a.workingHours || a.hours || 0).toFixed(1)}h</td>
                        <td>
                          {#if a.isOnDuty}
                            <span class="badge waiting">On-Duty ({a.onDutyPurpose || 'Visit'})</span>
                          {:else}
                            {a.verificationMethod || 'GPS'}
                          {/if}
                        </td>
                        <td>
                          {#if a.isOnDuty}
                            <small>{a.clientName || 'External'} · {a.location || ''}</small>
                          {:else}
                            —
                          {/if}
                        </td>
                        <td>
                          <span class={`badge ${cls(a.isOnDuty ? (a.onDutyStatus === 'Approved' ? 'Approved' : 'On-Duty') : (a.status || 'Present'))}`}>
                            {a.isOnDuty ? `On-Duty (${a.onDutyStatus || 'Pending'})` : (a.status || 'Recorded')}
                          </span>
                        </td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            {/if}
          </section>

        <!-- TAB: LEAVE APPROVALS -->
        {:else if attendanceTab === 'leaves'}
          <div class="stats three">
            {#each [
              { label: 'Pending Leaves', n: pendingLeaves, icon: FileClock, kind: 'gold' },
              { label: 'Approved Leaves', n: leaveRequests.filter(l => l.status === 'Approved').length, icon: CheckCheck, kind: 'mint' },
              { label: 'Rejected', n: leaveRequests.filter(l => l.status === 'Rejected').length, icon: MessageSquareText, kind: 'peach' }
            ] as c}
              <article class="stat">
                <div><span>{c.label}</span><i class={c.kind}><svelte:component this={c.icon} size={16} /></i></div>
                <strong>{c.n}</strong>
              </article>
            {/each}
          </div>

          <section class="panel">
            <div class="panel-head">
              <div>
                <h2>Employee Leave Requests</h2>
                <p>Review and authorize leave applications submitted by your team members.</p>
              </div>
              <div style="display:flex;gap:10px;align-items:center;">
                <select class="filter" bind:value={leaveFilter}>
                  <option>All</option>
                  <option>Pending</option>
                  <option>Approved</option>
                  <option>Rejected</option>
                </select>
                <button class="outline" onclick={downloadLeavesCSV}>
                  <Download size={14} /> Export CSV
                </button>
              </div>
            </div>

            <div class="searchbox">
              <Search size={15} />
              <input bind:value={search} placeholder="Search by employee name, leave type, or reason…" />
              <small>{shownLeaves.length} requests</small>
            </div>

            {#if !shownLeaves.length}
              <div class="empty">
                <span><CalendarCheck size={22} /></span>
                <b>No leave requests found</b>
                <p>When team members apply for leave, their requests will appear here for your review and approval.</p>
              </div>
            {:else}
              <div class="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>EMPLOYEE</th>
                      <th>LEAVE TYPE</th>
                      <th>START DATE</th>
                      <th>END DATE</th>
                      <th>DURATION</th>
                      <th>REASON</th>
                      <th>STATUS</th>
                      <th>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {#each shownLeaves as lv}
                      <tr>
                        <td>
                          <b>{lv.userName}</b>
                          <small class="table-sub">{lv.department}</small>
                        </td>
                        <td><b>{lv.leaveType}</b></td>
                        <td>{lv.startDate}</td>
                        <td>{lv.endDate}</td>
                        <td>{lv.days} {lv.days === 1 ? 'Day' : 'Days'}</td>
                        <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title={lv.reason}>
                          {lv.reason}
                        </td>
                        <td><span class={`badge ${cls(lv.status)}`}>{lv.status}</span></td>
                        <td>
                          {#if lv.status === 'Pending'}
                            <button class="table-action" onclick={() => { reviewingLeave = lv; leaveFeedback = ''; leaveAction = 'approve'; }}>
                              Review Request
                            </button>
                          {:else}
                            <button class="table-action" onclick={() => { reviewingLeave = lv; leaveFeedback = lv.feedback || ''; leaveAction = lv.status === 'Approved' ? 'approve' : 'reject'; }}>
                              Details
                            </button>
                          {/if}
                        </td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            {/if}
          </section>

        <!-- TAB 2: ON-DUTY APPROVALS -->
        {:else if attendanceTab === 'onduty'}
          <div class="stats three">
            {#each [
              { label: 'Pending On-Duty', n: pendingOnDuty, icon: FileClock, kind: 'gold' },
              { label: 'Approved On-Duty', n: onDutyRequests.filter(o => o.status === 'Approved').length, icon: CheckCheck, kind: 'mint' },
              { label: 'Rejected', n: onDutyRequests.filter(o => o.status === 'Rejected').length, icon: MessageSquareText, kind: 'peach' }
            ] as c}
              <article class="stat">
                <div><span>{c.label}</span><i class={c.kind}><svelte:component this={c.icon} size={16} /></i></div>
                <strong>{c.n}</strong>
              </article>
            {/each}
          </div>

          <section class="panel">
            <div class="panel-head">
              <div>
                <h2>On-Duty Requests (Client Meetings & Site Visits)</h2>
                <p>Review and approve employee field requests so their attendance is updated in Super Admin records.</p>
              </div>
              <div style="display:flex;gap:10px;align-items:center;">
                <select class="filter" bind:value={onDutyFilter}>
                  <option>All</option>
                  <option>Pending</option>
                  <option>Approved</option>
                  <option>Rejected</option>
                </select>
                <button class="outline" onclick={downloadOnDutyCSV}>
                  <Download size={14} /> Export CSV
                </button>
              </div>
            </div>

            <div class="searchbox">
              <Search size={15} />
              <input bind:value={search} placeholder="Search by employee, client name, site, or purpose…" />
              <small>{shownOnDuty.length} requests</small>
            </div>

            {#if !shownOnDuty.length}
              <div class="empty">
                <span><Briefcase size={22} /></span>
                <b>No On-Duty requests found</b>
                <p>When team members go out for client meetings or site visits, their requests will appear here for your approval.</p>
              </div>
            {:else}
              <div class="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>EMPLOYEE</th>
                      <th>DATE</th>
                      <th>PURPOSE</th>
                      <th>CLIENT / SITE NAME</th>
                      <th>LOCATION</th>
                      <th>DURATION</th>
                      <th>STATUS</th>
                      <th>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {#each shownOnDuty as od}
                      <tr>
                        <td>
                          <b>{od.userName}</b>
                          <small class="table-sub">{od.department}</small>
                        </td>
                        <td>{od.date}</td>
                        <td><b>{od.purpose}</b></td>
                        <td>{od.clientName}</td>
                        <td>{od.location}</td>
                        <td>{od.duration} ({od.hours}h)</td>
                        <td><span class={`badge ${cls(od.status)}`}>{od.status}</span></td>
                        <td>
                          {#if od.status === 'Pending'}
                            <button class="table-action" onclick={() => { reviewingOnDuty = od; onDutyFeedback = ''; onDutyAction = 'approve'; }}>
                              Review Request
                            </button>
                          {:else}
                            <button class="table-action" onclick={() => { reviewingOnDuty = od; onDutyFeedback = od.feedback || ''; onDutyAction = od.status === 'Approved' ? 'approve' : 'reject'; }}>
                              Details
                            </button>
                          {/if}
                        </td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            {/if}
          </section>

        <!-- TAB 3: MY ADMIN ATTENDANCE -->
        {:else if attendanceTab === 'my'}
          <section class="panel attendance-panel">
            <span class="section-icon"><CalendarCheck size={21} /></span>
            <h2>My attendance (Admin clock in / clock out)</h2>
            <p>{dateLabel} · Admin Portal</p>
            <span class={`badge ${cls(adminAttendance.state === 'checked-out' ? 'Approved' : adminAttendance.state === 'checked-in' ? 'Present' : adminAttendance.state === 'on-duty' ? 'On-Duty' : 'Draft')}`}>
              {adminAttendance.state === 'checked-out' ? 'Checked out' : adminAttendance.state === 'checked-in' ? 'Checked in' : adminAttendance.state === 'on-duty' ? 'On-Duty' : 'Not checked in'}
            </span>

            <div class="time-stats">
              <div>
                <small>CHECK IN</small>
                <b>{time(adminAttendance.checkInTime)}</b>
              </div>
              <div>
                <small>CHECK OUT</small>
                <b>{time(adminAttendance.checkOutTime)}</b>
              </div>
              <div>
                <small>HOURS WORKED</small>
                <b>{Number(adminAttendance.workingHours || 0).toFixed(1)} hrs</b>
              </div>
            </div>

            <div class="verify-row">
              <div>
                <b>Verification method</b>
                <p>Location is validated securely by the server.</p>
              </div>
              <div class="mode">
                <button class:chosen={adminMode === 'gps'} onclick={() => adminMode = 'gps'}>
                  <MapPin size={14} /> GPS location
                </button>
                <button class:chosen={adminMode === 'qr'} onclick={() => adminMode = 'qr'}>
                  <ShieldCheck size={14} /> Office QR
                </button>
              </div>
            </div>

            <div class="actions">
              {#if adminAttendance.state === 'not-checked-in'}
                <button class="primary" disabled={busy} onclick={adminCheckin}>
                  {busy ? 'Verifying…' : 'Clock In Now'}
                </button>
                <button class="outline" onclick={() => showAdminOnDutyModal = true}>
                  <Briefcase size={14} /> Out on Client/Site? Apply On-Duty
                </button>
              {:else if adminAttendance.state === 'checked-in'}
                <button class="primary" disabled={busy} onclick={adminCheckout}>
                  {busy ? 'Recording…' : 'Clock Out Now'}
                </button>
              {:else}
                <span class="done-light"><Check size={15} /> Attendance completed for today</span>
              {/if}
              <button class="outline" onclick={() => showAdminLeaveModal = true}>
                <CalendarDays size={14} /> Apply for Leave (To Super Admin)
              </button>
              <button class="outline" onclick={downloadMyAdminAttendanceCSV}>
                <Download size={14} /> Download My Log (.csv)
              </button>
            </div>
          </section>

          <section class="panel">
            <div class="panel-head">
              <div>
                <h2>My historical attendance records</h2>
                <p>Your recorded check-in and check-out logs</p>
              </div>
              <button class="outline" onclick={downloadMyAdminAttendanceCSV}>
                <Download size={14} /> Export CSV
              </button>
            </div>
            {#if !adminAttendanceHistory.length}
              <div class="empty">
                <span><CalendarCheck size={22} /></span>
                <b>No attendance records</b>
                <p>Your clock-in history will appear here.</p>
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
                      <th>TYPE</th>
                      <th>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {#each adminAttendanceHistory as a}
                      <tr>
                        <td>{a.date || String(a.checkInTime || '').slice(0, 10)}</td>
                        <td>{time(a.checkInTime)}</td>
                        <td>{time(a.checkOutTime)}</td>
                        <td>{Number(a.workingHours || 0).toFixed(1)}h</td>
                        <td>{a.isOnDuty ? 'On-Duty' : (a.verificationMethod || 'GPS')}</td>
                        <td><span class={`badge ${cls(a.status || 'Present')}`}>{a.status || 'Recorded'}</span></td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            {/if}
          </section>

          <!-- MY LEAVE APPLICATIONS (SENT TO SUPER ADMIN) -->
          <section class="panel">
            <div class="panel-head">
              <div>
                <h2>My Leave Applications (Routed to Super Admin)</h2>
                <p>Planned leaves submitted for Super Administrator authorization</p>
              </div>
              <button class="primary" onclick={() => showAdminLeaveModal = true}>
                <Plus size={14} /> Apply for Leave
              </button>
            </div>

            {#if !adminLeaveRequests.length}
              <div class="empty">
                <span><CalendarDays size={22} /></span>
                <b>No leave applications submitted yet</b>
                <p>When you apply for leave, your request is submitted directly to the Super Admin for authorization.</p>
                <button class="small-primary" onclick={() => showAdminLeaveModal = true}>
                  Apply for Leave <Plus size={13} />
                </button>
              </div>
            {:else}
              <div class="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>LEAVE TYPE</th>
                      <th>START DATE</th>
                      <th>END DATE</th>
                      <th>DURATION</th>
                      <th>REASON</th>
                      <th>APPROVAL STATUS</th>
                      <th>SUPER ADMIN FEEDBACK</th>
                    </tr>
                  </thead>
                  <tbody>
                    {#each adminLeaveRequests as lv}
                      <tr>
                        <td><b>{lv.leaveType}</b></td>
                        <td>{lv.startDate}</td>
                        <td>{lv.endDate}</td>
                        <td>{lv.days} {lv.days === 1 ? 'Day' : 'Days'}</td>
                        <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title={lv.reason}>
                          {lv.reason}
                        </td>
                        <td>
                          <span class={`badge ${cls(lv.status)}`}>
                            {lv.status === 'Pending' ? '⏳ Awaiting Super Admin' : lv.status === 'Approved' ? '✓ Super Admin Approved' : '✕ Rejected'}
                          </span>
                        </td>
                        <td>
                          {#if lv.feedback}
                            <small><b>{lv.reviewedBy || 'Super Admin'}:</b> {lv.feedback}</small>
                          {:else if lv.status === 'Pending'}
                            <small class="muted">Awaiting decision</small>
                          {:else}
                            <small class="muted">—</small>
                          {/if}
                        </td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            {/if}
          </section>
        {/if}

      {:else if active === 'Work Reports'}
        <div class="section-title">
          <div>
            <div class="kicker"><i></i>EMPLOYEE SUBMISSIONS</div>
            <h1>Work Reports</h1>
            <p>Review daily updates, verify logged hours, and provide clear feedback.</p>
          </div>
          <div style="display:flex;gap:10px;">
            <button class="primary" onclick={downloadWorkReportsCSV}>
              <Download size={14} /> Download Reports (.csv)
            </button>
            <button class="outline" onclick={load}><Activity size={15} /> Refresh</button>
          </div>
        </div>

        <div class="stats three">
          {#each [
            { label: 'Pending review', n: pendingReports, icon: FileClock, kind: 'gold' },
            { label: 'Approved', n: reports.filter(r => r.status === 'Approved').length, icon: CheckCheck, kind: 'mint' },
            { label: 'Changes requested', n: reports.filter(r => r.status === 'Changes requested').length, icon: MessageSquareText, kind: 'peach' }
          ] as c}
            <article class="stat">
              <div><span>{c.label}</span><i class={c.kind}><svelte:component this={c.icon} size={16} /></i></div>
              <strong>{c.n}</strong>
            </article>
          {/each}
        </div>

        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>Daily work submissions</h2>
              <p>Reports submitted by your assigned team members.</p>
            </div>
            <div style="display:flex;gap:10px;align-items:center;">
              <select class="filter" bind:value={reportFilter}>
                <option>All</option>
                <option>Pending</option>
                <option>Approved</option>
                <option>Changes requested</option>
                <option>Draft</option>
              </select>
              <button class="outline" onclick={downloadWorkReportsCSV}>
                <Download size={14} /> Export CSV
              </button>
            </div>
          </div>
          <div class="searchbox">
            <Search size={15} />
            <input bind:value={search} placeholder="Search employee, project or completed work…" />
            <small>{shownReports.length} reports</small>
          </div>
          {#if !shownReports.length}
            <div class="empty">
              <span><ClipboardCheck size={22} /></span>
              <b>No reports to review</b>
              <p>Submitted daily work reports from your assigned employees will appear here.</p>
            </div>
          {:else}
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>EMPLOYEE / DATE</th>
                    <th>PROJECT</th>
                    <th>COMPLETED WORK</th>
                    <th>HOURS</th>
                    <th>STATUS</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {#each shownReports as r}
                    <tr>
                      <td>
                        <b>{r.employeeName}</b>
                        <small class="table-sub">{r.date}</small>
                      </td>
                      <td>{r.project}</td>
                      <td class="feedback">{r.completed}</td>
                      <td>{r.hours}h</td>
                      <td><span class={`badge ${cls(r.status)}`}>{r.status}</span></td>
                      <td>
                        {#if r.status === 'Pending'}
                          <button class="table-action" onclick={() => { reviewing = r; feedback = ''; reviewAction = 'approve'; }}>
                            Review
                          </button>
                        {:else}
                          <button class="table-action" onclick={() => { reviewing = r; feedback = r.feedback || ''; reviewAction = r.status === 'Approved' ? 'approve' : 'changes'; }}>
                            Feedback
                          </button>
                        {/if}
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {/if}
        </section>

      {:else if active === 'Task Management'}
        <div class="section-title">
          <div>
            <div class="kicker"><i></i>TEAM PRIORITIES</div>
            <h1>Task Management</h1>
            <p>Assign tasks to your team and track delivery progress.</p>
          </div>
          <div style="display:flex;gap:10px;">
            <button class="outline" onclick={downloadTasksCSV}>
              <Download size={14} /> Download Tasks (.csv)
            </button>
            <button class="primary" onclick={() => showTaskForm = !showTaskForm}>
              <Plus size={15} /> Assign task
            </button>
          </div>
        </div>

        {#if showTaskForm}
          <section class="panel form-panel">
            <div class="panel-head">
              <div>
                <h2>Assign a new task</h2>
                <p>Set clear ownership, project context, and a deadline.</p>
              </div>
              <button class="icon-button" aria-label="Close form" onclick={() => showTaskForm = false}>
                <X size={17} />
              </button>
            </div>
            <form class="work-form" onsubmit={assignTask}>
              <div class="form-two">
                <div class="field">
                  <label for="task-title">Task title *</label>
                  <input id="task-title" bind:value={taskForm.title} placeholder="e.g. Complete chiller inspection" required />
                  {#if taskErrors.title}<small class="field-error">{taskErrors.title}</small>{/if}
                </div>
                <div class="field">
                  <label for="task-person">Assign to employee *</label>
                  <select id="task-person" bind:value={taskForm.employeeId} required>
                    <option value="">Choose team member</option>
                    {#each members.filter(m => m.status === 'Active') as m}
                      <option value={m.id}>{m.name} · {m.id}</option>
                    {/each}
                  </select>
                  {#if taskErrors.employeeId}<small class="field-error">{taskErrors.employeeId}</small>{/if}
                </div>
                <div class="field">
                  <label for="task-project">Project *</label>
                  <input id="task-project" bind:value={taskForm.project} placeholder="Project name" required />
                  {#if taskErrors.project}<small class="field-error">{taskErrors.project}</small>{/if}
                </div>
                <div class="field">
                  <label for="task-due">Deadline *</label>
                  <input id="task-due" type="date" min={today} bind:value={taskForm.dueDate} required />
                  {#if taskErrors.dueDate}<small class="field-error">{taskErrors.dueDate}</small>{/if}
                </div>
                <div class="field">
                  <label for="task-priority">Priority</label>
                  <select id="task-priority" bind:value={taskForm.priority}>
                    <option>Low</option>
                    <option>Medium</option>
                    <option>High</option>
                  </select>
                </div>
              </div>
              <div class="field">
                <label for="task-desc">Description / acceptance criteria</label>
                <textarea id="task-desc" rows="3" bind:value={taskForm.description} placeholder="Add context, expected outcome, or links…" />
              </div>
              <div class="form-bottom">
                <span><ShieldCheck size={15} /> Assigned employee will see this task in My Tasks.</span>
                <div>
                  <button type="button" class="outline" onclick={() => showTaskForm = false}>Cancel</button>
                  <button type="submit" class="primary" disabled={busy}>{busy ? 'Assigning…' : 'Assign task'}</button>
                </div>
              </div>
            </form>
          </section>
        {/if}

        <div class="stats three">
          {#each [
            { label: 'Total tasks', n: tasks.length, icon: Target },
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
              <p>Track progress on work owned by your team.</p>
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
            <input bind:value={search} placeholder="Search tasks or assignees…" />
            <small>{shownTasks.length} tasks</small>
          </div>
          {#if !shownTasks.length}
            <div class="empty">
              <span><Target size={22} /></span>
              <b>No tasks found</b>
              <p>Assign your first task to get the team moving.</p>
              <button class="small-primary" onclick={() => showTaskForm = true}>Assign a task <Plus size={13} /></button>
            </div>
          {:else}
            <div class="task-grid">
              {#each shownTasks as t}
                <article class="task-card">
                  <div class="task-meta">
                    <small><Target size={13} />{t.project}</small>
                    <span class={`priority ${t.priority.toLowerCase()}`}>{t.priority}</span>
                  </div>
                  <h3>{t.title}</h3>
                  <div class="task-meta">
                    <small>Assigned to {t.employeeName || members.find(m => m.id === t.employeeId)?.name || t.employeeId}</small>
                    <span class={`badge ${cls(t.status)}`}>{t.status}</span>
                  </div>
                  <div class="progress-label">
                    <span>Progress</span><b>{t.progress}%</b>
                  </div>
                  <div class="progress large">
                    <span style={`width:${t.progress}%`}></span>
                  </div>
                  <small class="muted">Due {t.dueDate}</small>
                </article>
              {/each}
            </div>
          {/if}
        </section>
      {/if}
    </div>
  </main>

  <!-- REVIEW WORK REPORT MODAL -->
  {#if reviewing}
    <div class="modal-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) reviewing = null; }}>
      <section class="review-modal" role="dialog" aria-modal="true" aria-label="Review work report">
        <div class="panel-head">
          <div>
            <h2>Review work report</h2>
            <p>{reviewing.employeeName} · {reviewing.project} · {reviewing.date}</p>
          </div>
          <button class="icon-button" aria-label="Close review" onclick={() => reviewing = null}>
            <X size={17} />
          </button>
        </div>
        <div class="review-content">
          <div class="review-facts">
            <span><small>HOURS REPORTED</small><b>{reviewing.hours}h</b></span>
            <span><small>CURRENT STATUS</small><b>{reviewing.status}</b></span>
          </div>
          <b class="review-label">Completed work</b>
          <p>{reviewing.completed || 'No description provided.'}</p>
          <label for="feedback">Feedback for employee {reviewAction === 'changes' ? '(required)' : '(optional)'}</label>
          <textarea id="feedback" rows="4" bind:value={feedback} placeholder="Add specific, constructive feedback…" />
          <small class="review-note">Your review is recorded against this report. Super Admin will also see this review.</small>
        </div>
        <div class="review-actions">
          <button class="outline" onclick={() => reviewing = null}>Cancel</button>
          {#if reviewing.status === 'Pending'}
            <button class="request-btn" disabled={busy} onclick={() => reviewAction = 'changes'}>Request changes</button>
            <button class="primary" disabled={busy} onclick={() => review(reviewing!, 'approve')}>
              {busy ? 'Saving…' : 'Approve report'}
            </button>
          {:else if reviewing.status !== 'Approved'}
            <button class="primary" disabled={busy} onclick={() => review(reviewing!, 'changes')}>
              {busy ? 'Saving…' : 'Send feedback'}
            </button>
          {/if}
        </div>
        {#if reviewAction === 'changes' && reviewing.status === 'Pending'}
          <div class="review-action-hint">
            Requesting changes: add feedback above, then click <b>Send feedback</b>.
            <button class="primary" disabled={busy} onclick={() => review(reviewing!, 'changes')}>Send feedback</button>
          </div>
        {/if}
      </section>
    </div>
  {/if}

  <!-- REVIEW EMPLOYEE LEAVE MODAL -->
  {#if reviewingLeave}
    <div class="modal-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) reviewingLeave = null; }}>
      <section class="review-modal" role="dialog" aria-modal="true" aria-label="Review Employee Leave Request">
        <div class="panel-head">
          <div>
            <h2>Review Leave Request</h2>
            <p>{reviewingLeave.userName} · {reviewingLeave.leaveType} · {reviewingLeave.startDate} to {reviewingLeave.endDate}</p>
          </div>
          <button class="icon-button" aria-label="Close modal" onclick={() => reviewingLeave = null}>
            <X size={17} />
          </button>
        </div>
        <div class="review-content">
          <div class="review-facts">
            <span><small>EMPLOYEE</small><b>{reviewingLeave.userName}</b></span>
            <span><small>DEPARTMENT</small><b>{reviewingLeave.department}</b></span>
            <span><small>LEAVE TYPE</small><b>{reviewingLeave.leaveType}</b></span>
            <span><small>DURATION</small><b>{reviewingLeave.days} {reviewingLeave.days === 1 ? 'Day' : 'Days'}</b></span>
          </div>
          <div style="margin:14px 0;font-size:13px;line-height:1.5;">
            <b>Dates Requested:</b> {reviewingLeave.startDate} to {reviewingLeave.endDate}
          </div>
          {#if reviewingLeave.reason}
            <div style="margin:14px 0;font-size:13px;line-height:1.5;">
              <b class="review-label">Reason for Leave:</b>
              <p style="margin-top:4px;color:var(--text);">{reviewingLeave.reason}</p>
            </div>
          {/if}
          <div class="field" style="margin-top:14px;">
            <label for="adm-leave-feed">Admin Review Feedback / Instructions (Optional)</label>
            <textarea id="adm-leave-feed" rows="2" bind:value={leaveFeedback} placeholder="Add comments, handover requirements, or reason for decision…"></textarea>
          </div>
        </div>
        <div class="review-actions">
          <button class="outline" onclick={() => reviewingLeave = null}>Cancel</button>
          {#if reviewingLeave.status === 'Pending'}
            <button class="request-btn" disabled={busy} onclick={() => reviewLeaveAction(reviewingLeave!, 'reject')}>
              Reject Leave
            </button>
            <button class="primary" disabled={busy} onclick={() => reviewLeaveAction(reviewingLeave!, 'approve')}>
              Approve Leave
            </button>
          {:else}
            <button class="primary" disabled={busy} onclick={() => reviewLeaveAction(reviewingLeave!, leaveAction)}>
              Update Decision ({leaveAction})
            </button>
          {/if}
        </div>
      </section>
    </div>
  {/if}

  <!-- REVIEW ON-DUTY REQUEST MODAL -->
  {#if reviewingOnDuty}
    <div class="modal-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) reviewingOnDuty = null; }}>
      <section class="review-modal" role="dialog" aria-modal="true" aria-label="Review On-Duty Request">
        <div class="panel-head">
          <div>
            <h2>Review On-Duty Request</h2>
            <p>{reviewingOnDuty.userName} · {reviewingOnDuty.purpose} · {reviewingOnDuty.date}</p>
          </div>
          <button class="icon-button" aria-label="Close modal" onclick={() => reviewingOnDuty = null}>
            <X size={17} />
          </button>
        </div>
        <div class="review-content">
          <div class="review-facts">
            <span><small>CLIENT / SITE</small><b>{reviewingOnDuty.clientName}</b></span>
            <span><small>DURATION & HOURS</small><b>{reviewingOnDuty.duration} ({reviewingOnDuty.hours}h)</b></span>
          </div>
          <div style="background:var(--soft);padding:12px;border-radius:10px;font-size:11px;">
            <b>Location / Site Address:</b> {reviewingOnDuty.location}
          </div>
          {#if reviewingOnDuty.notes}
            <div style="margin-top:8px;">
              <b class="review-label">Employee Agenda / Notes:</b>
              <p style="margin-top:4px;">{reviewingOnDuty.notes}</p>
            </div>
          {/if}
          <label for="od-feedback">Admin remarks / instructions (optional)</label>
          <textarea id="od-feedback" rows="3" bind:value={onDutyFeedback} placeholder="e.g. Approved. Wear safety gear on site." />
        </div>
        <div class="review-actions">
          <button class="outline" onclick={() => reviewingOnDuty = null}>Cancel</button>
          {#if reviewingOnDuty.status === 'Pending'}
            <button class="request-btn" disabled={busy} onclick={() => reviewOD(reviewingOnDuty!, 'reject')}>
              Reject Request
            </button>
            <button class="primary" disabled={busy} onclick={() => reviewOD(reviewingOnDuty!, 'approve')}>
              {busy ? 'Saving…' : 'Approve On-Duty'}
            </button>
          {:else}
            <button class="primary" disabled={busy} onclick={() => reviewOD(reviewingOnDuty!, onDutyAction)}>
              {busy ? 'Saving…' : 'Update Feedback'}
            </button>
          {/if}
        </div>
      </section>
    </div>
  {/if}

  <!-- ADMIN APPLY PERSONAL LEAVE MODAL (ROUTED TO SUPER ADMIN) -->
  {#if showAdminLeaveModal}
    <div class="modal-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) showAdminLeaveModal = false; }}>
      <section class="review-modal" role="dialog" aria-modal="true" aria-label="Apply for Admin Leave">
        <div class="panel-head">
          <div>
            <h2>Apply for Leave (Admin)</h2>
            <p>Submit your leave request to the Super Administrator for approval</p>
          </div>
          <button class="icon-button" aria-label="Close modal" onclick={() => showAdminLeaveModal = false}>
            <X size={17} />
          </button>
        </div>
        <form onsubmit={submitAdminLeave} class="work-form">
          <div class="form-two">
            <div class="field">
              <label for="adm-leave-type">Leave Type *</label>
              <select id="adm-leave-type" bind:value={adminLeaveForm.leaveType} required>
                <option value="Casual Leave">Casual Leave (CL)</option>
                <option value="Sick Leave">Sick Leave (SL)</option>
                <option value="Earned Leave">Earned Leave (EL)</option>
                <option value="Maternity / Paternity Leave">Maternity / Paternity Leave</option>
                <option value="Compensatory Off">Compensatory Off (Comp-Off)</option>
                <option value="Unpaid Leave">Unpaid Leave (LWP)</option>
              </select>
            </div>
            <div class="field">
              <label for="adm-leave-days">Total Days</label>
              <input id="adm-leave-days" type="number" min="0.5" max="90" step="0.5" bind:value={adminLeaveForm.days} required />
            </div>
          </div>
          <div class="form-two">
            <div class="field">
              <label for="adm-leave-start">Start Date *</label>
              <input id="adm-leave-start" type="date" bind:value={adminLeaveForm.startDate} onchange={onAdminLeaveDateChange} required />
            </div>
            <div class="field">
              <label for="adm-leave-end">End Date *</label>
              <input id="adm-leave-end" type="date" bind:value={adminLeaveForm.endDate} onchange={onAdminLeaveDateChange} required />
            </div>
          </div>
          <div class="field">
            <label for="adm-leave-reason">Reason for Leave *</label>
            <textarea id="adm-leave-reason" rows="3" bind:value={adminLeaveForm.reason} placeholder="Explain the purpose of your planned leave…" required></textarea>
          </div>
          <div style="font-size:11px;color:var(--muted);display:flex;align-items:center;gap:6px;background:var(--soft);padding:10px;border-radius:8px;">
            <ShieldCheck size={14} style="color:var(--purple);flex-shrink:0;" />
            <span>As an Administrator, your leave request will be routed directly to the <strong>Super Administrator</strong> for authorization.</span>
          </div>
          <div class="review-actions">
            <button type="button" class="outline" onclick={() => showAdminLeaveModal = false}>Cancel</button>
            <button type="submit" class="primary" disabled={busy}>
              {busy ? 'Submitting…' : 'Submit to Super Admin'}
            </button>
          </div>
        </form>
      </section>
    </div>
  {/if}

  <!-- ADMIN APPLY PERSONAL ON-DUTY MODAL -->
  {#if showAdminOnDutyModal}
    <div class="modal-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) showAdminOnDutyModal = false; }}>
      <section class="review-modal" role="dialog" aria-modal="true" aria-label="Admin On-Duty Record">
        <div class="panel-head">
          <div>
            <h2>Record Admin On-Duty (Client/Site Visit)</h2>
            <p>Log your out-of-office client meeting or site visit</p>
          </div>
          <button class="icon-button" aria-label="Close modal" onclick={() => showAdminOnDutyModal = false}>
            <X size={17} />
          </button>
        </div>
        <form onsubmit={submitAdminOnDuty} class="work-form">
          <div class="form-two">
            <div class="field">
              <label for="adm-od-purp">Purpose *</label>
              <select id="adm-od-purp" bind:value={adminOnDutyForm.purpose}>
                <option value="Client Meeting">Client Meeting</option>
                <option value="Site Visiting">Site Visiting / Inspection</option>
                <option value="Field Work">Field Work / Auditing</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div class="field">
              <label for="adm-od-date">Date *</label>
              <input id="adm-od-date" type="date" bind:value={adminOnDutyForm.date} required />
            </div>
          </div>
          <div class="form-two">
            <div class="field">
              <label for="adm-od-client">Client / Site Name *</label>
              <input id="adm-od-client" bind:value={adminOnDutyForm.clientName} placeholder="e.g. Metro Construction Site" required />
            </div>
            <div class="field">
              <label for="adm-od-loc">Location Address *</label>
              <input id="adm-od-loc" bind:value={adminOnDutyForm.location} placeholder="e.g. Electronic City, Bengaluru" required />
            </div>
          </div>
          <div class="field">
            <label for="adm-od-notes">Notes / Meeting Agenda</label>
            <textarea id="adm-od-notes" rows="3" bind:value={adminOnDutyForm.notes} placeholder="Details about this client/site visit…" />
          </div>
          <div class="review-actions">
            <button type="button" class="outline" onclick={() => showAdminOnDutyModal = false}>Cancel</button>
            <button type="submit" class="primary" disabled={busy}>{busy ? 'Saving…' : 'Record On-Duty'}</button>
          </div>
        </form>
      </section>
    </div>
  {/if}

  <!-- CREATE EMPLOYEE MODAL -->
  {#if showCreateEmployeeModal}
    <div class="modal-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) showCreateEmployeeModal = false; }}>
      <section class="review-modal" role="dialog" aria-modal="true" aria-label="Create Employee Account">
        <div class="panel-head">
          <div>
            <h2>Create Employee Account</h2>
            <p>Issue an account with an automatically generated temporary password sent via email.</p>
          </div>
          <button class="icon-button" aria-label="Close modal" onclick={() => showCreateEmployeeModal = false}>
            <X size={17} />
          </button>
        </div>
        <form onsubmit={handleCreateEmployee} class="work-form">
          <div class="form-two">
            <div class="field">
              <label for="emp-name">Full Name *</label>
              <input id="emp-name" bind:value={employeeForm.name} placeholder="e.g. Arun Kumar" required maxlength="100" />
            </div>
            <div class="field">
              <label for="emp-email">Company Email *</label>
              <input id="emp-email" type="email" bind:value={employeeForm.email} placeholder="name@trs-work-updates.local" required maxlength="254" />
            </div>
          </div>
          <div class="form-two">
            <div class="field">
              <label for="emp-id">Employee ID (Optional)</label>
              <input id="emp-id" bind:value={employeeForm.employeeId} placeholder="Auto-generated if blank (e.g. EMP-007)" maxlength="32" />
            </div>
            <div class="field">
              <label for="emp-dept">Department</label>
              <input id="emp-dept" bind:value={employeeForm.department} placeholder="e.g. Software Engineering" maxlength="80" />
            </div>
          </div>
          <div class="field">
            <label for="emp-phone">Phone Number (Optional)</label>
            <input id="emp-phone" type="tel" bind:value={employeeForm.phone} placeholder="+91 9876543210" maxlength="32" />
          </div>
          <div style="background: var(--soft); border-left: 3px solid var(--primary); padding: 12px 14px; border-radius: 8px; font-size: 12px; color: var(--text);">
            <b>First-login security requirement:</b> A secure temporary password will be auto-generated and emailed to the employee. They will be required to set a new password upon first sign-in.
          </div>
          <div class="review-actions">
            <button type="button" class="outline" onclick={() => showCreateEmployeeModal = false}>Cancel</button>
            <button type="submit" class="primary" disabled={creatingEmployee}>
              {creatingEmployee ? 'Creating Account…' : 'Create Employee'}
            </button>
          </div>
        </form>
      </section>
    </div>
  {/if}

  <!-- VIEW / EDIT PROFILE MODAL -->
  {#if showProfileModal}
    <div class="modal-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) showProfileModal = false; }}>
      <section class="review-modal" role="dialog" aria-modal="true" aria-label="Administrator Profile">
        <div class="panel-head">
          <div>
            <h2>Administrator Profile</h2>
            <p>Your authenticated WorkPulse credentials and administrative details.</p>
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
                <b>{adminUser.name || 'Administrator'}</b>
              </div>
              <div class="profile-detail-item">
                <small>Company Email</small>
                <b>{adminUser.email || '—'}</b>
              </div>
              <div class="profile-detail-item">
                <small>Admin ID</small>
                <b>{adminUser.id || 'ADM-001'}</b>
              </div>
              <div class="profile-detail-item">
                <small>Role</small>
                <b><span class="badge active">Administrator</span></b>
              </div>
              <div class="profile-detail-item">
                <small>Department</small>
                <b>{adminUser.department || 'Management'}</b>
              </div>
              <div class="profile-detail-item">
                <small>Organization</small>
                <b>{adminUser.organization || 'Taaynadu Raghavendra Servicess Private Limited'}</b>
              </div>
              <div class="profile-detail-item">
                <small>Account Status</small>
                <b><span class="badge good">{adminUser.status || 'Active'}</span></b>
              </div>
              <div class="profile-detail-item">
                <small>Phone Number</small>
                <b>{adminUser.phone || 'Not provided'}</b>
              </div>
            </div>
            <div class="review-actions" style="margin-top: 18px; display: flex; gap: 8px;">
              <button class="outline" onclick={() => showProfileModal = false}>Close</button>
              <button class="outline" onclick={() => { showProfileModal = false; openChangePasswordModal(); }}>
                Change Password
              </button>
              <button class="primary" onclick={() => { editName = adminUser.name || ''; editPhone = adminUser.phone || ''; isEditingProfile = true; }}>
                Edit Profile
              </button>
            </div>
          </div>
        {:else}
          <form onsubmit={saveProfile} class="work-form">
            <div class="field">
              <label for="edit-name">Full Name *</label>
              <input id="edit-name" bind:value={editName} required maxlength="100" />
            </div>
            <div class="field">
              <label for="edit-phone">Phone Number</label>
              <input id="edit-phone" type="tel" bind:value={editPhone} placeholder="+91 9876543210" maxlength="32" />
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

        <form onsubmit={handlePasswordChange} class="work-form">
          <div class="field">
            <label for="admin-old-pass">Old Password *</label>
            <div class="password-input-wrap">
              <input
                id="admin-old-pass"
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
            <label for="admin-new-pass">New Password (Min 12 characters) *</label>
            <div class="password-input-wrap">
              <input
                id="admin-new-pass"
                type={showNewPass ? 'text' : 'password'}
                bind:value={newPassword}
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
            <label for="admin-confirm-pass">Confirm New Password *</label>
            <div class="password-input-wrap">
              <input
                id="admin-confirm-pass"
                type={showConfirmPass ? 'text' : 'password'}
                bind:value={confirmPassword}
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
