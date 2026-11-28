<script lang="ts">
import { onMount } from 'svelte';
import {
  Activity, ArrowRight, Bell, Building2, CalendarCheck, CalendarDays, Check, ChevronDown, ChevronRight,
  CircleAlert, ClipboardList, Clock3, Download, FileClock, KeyRound, LayoutDashboard, LogOut,
  MapPin, Menu, Moon, MoreHorizontal, Plus, Search, ShieldCheck, Sun, Users, UserPlus, X,
  Briefcase, CheckCheck, MessageSquareText, Eye, EyeOff, User
} from 'lucide-svelte';
import { exportToCSV } from '$lib/export';

type Admin = { id: string; name: string; email: string; department?: string; status: string; teamSize?: number; lastLogin?: string };
type Org = { id: string; name: string; code?: string; employees?: number; admins?: number; status: string };
type Summary = { employees: number; admins: number; organizations: number; pendingApprovals: number; activeUsers: number; todayPresent?: number; todayOnDuty?: number };
type Section = 'Overview' | 'Organizations' | 'Administrators' | 'All Users' | 'Attendance' | 'Work Updates' | 'Audit Logs';

let active = $state<Section>('Overview');
let loading = $state(true);
let busy = $state(false);
let mobileOpen = $state(false);
let dark = $state(false);
let notifications = $state(false);
let error = $state('');
let toast = $state('');
let toastType = $state('success');
let search = $state('');

let admins = $state<Admin[]>([]);
let organizations = $state<Org[]>([]);
let users = $state<any[]>([]);
let audit = $state<any[]>([]);
let attendance = $state<any[]>([]);
let reports = $state<any[]>([]);
let onDutyRequests = $state<any[]>([]);

let stats = $state<Summary>({ employees: 0, admins: 0, organizations: 0, pendingApprovals: 0, activeUsers: 0, todayPresent: 0, todayOnDuty: 0 });
let showAdminForm = $state(false);
let showOrgForm = $state(false);
let adminForm = $state({ name: '', email: '', employeeId: '', organizationId: '', department: '', temporaryPassword: '' });
let orgForm = $state({ name: '', code: '', status: 'Active' });

let adminCredentialsBanner = $state<{
  name: string;
  email: string;
  id: string;
  temporaryPassword?: string;
  emailSent: boolean;
  message: string;
} | null>(null);
let resendingAdminId = $state<string | null>(null);

// Profile dropdown & modal states
let currentUser = $state<any>({ name: 'Super Administrator', email: '', role: 'SUPER_ADMIN' });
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

// Filters for Attendance & Work Updates
let attendanceRoleFilter = $state('All');
let attendanceStatusFilter = $state('All');
let attendanceSearch = $state('');

let workReportStatusFilter = $state('All');
let workReportSearch = $state('');
let viewingReport = $state<any | null>(null);

const nav: { name: Section; icon: any }[] = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Attendance', icon: CalendarCheck },
  { name: 'Work Updates', icon: ClipboardList },
  { name: 'Organizations', icon: Building2 },
  { name: 'Administrators', icon: ShieldCheck },
  { name: 'All Users', icon: Users },
  { name: 'Audit Logs', icon: FileClock }
];

const today = new Date().toISOString().slice(0, 10);

const shownAdmins = $derived(admins.filter(a => (a.name + ' ' + a.email + ' ' + (a.department || '')).toLowerCase().includes(search.toLowerCase())));
const shownOrgs = $derived(organizations.filter(o => (o.name + ' ' + (o.code || '')).toLowerCase().includes(search.toLowerCase())));
const shownUsers = $derived(users.filter(u => (u.name + ' ' + u.email + ' ' + u.role + ' ' + (u.organization || '')).toLowerCase().includes(search.toLowerCase())));
const shownAudit = $derived(audit.filter(a => (a.actor + ' ' + a.action + ' ' + a.target).toLowerCase().includes(search.toLowerCase())));

// Filtered Attendance for Super Admin
const shownAttendance = $derived(
  attendance.filter(a => {
    const textMatch = (a.userName || a.employeeName || a.userId + ' ' + a.department + ' ' + (a.clientName || '') + ' ' + (a.location || '')).toLowerCase().includes(attendanceSearch.toLowerCase());
    const roleMatch = attendanceRoleFilter === 'All' || a.userRole === attendanceRoleFilter;
    const statusMatch = attendanceStatusFilter === 'All'
      ? true
      : attendanceStatusFilter === 'On-Duty'
      ? a.isOnDuty
      : a.status === attendanceStatusFilter;
    return textMatch && roleMatch && statusMatch;
  })
);

// Filtered Work Reports for Super Admin
const shownReports = $derived(
  reports.filter(r => {
    const textMatch = (r.employeeName + ' ' + r.project + ' ' + r.completed + ' ' + (r.department || '')).toLowerCase().includes(workReportSearch.toLowerCase());
    const statusMatch = workReportStatusFilter === 'All' || r.status === workReportStatusFilter;
    return textMatch && statusMatch;
  })
);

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
    const d: any = await api('/api/super-admin/dashboard');
    admins = d.admins || [];
    organizations = d.organizations || [];
    users = d.users || [];
    audit = d.auditLogs || [];
    attendance = d.attendance || [];
    reports = d.reports || [];
    onDutyRequests = d.onDutyRequests || [];
    stats = d.stats || stats;

    try {
      const me: any = await api('/api/users/me');
      if (me?.user) currentUser = me.user;
    } catch {}
  } catch (e) {
    error = e instanceof Error ? e.message : 'Unable to load organization data.';
  } finally {
    loading = false;
  }
}

onMount(load);

function go(s: Section) {
  active = s;
  search = '';
  mobileOpen = false;
  showAdminForm = false;
  showOrgForm = false;
}

async function createAdmin(e: SubmitEvent) {
  e.preventDefault();
  if (!adminForm.name.trim() || !adminForm.email.trim() || !adminForm.organizationId) {
    notify('Name, email, and organization are required.', 'error');
    return;
  }
  busy = true;
  adminCredentialsBanner = null;
  try {
    const d: any = await api('/api/admins', {
      method: 'POST',
      body: JSON.stringify({
        name: adminForm.name.trim(),
        email: adminForm.email.trim().toLowerCase(),
        employeeId: adminForm.employeeId.trim() || undefined,
        organizationId: adminForm.organizationId,
        department: adminForm.department.trim() || undefined,
        temporaryPassword: adminForm.temporaryPassword.trim() || undefined
      })
    });
    adminCredentialsBanner = {
      name: d.admin?.name || adminForm.name,
      email: d.admin?.email || adminForm.email,
      id: d.admin?.id || '',
      temporaryPassword: d.temporaryPassword,
      emailSent: d.emailSent === true,
      message: d.message || 'Administrator created successfully.'
    };
    notify(d.message || 'Administrator created successfully.');
    showAdminForm = false;
    adminForm = { name: '', email: '', employeeId: '', organizationId: '', department: '', temporaryPassword: '' };
    await load();
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Could not create administrator.', 'error');
  } finally {
    busy = false;
  }
}

async function resendAdminCredentials(adminId: string) {
  resendingAdminId = adminId;
  try {
    const d: any = await api(`/api/super-admin/admins/${adminId}/resend-credentials`, { method: 'POST' });
    if (d.emailSent) {
      notify('Credentials resent to administrator email.');
    } else {
      notify(`Email delivery failed (${d.emailError || 'SMTP error'}). Temporary password: ${d.temporaryPassword}`, 'info');
    }
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Could not resend credentials.', 'error');
  } finally {
    resendingAdminId = null;
  }
}

function openProfileModal() {
  profileMenuOpen = false;
  isEditingProfile = false;
  editName = currentUser.name || '';
  editPhone = currentUser.phone || '';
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
    currentUser.name = res.user?.name || editName.trim();
    currentUser.phone = res.user?.phone || editPhone.trim();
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

async function createOrg(e: SubmitEvent) {
  e.preventDefault();
  if (!orgForm.name.trim() || !orgForm.code.trim()) {
    notify('Organization name and code are required.', 'error');
    return;
  }
  busy = true;
  try {
    const d: any = await api('/api/super-admin/organizations', { method: 'POST', body: JSON.stringify(orgForm) });
    notify(d.message || 'Organization created.');
    showOrgForm = false;
    orgForm = { name: '', code: '', status: 'Active' };
    await load();
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Could not create organization.', 'error');
  } finally {
    busy = false;
  }
}

async function setAdminStatus(a: Admin, status: string) {
  busy = true;
  try {
    const d: any = await api(`/api/super-admin/admins/${encodeURIComponent(a.id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    });
    notify(d.message || `Administrator ${status.toLowerCase()}.`);
    await load();
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Could not update administrator.', 'error');
  } finally {
    busy = false;
  }
}

async function logout() {
  try {
    await api('/api/auth/logout', { method: 'POST', body: '{}' });
    location.assign('/');
  } catch (e) {
    notify(e instanceof Error ? e.message : 'Logout failed', 'error');
  }
}

function time(s?: string) {
  if (!s) return '—';
  const d = new Date(s);
  return isNaN(d.getTime()) ? s : d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function cls(s: string) {
  return ['Active', 'Approved', 'Completed'].includes(s)
    ? 'good'
    : ['Pending', 'Invited', 'Present', 'On-Duty', 'In progress'].includes(s)
    ? 'waiting'
    : ['Suspended', 'Inactive', 'Failed', 'Changes requested', 'Rejected', 'Absent'].includes(s)
    ? 'attention'
    : 'neutral';
}

const initials = (s: string) => s.split(/\s+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase() || 'SA';

// DOWNLOAD CSV HANDLERS ACROSS ALL SECTIONS
function downloadAttendanceCSV() {
  const headers = ['User Name', 'Role', 'Department', 'Date', 'Check In', 'Check Out', 'Hours', 'Status', 'On-Duty', 'Purpose', 'Client / Site', 'Location', 'Verification'];
  const rows = shownAttendance.map(a => [
    a.userName || a.employeeName || a.userId,
    a.userRole || 'EMPLOYEE',
    a.department || '',
    a.date || String(a.checkInTime || '').slice(0, 10),
    time(a.checkInTime),
    time(a.checkOutTime),
    Number(a.workingHours || 0).toFixed(1),
    a.status || 'Recorded',
    a.isOnDuty ? `Yes (${a.onDutyStatus || 'Pending'})` : 'No',
    a.onDutyPurpose || '',
    a.clientName || '',
    a.location || '',
    a.verificationMethod || '—'
  ]);
  exportToCSV(`Company_Master_Attendance_${today}`, headers, rows);
  notify('Company attendance report downloaded.');
}

function downloadWorkUpdatesCSV() {
  const headers = ['Employee Name', 'Department', 'Work Date', 'Project', 'Completed Tasks & Summary', 'Hours Logged', 'Status', 'Blockers', 'Next Plan', 'Reviewing Admin', 'Admin Feedback'];
  const rows = shownReports.map(r => [
    r.employeeName,
    r.department || '',
    r.date,
    r.project,
    r.completed,
    r.hours,
    r.status,
    r.blockers || 'None',
    r.nextPlan,
    r.reviewedBy || '',
    r.feedback || ''
  ]);
  exportToCSV(`All_Employees_Work_Updates_${today}`, headers, rows);
  notify('All employees work updates downloaded.');
}

function downloadOrgsCSV() {
  const headers = ['Organization Name', 'Organization Code', 'Employees Count', 'Admins Count', 'Status'];
  const rows = shownOrgs.map(o => [o.name, o.code || o.id, o.employees || 0, o.admins || 0, o.status]);
  exportToCSV(`Organizations_Directory_${today}`, headers, rows);
  notify('Organizations directory downloaded.');
}

function downloadAdminsCSV() {
  const headers = ['Administrator Name', 'Email', 'Department', 'Team Size', 'Status', 'Last Login'];
  const rows = shownAdmins.map(a => [a.name, a.email, a.department || '—', a.teamSize ?? '—', a.status, a.lastLogin || '—']);
  exportToCSV(`Administrators_Directory_${today}`, headers, rows);
  notify('Administrators directory downloaded.');
}

function downloadUsersCSV() {
  const headers = ['User Name', 'Email', 'Role', 'Organization', 'Department', 'Team Lead', 'Status'];
  const rows = shownUsers.map(u => [u.name, u.email, u.role, u.organization || '—', u.department || '—', u.teamLead || '—', u.status]);
  exportToCSV(`Platform_Users_Directory_${today}`, headers, rows);
  notify('Platform users directory downloaded.');
}

function downloadAuditCSV() {
  const headers = ['Timestamp', 'Actor', 'Action', 'Target', 'Result'];
  const rows = shownAudit.map(a => [a.createdAt ? new Date(a.createdAt).toLocaleString('en-IN') : '—', a.actor, a.action, a.target, a.result || 'Recorded']);
  exportToCSV(`Platform_Audit_Logs_${today}`, headers, rows);
  notify('Audit logs report downloaded.');
}
</script>

<svelte:head>
  <title>{active} · TRS Work Updates Super Admin</title>
  <meta name="description" content="TRS Work Updates organization-wide administration, attendance, and work updates" />
</svelte:head>

<div class:dark class="app">
  {#if mobileOpen}
    <button class="scrim" aria-label="Close menu" onclick={() => mobileOpen = false}></button>
  {/if}

  <aside class:open={mobileOpen} class="sidebar">
    <a class="brand" href="/super-admin" aria-label="TRS Work Updates Super Admin">
      <span class="logo">
        <img src="/trs-logo.svg" alt="TRS Logo" class="brand-logo-img" />
      </span>
      <span class="brand-text">TRS <span>Work Updates</span></span>
    </a>
    <p class="nav-caption">ADMINISTRATION</p>
    <nav>
      {#each nav as n}
        <button class:active={active === n.name} class="nav-item" onclick={() => go(n.name)}>
          <svelte:component this={n.icon} size={18} />
          <span>{n.name}</span>
          {#if n.name === 'Attendance' && stats.todayOnDuty}
            <i>{stats.todayOnDuty} OD</i>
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
        <span class="avatar">SA</span>
        <span>
          <b>{currentUser.name || 'Super Administrator'}</b>
          <small>{currentUser.email || 'Full platform access'}</small>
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
        Platform <ChevronRight size={14} /><b>{active}</b>
      </div>
      <div class="top-actions">
        <button class="icon-button" aria-label="Toggle dark mode" onclick={() => dark = !dark}>
          {#if dark}<Sun size={17} />{:else}<Moon size={17} />{/if}
        </button>
        <button class="icon-button bell" aria-label="Notifications" onclick={() => notifications = !notifications}>
          <Bell size={17} />
        </button>
        {#if notifications}
          <div class="notice-pop">
            <b>Platform notifications</b>
            <p>{stats.todayOnDuty || 0} employee(s) currently on client/site On-Duty visits.</p>
            <button onclick={() => { notifications = false; go('Attendance'); }}>View attendance</button>
          </div>
        {/if}
      </div>
    </header>

    <div class="content">
      {#if error}
        <div class="error-banner" role="alert">
          <CircleAlert size={20} />
          <div>
            <b>Platform data is not connected</b>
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

      <!-- SECTION 1: OVERVIEW -->
      {:else if active === 'Overview'}
        <div class="welcome">
          <div>
            <div class="kicker"><i></i>{new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}</div>
            <h1>Platform overview <span>✦</span></h1>
            <p>Manage organizations, administrators, users, attendance, and work updates.</p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button class="outline" onclick={() => go('Attendance')}>
              <CalendarCheck size={15} /> Company Attendance
            </button>
            <button class="primary" onclick={() => { go('Administrators'); showAdminForm = true; }}>
              <UserPlus size={16} /> Create administrator
            </button>
          </div>
        </div>

        <section class="hero">
          <div class="hero-copy">
            <div class="hero-kicker"><i></i>SUPER ADMIN CONTROL CENTER</div>
            <h2>One unified view across your organization.</h2>
            <p>Monitor company-wide employee attendance (including client meetings & site visits), review all daily work updates, and manage access.</p>
            <div class="hero-actions">
              <button class="check-btn" onclick={() => go('Attendance')}>
                <CalendarCheck size={16} /> View All Attendance ({stats.todayPresent ?? 0} Present)
              </button>
              <button class="hero-link" onclick={() => go('Work Updates')}>
                All Work Updates <ChevronRight size={14} />
              </button>
            </div>
          </div>
          <div class="hero-art">
            <div class="orbit"></div>
            <div class="hero-center">
              <ShieldCheck size={31} />
              <b>{stats.organizations}</b>
              <small>ORGANIZATIONS</small>
            </div>
            <span class="chip chip-a"><Check size={13} /> Full visibility</span>
            <span class="chip chip-b"><Activity size={15} /> Live Attendance</span>
          </div>
        </section>

        <div class="stats">
          {#each [
            { label: 'Total employees', value: stats.employees, icon: Users, kind: 'violet', note: 'Across organizations' },
            { label: 'Administrators', value: stats.admins, icon: ShieldCheck, kind: 'blue', note: 'Team leads with clock-in' },
            { label: 'Present today', value: stats.todayPresent ?? attendance.filter(a => a.date === today && (a.checkInTime || a.isOnDuty)).length, icon: CalendarCheck, kind: 'mint', note: `${stats.todayOnDuty ?? attendance.filter(a => a.date === today && a.isOnDuty).length} on-duty visits` },
            { label: 'Active accounts', value: stats.activeUsers, icon: Activity, kind: 'peach', note: 'Currently enabled' }
          ] as c}
            <article class="stat">
              <div>
                <span>{c.label}</span>
                <i class={c.kind}><svelte:component this={c.icon} size={16} /></i>
              </div>
              <strong>{c.value.toLocaleString('en-IN')}</strong>
              <small>{c.note}</small>
            </article>
          {/each}
        </div>

        <div class="content-grid">
          <section class="panel">
            <div class="panel-head">
              <div>
                <h2>Today’s Attendance Snapshot</h2>
                <p>Employees and admins currently checked in or on client visits.</p>
              </div>
              <button class="text-button" onclick={() => go('Attendance')}>
                View all <ArrowRight size={14} />
              </button>
            </div>
            {#if !attendance.filter(a => a.date === today).length}
              <div class="empty compact">
                <span><CalendarCheck size={20} /></span>
                <b>No attendance recorded today yet</b>
                <p>Check-ins and approved On-Duty site visits will show here.</p>
              </div>
            {:else}
              <div class="org-list">
                {#each attendance.filter(a => a.date === today).slice(0, 5) as a}
                  <div class="org-row">
                    <span class="org-icon"><Users size={17} /></span>
                    <div class="org-info">
                      <b>{a.userName || a.employeeName || a.userId} · <small class="role-tag" style="font-size:8px;padding:2px 5px;">{a.userRole || 'EMPLOYEE'}</small></b>
                      <small>
                        {#if a.isOnDuty}
                          <span style="color:#b77832;font-weight:700;">On-Duty ({a.onDutyPurpose || 'Visit'})</span>: {a.clientName || 'Client Site'} ({a.location || 'Site'})
                        {:else}
                          In {time(a.checkInTime)} · Out {time(a.checkOutTime)} ({Number(a.workingHours || 0).toFixed(1)}h)
                        {/if}
                      </small>
                    </div>
                    <span class={`badge ${cls(a.isOnDuty ? (a.onDutyStatus === 'Approved' ? 'Approved' : 'On-Duty') : (a.status || 'Present'))}`}>
                      {a.isOnDuty ? `On-Duty (${a.onDutyStatus || 'Pending'})` : (a.status || 'Present')}
                    </span>
                  </div>
                {/each}
              </div>
            {/if}
          </section>

          <section class="panel">
            <div class="panel-head">
              <div>
                <h2>Recent Employee Work Updates</h2>
                <p>Daily task submissions from teams across the company.</p>
              </div>
              <button class="text-button" onclick={() => go('Work Updates')}>
                View all <ArrowRight size={14} />
              </button>
            </div>
            {#if !reports.length}
              <div class="empty compact">
                <span><ClipboardList size={22} /></span>
                <b>No work reports available</b>
                <p>Submissions will appear here when employees record daily tasks.</p>
              </div>
            {:else}
              <div class="audit-list">
                {#each reports.slice(0, 5) as r}
                  <div class="audit-row">
                    <span class="audit-icon"><ClipboardList size={15} /></span>
                    <div>
                      <b>{r.employeeName} · {r.project}</b>
                      <small>{r.completed.slice(0, 65)}… ({r.hours}h logged)</small>
                    </div>
                    <span class={`badge ${cls(r.status)}`}>{r.status}</span>
                  </div>
                {/each}
              </div>
            {/if}
          </section>
        </div>

      <!-- SECTION 2: ATTENDANCE (SUPER ADMIN MASTER ATTENDANCE) -->
      {:else if active === 'Attendance'}
        <div class="section-title">
          <div>
            <div class="kicker"><i></i>COMPANY-WIDE TIME & FIELD TRACKING</div>
            <h1>Master Attendance</h1>
            <p>Live visibility into employee and admin attendance, including client meetings and site visits.</p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button class="primary" onclick={downloadAttendanceCSV}>
              <Download size={15} /> Download Attendance Report (.csv)
            </button>
            <button class="outline" onclick={load}>
              <Activity size={15} /> Refresh
            </button>
          </div>
        </div>

        <div class="stats">
          {#each [
            { label: 'Total present today', value: attendance.filter(a => a.date === today && (a.checkInTime || a.isOnDuty)).length, icon: CalendarCheck, kind: 'mint', note: 'Employees & Admins' },
            { label: 'On-Duty (Client / Site)', value: attendance.filter(a => a.date === today && a.isOnDuty).length, icon: Briefcase, kind: 'peach', note: 'Out on client/site work' },
            { label: 'Checked In Now', value: attendance.filter(a => a.date === today && a.checkInTime && !a.checkOutTime && !a.isOnDuty).length, icon: Clock3, kind: 'violet', note: 'Active office check-ins' },
            { label: 'Completed check-out', value: attendance.filter(a => a.date === today && a.checkOutTime).length, icon: CheckCheck, kind: 'blue', note: 'Finished workday' }
          ] as c}
            <article class="stat">
              <div><span>{c.label}</span><i class={c.kind}><svelte:component this={c.icon} size={16} /></i></div>
              <strong>{c.value}</strong>
              <small>{c.note}</small>
            </article>
          {/each}
        </div>

        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>All Attendance Records</h2>
              <p>Filter by role, status, or search by person or site location.</p>
            </div>
            <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
              <select class="filter" bind:value={attendanceRoleFilter}>
                <option value="All">All Roles</option>
                <option value="EMPLOYEE">Employees Only</option>
                <option value="ADMIN">Admins Only</option>
              </select>
              <select class="filter" bind:value={attendanceStatusFilter}>
                <option value="All">All Statuses</option>
                <option value="On-Duty">On-Duty Visits Only</option>
                <option value="Checked In">Checked In</option>
                <option value="Checked Out">Checked Out</option>
                <option value="Present">Present</option>
              </select>
              <button class="outline" onclick={downloadAttendanceCSV}>
                <Download size={14} /> Export CSV
              </button>
            </div>
          </div>

          <div class="search" style="margin-bottom:15px;width:100%;">
            <Search size={16} />
            <input aria-label="Search attendance" bind:value={attendanceSearch} placeholder="Search by name, department, client, or site location…" />
            <small style="color:var(--muted);white-space:nowrap;">{shownAttendance.length} records</small>
          </div>

          {#if shownAttendance.length === 0}
            <div class="empty">
              <span><CalendarCheck size={22} /></span>
              <b>No matching attendance records</b>
              <p>No records found matching your filter criteria.</p>
            </div>
          {:else}
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Department</th>
                    <th>Date</th>
                    <th>Check In</th>
                    <th>Check Out</th>
                    <th>Hours</th>
                    <th>Type / Purpose</th>
                    <th>Client / Site Location</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {#each shownAttendance as a}
                    <tr>
                      <td>
                        <div class="person">
                          <span class="person-avatar">{initials(a.userName || a.employeeName || 'User')}</span>
                          <span>
                            <b>{a.userName || a.employeeName || a.userId}</b>
                            <small>{a.userId}</small>
                          </span>
                        </div>
                      </td>
                      <td>
                        <span class="role-tag" style="font-size:8px;">{a.userRole || 'EMPLOYEE'}</span>
                      </td>
                      <td>{a.department || '—'}</td>
                      <td><b>{a.date || String(a.checkInTime || '').slice(0, 10)}</b></td>
                      <td>{time(a.checkInTime)}</td>
                      <td>{time(a.checkOutTime)}</td>
                      <td>{Number(a.workingHours || 0).toFixed(1)}h</td>
                      <td>
                        {#if a.isOnDuty}
                          <span class="badge waiting" style="font-weight:700;">
                            <Briefcase size={12} style="display:inline;margin-right:3px;" />
                            {a.onDutyPurpose || 'Client Visit'}
                          </span>
                        {:else}
                          {a.verificationMethod || 'GPS (Office)'}
                        {/if}
                      </td>
                      <td>
                        {#if a.isOnDuty}
                          <div>
                            <b>{a.clientName || 'External Site'}</b>
                            <small style="display:block;color:var(--muted);">{a.location || 'Site Location'}</small>
                          </div>
                        {:else}
                          <span style="color:var(--muted);">Head Office / Station</span>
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

      <!-- SECTION 3: WORK UPDATES (ALL EMPLOYEES DAILY REPORTS) -->
      {:else if active === 'Work Updates'}
        <div class="section-title">
          <div>
            <div class="kicker"><i></i>COMPANY WORK ACTIVITY & REPORTING</div>
            <h1>All Employees Work Updates</h1>
            <p>Full visibility into daily work progress, blockers, logged hours, and admin approvals.</p>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;">
            <button class="primary" onclick={downloadWorkUpdatesCSV}>
              <Download size={15} /> Download All Work Updates (.csv)
            </button>
            <button class="outline" onclick={load}>
              <Activity size={15} /> Refresh
            </button>
          </div>
        </div>

        <div class="stats three">
          {#each [
            { label: 'Total work reports', n: reports.length, icon: ClipboardList },
            { label: 'Approved reports', n: reports.filter(r => r.status === 'Approved').length, icon: CheckCheck },
            { label: 'Awaiting admin review', n: reports.filter(r => r.status === 'Pending').length, icon: FileClock }
          ] as c}
            <article class="stat">
              <div><span>{c.label}</span><i class="violet"><svelte:component this={c.icon} size={16} /></i></div>
              <strong>{c.n}</strong>
            </article>
          {/each}
        </div>

        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>All Submitted Work Reports</h2>
              <p>View details, logged hours, employee next-day plans, and review feedback.</p>
            </div>
            <div style="display:flex;gap:10px;align-items:center;">
              <select class="filter" bind:value={workReportStatusFilter}>
                <option value="All">All Statuses</option>
                <option value="Approved">Approved</option>
                <option value="Pending">Pending Review</option>
                <option value="Changes requested">Changes Requested</option>
                <option value="Draft">Drafts</option>
              </select>
              <button class="outline" onclick={downloadWorkUpdatesCSV}>
                <Download size={14} /> Export CSV
              </button>
            </div>
          </div>

          <div class="search" style="margin-bottom:15px;width:100%;">
            <Search size={16} />
            <input aria-label="Search work updates" bind:value={workReportSearch} placeholder="Search by employee name, project, or task keywords…" />
            <small style="color:var(--muted);white-space:nowrap;">{shownReports.length} reports</small>
          </div>

          {#if shownReports.length === 0}
            <div class="empty">
              <span><ClipboardList size={22} /></span>
              <b>No matching work updates</b>
              <p>No reports matched your search or status filter.</p>
            </div>
          {:else}
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Department</th>
                    <th>Date</th>
                    <th>Project</th>
                    <th>Completed Work</th>
                    <th>Hours</th>
                    <th>Status</th>
                    <th>Reviewer & Feedback</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {#each shownReports as r}
                    <tr>
                      <td>
                        <div class="person">
                          <span class="person-avatar">{initials(r.employeeName)}</span>
                          <span>
                            <b>{r.employeeName}</b>
                            <small>{r.employeeId}</small>
                          </span>
                        </div>
                      </td>
                      <td>{r.department || '—'}</td>
                      <td><b>{r.date}</b></td>
                      <td><b>{r.project}</b></td>
                      <td style="max-width:280px;white-space:normal;line-height:1.4;">
                        {r.completed}
                      </td>
                      <td><b>{r.hours}h</b></td>
                      <td><span class={`badge ${cls(r.status)}`}>{r.status}</span></td>
                      <td style="max-width:220px;white-space:normal;line-height:1.4;">
                        {#if r.feedback}
                          <small><b>{r.reviewedBy || 'Admin'}:</b> {r.feedback}</small>
                        {:else}
                          <small style="color:var(--muted);">No feedback yet</small>
                        {/if}
                      </td>
                      <td>
                        <button class="table-action" onclick={() => viewingReport = r}>
                          Full View
                        </button>
                      </td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {/if}
        </section>

      <!-- SECTION 4: ORGANIZATIONS -->
      {:else if active === 'Organizations'}
        <div class="section-title">
          <div>
            <div class="kicker"><i></i>WORKSPACE DIRECTORY</div>
            <h1>Organizations</h1>
            <p>Create and manage company workspaces across TRS Work Updates.</p>
          </div>
          <div style="display:flex;gap:10px;">
            <button class="outline" onclick={downloadOrgsCSV}>
              <Download size={15} /> Download Orgs (.csv)
            </button>
            <button class="primary" onclick={() => showOrgForm = !showOrgForm}>
              <Plus size={16} /> Add organization
            </button>
          </div>
        </div>

        {#if showOrgForm}
          <section class="panel form-panel">
            <div class="panel-head">
              <div>
                <h2>Create organization</h2>
                <p>Each organization gets its own isolated company portal.</p>
              </div>
              <button class="icon-button" aria-label="Close form" onclick={() => showOrgForm = false}>
                <X size={17} />
              </button>
            </div>
            <form onsubmit={createOrg}>
              <div class="form-grid">
                <label>Organization name<input bind:value={orgForm.name} required maxlength="120" placeholder="e.g. Acme India" /></label>
                <label>Unique organization code<input bind:value={orgForm.code} required maxlength="30" placeholder="ACME-IN" /></label>
                <label>Status<select bind:value={orgForm.status}><option>Active</option><option>Inactive</option></select></label>
              </div>
              <div class="form-actions">
                <button type="button" class="outline" onclick={() => showOrgForm = false}>Cancel</button>
                <button class="primary" disabled={busy}>{busy ? 'Creating…' : 'Create organization'}</button>
              </div>
            </form>
          </section>
        {/if}

        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>Organization directory</h2>
              <p>{organizations.length} organizations managed by the platform.</p>
            </div>
            <div style="display:flex;gap:10px;align-items:center;">
              <div class="search">
                <Search size={16} />
                <input aria-label="Search organizations" bind:value={search} placeholder="Search organizations" />
              </div>
              <button class="outline" onclick={downloadOrgsCSV}>
                <Download size={14} /> Export CSV
              </button>
            </div>
          </div>
          {#if shownOrgs.length === 0}
            <div class="empty">
              <span><Building2 size={22} /></span>
              <b>No matching organizations</b>
              <p>Create an organization to get started.</p>
            </div>
          {:else}
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Organization</th>
                    <th>Employees</th>
                    <th>Admins</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {#each shownOrgs as o}
                    <tr>
                      <td>
                        <div class="person">
                          <span class="person-avatar org-avatar"><Building2 size={16} /></span>
                          <span><b>{o.name}</b><small>{o.code || o.id}</small></span>
                        </div>
                      </td>
                      <td>{o.employees || 0}</td>
                      <td>{o.admins || 0}</td>
                      <td><span class={`badge ${cls(o.status)}`}>{o.status}</span></td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {/if}
        </section>

      <!-- SECTION 5: ADMINISTRATORS -->
      {:else if active === 'Administrators'}
        <div class="section-title">
          <div>
            <div class="kicker"><i></i>PRIVILEGED ACCOUNT MANAGEMENT</div>
            <h1>Administrators</h1>
            <p>Create team administrators, control their access, and review team sizes.</p>
          </div>
          <div style="display:flex;gap:10px;">
            <button class="outline" onclick={downloadAdminsCSV}>
              <Download size={15} /> Download Admins (.csv)
            </button>
            <button class="primary" onclick={() => showAdminForm = !showAdminForm}>
              <UserPlus size={16} /> Create administrator
            </button>
          </div>
        </div>

        {#if showAdminForm}
          <section class="panel form-panel">
            <div class="panel-head">
              <div>
                <h2>Create administrator account</h2>
                <p>Issue an account with an automatically generated temporary password sent via email.</p>
              </div>
              <button class="icon-button" aria-label="Close form" onclick={() => showAdminForm = false}>
                <X size={17} />
              </button>
            </div>
            <form onsubmit={createAdmin}>
              <div class="form-grid">
                <label>Full name<input bind:value={adminForm.name} required maxlength="100" placeholder="Administrator name" /></label>
                <label>Company email<input type="email" bind:value={adminForm.email} required maxlength="254" placeholder="name@company.com" /></label>
                <label>Admin ID (Optional)<input bind:value={adminForm.employeeId} maxlength="32" placeholder="Auto-generated if blank (e.g. ADM-003)" /></label>
                <label>Organization
                  <select bind:value={adminForm.organizationId} required>
                    <option value="">Choose organization</option>
                    {#each organizations.filter(o => o.status === 'Active') as o}
                      <option value={o.id}>{o.name}</option>
                    {/each}
                  </select>
                </label>
                <label>Department<input bind:value={adminForm.department} maxlength="80" placeholder="e.g. Engineering" /></label>
                <label>Custom temporary password (Optional)<input type="password" bind:value={adminForm.temporaryPassword} minlength="12" autocomplete="new-password" placeholder="Leave blank to auto-generate" /></label>
              </div>
              <div class="security-note">
                <KeyRound size={16} />
                <span>A secure temporary password will be auto-generated and emailed to the administrator with sign-in instructions. First-login password change is strictly required.</span>
              </div>
              <div class="form-actions">
                <button type="button" class="outline" onclick={() => showAdminForm = false}>Cancel</button>
                <button class="primary" disabled={busy || organizations.filter(o => o.status === 'Active').length === 0}>
                  {busy ? 'Creating…' : 'Create administrator'}
                </button>
              </div>
            </form>
          </section>
        {/if}

        {#if adminCredentialsBanner}
          <div class="panel" style="margin-bottom: 20px; border-left: 4px solid var(--primary); padding: 18px 22px;">
            <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;">
              <div>
                <b style="font-size: 14.5px; color: var(--text);">Administrator Provisioned: {adminCredentialsBanner.name} ({adminCredentialsBanner.id})</b>
                <p style="margin: 4px 0 0; font-size: 13px; color: var(--muted);">{adminCredentialsBanner.message}</p>
                {#if adminCredentialsBanner.temporaryPassword}
                  <div style="margin-top: 10px; display: inline-flex; align-items: center; gap: 8px; background: var(--soft); padding: 6px 12px; border-radius: 8px; border: 1px solid var(--line);">
                    <small style="font-weight: 700; color: var(--muted); text-transform: uppercase;">Temporary Password:</small>
                    <code style="font-weight: 800; color: var(--primary); font-family: monospace; font-size: 14px;">{adminCredentialsBanner.temporaryPassword}</code>
                  </div>
                {/if}
              </div>
              <button class="icon-button" aria-label="Dismiss banner" onclick={() => adminCredentialsBanner = null}><X size={16} /></button>
            </div>
          </div>
        {/if}

        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>Administrator directory</h2>
              <p>Team leads who manage employee attendance, clock-in, and work reports.</p>
            </div>
            <div style="display:flex;gap:10px;align-items:center;">
              <div class="search">
                <Search size={16} />
                <input aria-label="Search administrators" bind:value={search} placeholder="Search admins" />
              </div>
              <button class="outline" onclick={downloadAdminsCSV}>
                <Download size={14} /> Export CSV
              </button>
            </div>
          </div>
          {#if shownAdmins.length === 0}
            <div class="empty">
              <span><ShieldCheck size={22} /></span>
              <b>No administrator records</b>
              <p>Create an administrator to manage team members.</p>
            </div>
          {:else}
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Administrator</th>
                    <th>Department</th>
                    <th>Team size</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {#each shownAdmins as a}
                    <tr>
                      <td>
                        <div class="person">
                          <span class="person-avatar">{initials(a.name)}</span>
                          <span><b>{a.name}</b><small>{a.email}</small></span>
                        </div>
                      </td>
                      <td>{a.department || '—'}</td>
                      <td>{a.teamSize ?? '—'}</td>
                      <td><span class={`badge ${cls(a.status)}`}>{a.status}</span></td>
                      <td style="display: flex; gap: 6px; flex-wrap: wrap;">
                        <button
                          class="table-action outline"
                          disabled={resendingAdminId === a.id}
                          onclick={() => resendAdminCredentials(a.id)}
                          title="Generate new temporary password and email to administrator"
                        >
                          {resendingAdminId === a.id ? 'Resending…' : 'Resend'}
                        </button>
                        {#if a.status === 'Active'}
                          <button class="table-action danger" disabled={busy} onclick={() => setAdminStatus(a, 'Suspended')}>
                            Suspend
                          </button>
                        {:else}
                          <button class="table-action" disabled={busy} onclick={() => setAdminStatus(a, 'Active')}>
                            Restore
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

      <!-- SECTION 6: ALL USERS -->
      {:else if active === 'All Users'}
        <div class="section-title">
          <div>
            <div class="kicker"><i></i>PLATFORM USER DIRECTORY</div>
            <h1>All Users</h1>
            <p>View user identity, organization membership, and role assignments.</p>
          </div>
          <div style="display:flex;gap:10px;">
            <button class="primary" onclick={downloadUsersCSV}>
              <Download size={15} /> Download Users (.csv)
            </button>
            <button class="outline" onclick={load}><Activity size={15} /> Refresh data</button>
          </div>
        </div>

        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>All platform accounts</h2>
              <p>Role and organization details across the enterprise.</p>
            </div>
            <div style="display:flex;gap:10px;align-items:center;">
              <div class="search">
                <Search size={16} />
                <input aria-label="Search users" bind:value={search} placeholder="Search users" />
              </div>
              <button class="outline" onclick={downloadUsersCSV}>
                <Download size={14} /> Export CSV
              </button>
            </div>
          </div>
          {#if shownUsers.length === 0}
            <div class="empty">
              <span><Users size={22} /></span>
              <b>No user records</b>
              <p>User accounts will appear here.</p>
            </div>
          {:else}
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Role</th>
                    <th>Organization</th>
                    <th>Department</th>
                    <th>Team Lead</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {#each shownUsers as u}
                    <tr>
                      <td>
                        <div class="person">
                          <span class="person-avatar">{initials(u.name || 'User')}</span>
                          <span><b>{u.name}</b><small>{u.email}</small></span>
                        </div>
                      </td>
                      <td><span class="role-tag">{u.role}</span></td>
                      <td>{u.organization || '—'}</td>
                      <td>{u.department || '—'}</td>
                      <td>{u.teamLead || '—'}</td>
                      <td><span class={`badge ${cls(u.status)}`}>{u.status}</span></td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {/if}
        </section>

      <!-- SECTION 7: AUDIT LOGS -->
      {:else if active === 'Audit Logs'}
        <div class="section-title">
          <div>
            <div class="kicker"><i></i>SECURITY AND ACCOUNTABILITY</div>
            <h1>Audit Logs</h1>
            <p>Review recorded privileged actions and account changes.</p>
          </div>
          <div style="display:flex;gap:10px;">
            <button class="primary" onclick={downloadAuditCSV}>
              <Download size={15} /> Download Audit Logs (.csv)
            </button>
            <button class="outline" onclick={load}><Activity size={15} /> Refresh logs</button>
          </div>
        </div>

        <section class="panel">
          <div class="panel-head">
            <div>
              <h2>Platform activity</h2>
              <p>Append-only audit trail generated by server events.</p>
            </div>
            <div style="display:flex;gap:10px;align-items:center;">
              <div class="search">
                <Search size={16} />
                <input aria-label="Search audit logs" bind:value={search} placeholder="Search activity" />
              </div>
              <button class="outline" onclick={downloadAuditCSV}>
                <Download size={14} /> Export CSV
              </button>
            </div>
          </div>
          {#if shownAudit.length === 0}
            <div class="empty">
              <span><ClipboardList size={22} /></span>
              <b>No audit events available</b>
              <p>Audit events will appear when backend activities occur.</p>
            </div>
          {:else}
            <div class="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Actor</th>
                    <th>Action</th>
                    <th>Target</th>
                    <th>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {#each shownAudit as a}
                    <tr>
                      <td>{a.createdAt ? new Date(a.createdAt).toLocaleString('en-IN') : '—'}</td>
                      <td>{a.actor}</td>
                      <td><b>{a.action}</b></td>
                      <td>{a.target}</td>
                      <td><span class={`badge ${cls(a.result || 'Recorded')}`}>{a.result || 'Recorded'}</span></td>
                    </tr>
                  {/each}
                </tbody>
              </table>
            </div>
          {/if}
        </section>
      {/if}
    </div>
  </main>

  <!-- MODAL: FULL VIEW OF WORK REPORT -->
  {#if viewingReport}
    <div class="modal-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) viewingReport = null; }}>
      <section class="review-modal" role="dialog" aria-modal="true" aria-label="Work Report Details">
        <div class="panel-head">
          <div>
            <h2>Work Report Details</h2>
            <p>{viewingReport.employeeName} · {viewingReport.project} · {viewingReport.date}</p>
          </div>
          <button class="icon-button" aria-label="Close" onclick={() => viewingReport = null}>
            <X size={17} />
          </button>
        </div>
        <div class="review-content">
          <div class="review-facts">
            <span><small>HOURS LOGGED</small><b>{viewingReport.hours}h</b></span>
            <span><small>STATUS</small><span class={`badge ${cls(viewingReport.status)}`}>{viewingReport.status}</span></span>
          </div>
          <b class="review-label">Completed Work & Deliverables</b>
          <p>{viewingReport.completed || 'No description.'}</p>
          <div style="background:var(--soft);padding:12px;border-radius:10px;margin:8px 0;font-size:11px;">
            <b>Next-Day Plan:</b>
            <p style="margin:4px 0 0;">{viewingReport.nextPlan || 'No plan noted.'}</p>
          </div>
          <div style="background:var(--soft);padding:12px;border-radius:10px;margin:8px 0;font-size:11px;">
            <b>Blockers / Challenges:</b>
            <p style="margin:4px 0 0;">{viewingReport.blockers || 'None.'}</p>
          </div>
          {#if viewingReport.feedback}
            <div style="background:#f0ebff;padding:12px;border-radius:10px;font-size:11px;color:var(--purple);">
              <b>Reviewing Admin ({viewingReport.reviewedBy || 'Admin'}) Feedback:</b>
              <p style="margin:4px 0 0;color:var(--text);">{viewingReport.feedback}</p>
            </div>
          {/if}
        </div>
        <div class="review-actions">
          <button class="primary" onclick={() => viewingReport = null}>Close</button>
        </div>
      </section>
    </div>
  {/if}

  <!-- VIEW / EDIT PROFILE MODAL -->
  {#if showProfileModal}
    <div class="modal-backdrop" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) showProfileModal = false; }}>
      <section class="review-modal" role="dialog" aria-modal="true" aria-label="Super Administrator Profile">
        <div class="panel-head">
          <div>
            <h2>Super Administrator Profile</h2>
            <p>Platform security and root administration account credentials.</p>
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
                <b>{currentUser.name || 'Super Administrator'}</b>
              </div>
              <div class="profile-detail-item">
                <small>Company Email</small>
                <b>{currentUser.email || 'rajesh.superadmin@trs-work-updates.local'}</b>
              </div>
              <div class="profile-detail-item">
                <small>Platform ID</small>
                <b>{currentUser.id || 'SA-001'}</b>
              </div>
              <div class="profile-detail-item">
                <small>Role</small>
                <b><span class="badge active">Super Administrator</span></b>
              </div>
              <div class="profile-detail-item">
                <small>Department</small>
                <b>{currentUser.department || 'Platform Security & Executive Management'}</b>
              </div>
              <div class="profile-detail-item">
                <small>Organization</small>
                <b>Taaynadu Raghavendra Servicess Private Limited</b>
              </div>
              <div class="profile-detail-item">
                <small>Account Status</small>
                <b><span class="badge good">Active</span></b>
              </div>
              <div class="profile-detail-item">
                <small>Phone Number</small>
                <b>{currentUser.phone || 'Not provided'}</b>
              </div>
            </div>
            <div class="review-actions" style="margin-top: 18px; display: flex; gap: 8px;">
              <button class="outline" onclick={() => showProfileModal = false}>Close</button>
              <button class="outline" onclick={() => { showProfileModal = false; openChangePasswordModal(); }}>
                Change Password
              </button>
              <button class="primary" onclick={() => { editName = currentUser.name || ''; editPhone = currentUser.phone || ''; isEditingProfile = true; }}>
                Edit Profile
              </button>
            </div>
          </div>
        {:else}
          <form onsubmit={handleSaveProfile} class="work-form">
            <div class="field">
              <label for="sa-edit-name">Full Name *</label>
              <input id="sa-edit-name" bind:value={editName} required maxlength="100" />
            </div>
            <div class="field">
              <label for="sa-edit-phone">Phone Number</label>
              <input id="sa-edit-phone" type="tel" bind:value={editPhone} placeholder="+91 9876543210" maxlength="32" />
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
            <p>Update your Super Administrator password. Must be at least 12 characters.</p>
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
            <label for="sa-old-pass">Old Password *</label>
            <div class="password-input-wrap">
              <input
                id="sa-old-pass"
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
            <label for="sa-new-pass">New Password (Min 12 characters) *</label>
            <div class="password-input-wrap">
              <input
                id="sa-new-pass"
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
            <label for="sa-confirm-pass">Confirm New Password *</label>
            <div class="password-input-wrap">
              <input
                id="sa-confirm-pass"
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
    <div class:toast-error={toastType === 'error'} class="toast" role="status">
      <span>{#if toastType === 'error'}<CircleAlert size={17} />{:else}<Check size={17} />{/if}</span>
      {toast}
      <button aria-label="Dismiss message" onclick={() => toast = ''}><X size={15} /></button>
    </div>
  {/if}
</div>

<style>
:global(*){box-sizing:border-box}:global(body){margin:0;font-family:'DM Sans',-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#f7f7f5;color:#26364b}:global(button),:global(input),:global(select){font:inherit}:global(button){cursor:pointer}
.app{--bg:#f7f7f5;--panel:#fff;--text:#26364b;--muted:#788292;--line:#eee5d4;--soft:#fff8eb;--purple:#d59a20;--purple2:#bd8617;min-height:100vh;background:radial-gradient(ellipse at 50% 12%,rgba(215,151,24,.08) 0%,transparent 60%),radial-gradient(circle at 85% 85%,rgba(191,133,15,.05) 0%,transparent 45%),var(--bg);color:var(--text);display:flex}.app.dark{--bg:#151d29;--panel:#1d2737;--text:#f2f5f9;--muted:#94a3b8;--line:#2d3c52;--soft:#282f3a;--purple:#e5a82e;--purple2:#f3be4c;color-scheme:dark}
.sidebar{width:254px;position:fixed;inset:0 auto 0 0;background:var(--panel);border-right:1px solid var(--line);padding:24px 16px 16px;display:flex;flex-direction:column;z-index:20;transition:transform .22s cubic-bezier(.16,1,.3,1);box-shadow:1px 0 10px rgba(0,0,0,.02)}
.brand{display:flex;align-items:center;gap:12px;text-decoration:none;color:var(--text);font-family:'Manrope',-apple-system,BlinkMacSystemFont,sans-serif;padding:0 6px 24px}
.logo{width:44px;height:44px;border-radius:50%;background:#ffffff;border:2.5px solid #d59a20;box-shadow:0 3px 12px rgba(180,126,16,.16);display:flex;align-items:center;justify-content:center;overflow:hidden;padding:4px;flex-shrink:0;transition:transform .2s ease,box-shadow .2s ease}
.brand:hover .logo{transform:scale(1.05);box-shadow:0 4px 16px rgba(180,126,16,.25)}
.brand-logo-img{width:100%;height:100%;object-fit:contain;display:block}
.brand-text{display:flex;flex-direction:column;line-height:1.15;font-weight:800;font-size:15px;letter-spacing:-.4px;color:#26364b}
.brand-text span{font-size:10.5px;font-weight:750;color:#d59a20;letter-spacing:.3px;text-transform:uppercase}
.workspace-label,.nav-caption{font-size:9.5px;font-weight:800;letter-spacing:1.2px;color:var(--muted);padding:0 8px;margin:0 0 10px;text-transform:uppercase}
.workspace{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:#fcfbfa;margin-bottom:22px;box-shadow:0 2px 4px rgba(40,30,15,.02)}
.workspace>span{display:grid;place-items:center;width:32px;height:32px;border-radius:9px;background:var(--soft);color:#b47913;border:1px solid #f6deb4}
.workspace div{display:flex;flex:1;flex-direction:column;gap:2px}
.workspace b{font-size:11px;font-weight:750}
.workspace small,.side-user small{font-size:9.5px;color:var(--muted)}
.workspace>svg{color:var(--muted)}
.nav-caption{margin-top:22px;margin-bottom:9px}
nav{display:grid;gap:4px}
.nav-item{height:42px;border:0;background:transparent;color:#5d6778;display:flex;align-items:center;gap:12px;padding:0 12px;border-radius:10px;text-align:left;font-size:12px;font-weight:600;transition:all .16s ease}
.nav-item:hover{background:#f9f7f2;color:var(--text)}
.nav-item.active{background:#fff8eb;color:#b47913;font-weight:750;border-left:3.5px solid #d59a20}
.nav-item.logout{margin-top:14px;color:#8c424a}
.nav-item.logout:hover{background:#fff0f1;color:#a92e3e}
.side-bottom{margin-top:auto}
.help-card{background:linear-gradient(145deg,#fffcf6,#fff8eb);border:1px solid #f2e2c2;border-radius:14px;padding:15px;margin-bottom:14px;box-shadow:0 4px 12px rgba(180,126,16,.05)}
.help-icon{width:28px;height:28px;border-radius:9px;background:#fff1d4;color:#b47913;display:grid;place-items:center;font-size:12px;font-weight:800;border:1px solid #fedda0;margin-bottom:10px}
.help-card b{font-size:11.5px;color:var(--text)}
.help-card p{font-size:10.5px;line-height:1.5;color:var(--muted);margin:5px 0 10px}
.help-card button,.text-button{border:0;background:transparent;color:#b47913;font-size:10.5px;font-weight:750;display:flex;align-items:center;gap:5px;padding:0}
.help-card button:hover,.text-button:hover{color:#8e5c06;text-decoration:underline}
.side-user{border:0;border-top:1px solid var(--line);background:transparent;width:100%;padding:14px 4px 0;display:flex;align-items:center;gap:10px;text-align:left;color:var(--text)}
.avatar{width:34px;height:34px;border-radius:10px;background:#fff4df;color:#b47913;border:1.5px solid #fedca0;display:grid;place-items:center;font-size:11px;font-weight:800}
.side-user>span:nth-child(2){display:grid;gap:3px}
.side-user b{font-size:11px}
.main{width:calc(100% - 254px);margin-left:254px;min-width:0}
.topbar{height:68px;background:var(--panel);border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;padding:0 36px;position:sticky;top:0;z-index:10;box-shadow:0 1px 4px rgba(0,0,0,.02)}
.crumb{display:flex;align-items:center;gap:9px;font-size:11.5px;color:var(--muted)}
.crumb b{color:var(--text);font-weight:750}
.top-actions{display:flex;align-items:center;gap:11px;position:relative}
.icon-button{width:36px;height:36px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:var(--muted);display:grid;place-items:center;transition:all .15s}
.icon-button:hover{color:#b47913;background:#fff8eb;border-color:#f3deb3}
.role-pill{display:flex;align-items:center;gap:6px;padding:8px 12px;border-radius:9px;background:#fff8eb;color:#b47913;border:1px solid #f6deb4;font-size:10px;font-weight:750}
.content{max-width:1500px;margin:0 auto;padding:32px 36px 40px}
.welcome,.section-title{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-bottom:24px}
.kicker{display:flex;align-items:center;gap:8px;font-size:9.5px;font-weight:800;letter-spacing:1.2px;color:var(--muted);text-transform:uppercase}
.kicker i,.hero-kicker i{width:6px;height:6px;border-radius:50%;background:#39bd85}
h1{font-family:'Manrope',-apple-system,BlinkMacSystemFont,sans-serif;font-size:26px;letter-spacing:-.9px;margin:8px 0 6px;line-height:1.2;font-weight:800}
h1 span{font-size:19px;color:#d59a20}
.welcome p,.section-title p{font-size:12px;color:var(--muted);margin:0;line-height:1.6}
.primary,.outline,.check-btn{border-radius:12px;padding:11px 18px;display:inline-flex;align-items:center;justify-content:center;gap:8px;font-size:11px;font-weight:750;white-space:nowrap;transition:all .16s ease}
.primary{border:0;background:linear-gradient(100deg,#e87800 0%,#d99500 100%);color:white;box-shadow:0 6px 18px rgba(213,139,0,.25)}
.primary:hover{transform:translateY(-1px);box-shadow:0 8px 24px rgba(213,139,0,.32);filter:brightness(1.04)}
.primary:disabled{opacity:.65;cursor:wait}
.outline{border:1px solid var(--line);background:var(--panel);color:#434c5b}
.outline:hover{border-color:#d59a20;color:#b47913;background:#fffdf9;box-shadow:0 2px 8px rgba(180,126,16,.08)}
.hero{border-radius:18px;background:linear-gradient(120deg,#1c2738 0%,#26364b 55%,#344863 100%);color:#fff;padding:28px 32px;display:flex;align-items:center;justify-content:space-between;min-height:230px;overflow:hidden;position:relative;margin-bottom:22px;border:1px solid #37465b;box-shadow:0 12px 32px rgba(38,54,75,.16)}
.hero::before{content:"";position:absolute;inset:0 0 auto;height:4px;background:linear-gradient(90deg,#d59a20,#e6b544,#d59a20)}
.hero-copy{max-width:520px;position:relative;z-index:2}
.hero-kicker{display:flex;align-items:center;gap:8px;font-size:9.5px;letter-spacing:1.3px;font-weight:800;color:#f7d88e;text-transform:uppercase}
.hero-kicker i{background:#52d294;box-shadow:0 0 0 4px rgba(82,210,148,.2)}
.hero h2{font-family:'Manrope',-apple-system,BlinkMacSystemFont,sans-serif;font-size:25px;letter-spacing:-.7px;line-height:1.2;max-width:400px;margin:14px 0 8px;font-weight:800;color:#fff}
.hero p{font-size:11.5px;line-height:1.7;color:#d1d8e3;max-width:440px;margin:0}
.hero-actions{display:flex;align-items:center;gap:16px;margin-top:22px}
.check-btn{background:linear-gradient(100deg,#e87800 0%,#d99500 100%);color:#fff;border:0;box-shadow:0 6px 18px rgba(213,139,0,.35)}
.check-btn:hover{transform:translateY(-1px);box-shadow:0 8px 24px rgba(213,139,0,.42);filter:brightness(1.04)}
.hero-link{background:transparent;border:0;color:#f7d88e;display:flex;align-items:center;gap:5px;font-size:11px;font-weight:750;transition:color .15s}
.hero-link:hover{color:#fff;text-decoration:underline}
.hero-art{position:relative;width:260px;height:165px;flex-shrink:0;display:grid;place-items:center}
.orbit{position:absolute;width:154px;height:154px;border:1px solid rgba(255,255,255,.15);border-radius:50%;box-shadow:0 0 0 23px rgba(255,255,255,.03),0 0 0 48px rgba(255,255,255,.02)}
.hero-center{width:111px;height:111px;border-radius:29px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.3);backdrop-filter:blur(7px);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:4px;position:relative}
.hero-center b{font-size:25px}
.hero-center small{font-size:7.5px;letter-spacing:1px;color:#f7d88e}
.chip{position:absolute;border:1px solid rgba(255,255,255,.35);background:#ffffff;color:#26364b;border-radius:10px;padding:8px 12px;display:flex;align-items:center;gap:6px;font-size:8.5px;font-weight:750;white-space:nowrap;box-shadow:0 8px 24px rgba(20,30,45,.2)}
.chip-a{top:8px;left:-6px}
.chip-b{right:-10px;bottom:10px;color:#b47913}
.stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:15px;margin-bottom:22px}
.stats.three{grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:18px}
.stat{background:var(--panel);border:1px solid var(--line);border-radius:15px;padding:17px 18px;min-width:0;box-shadow:0 2px 4px rgba(0,0,0,.02),0 10px 24px -6px rgba(80,60,20,.04);transition:transform .18s ease,box-shadow .18s ease}
.stat:hover{transform:translateY(-2px);box-shadow:0 4px 14px rgba(80,60,20,.08)}
.stat>div{display:flex;align-items:center;justify-content:space-between;gap:8px}
.stat>div>span{font-size:11px;color:var(--muted);font-weight:650}
.stat i{width:32px;height:32px;border-radius:10px;display:grid;place-items:center;font-style:normal}
.violet{background:#fff4df;color:#b47913;border:1px solid #fedfa7}
.blue{background:#ebf3ff;color:#2864b8;border:1px solid #c9dfff}
.mint{background:#e8f8f0;color:#237648;border:1px solid #d4f1df}
.peach{background:#fff0e6;color:#cf8958;border:1px solid #fed2bd}
.stat strong{display:block;font-family:'Manrope',-apple-system,BlinkMacSystemFont,sans-serif;font-size:26px;font-weight:800;letter-spacing:-.8px;margin-top:10px;color:var(--text)}
.stat small{font-size:10px;color:var(--muted);display:block;margin-top:4px}
.content-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.panel{background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:22px;min-width:0;margin-bottom:18px;box-shadow:0 4px 6px -1px rgba(0,0,0,.02),0 14px 30px -8px rgba(80,60,20,.05)}
.panel-head{display:flex;align-items:center;justify-content:space-between;gap:15px;margin-bottom:18px}
.panel-head h2{font-family:'Manrope',-apple-system,BlinkMacSystemFont,sans-serif;font-size:15px;margin:0 0 5px;letter-spacing:-.3px;font-weight:800}
.panel-head p{font-size:11px;color:var(--muted);margin:0;line-height:1.5}
.org-list,.audit-list{display:grid}
.org-row,.audit-row{display:flex;align-items:center;gap:12px;padding:13px 0;border-bottom:1px solid var(--line)}
.org-row:last-child,.audit-row:last-child{border-bottom:0}
.org-icon,.audit-icon{width:36px;height:36px;display:grid;place-items:center;border-radius:10px;background:#fff4df;color:#b47913;border:1px solid #fedfa7;flex-shrink:0}
.org-info{flex:1;min-width:0;display:grid;gap:3px}
.org-info b,.audit-row b{font-size:11.5px}
.org-info small,.audit-row small{font-size:9.5px;color:var(--muted)}
.audit-row>div{display:grid;gap:3px;flex:1;min-width:0}
.audit-row time{font-size:9.5px;color:var(--muted);max-width:110px;text-align:right}
.badge{display:inline-flex;align-items:center;border-radius:7px;padding:5px 9px;font-size:9.5px;font-weight:750;white-space:nowrap}
.good{background:#effaf3;border:1px solid #d4f1df;color:#237648}
.waiting{background:#fff8eb;border:1px solid #fae6be;color:#b47913}
.attention{background:#fff0f1;border:1px solid #f9d5d8;color:#a92e3e}
.neutral{background:#f7f7f5;border:1px solid #eee5d4;color:#6f7785}
.empty{padding:36px 16px;text-align:center;display:flex;align-items:center;flex-direction:column}
.empty.compact{padding:22px 12px}
.empty>span{width:48px;height:48px;display:grid;place-items:center;border-radius:14px;background:#fff4df;color:#b47913;border:1px solid #fedfa7;margin-bottom:14px}
.empty b{font-size:12px}
.empty p{font-size:10.5px;line-height:1.6;color:var(--muted);max-width:300px;margin:7px 0 14px}
.search{display:flex;align-items:center;gap:9px;border:1.5px solid var(--line);border-radius:10px;padding:0 12px;color:var(--muted);height:38px;min-width:200px;background:#fbfbfa;transition:border-color .16s,box-shadow .16s,background-color .16s}
.search:focus-within{border-color:#d59a20;background:#ffffff;box-shadow:0 0 0 4px rgba(213,154,32,.13)}
.search input{border:0;outline:0;background:transparent;color:var(--text);width:100%;font-size:11px;min-width:0}
.table-wrap{width:100%;overflow-x:auto}
table{width:100%;border-collapse:collapse;white-space:nowrap}
th{text-align:left;font-size:9.5px;letter-spacing:.7px;text-transform:uppercase;color:#6a7382;font-weight:800;padding:13px 12px;border-bottom:1px solid var(--line);background:#faf8f5}
td{font-size:11px;padding:14px 12px;border-bottom:1px solid var(--line);color:#3b4453}
tbody tr:hover{background:#fcfbf9}
tbody tr:last-child td{border-bottom:0}
.person{display:flex;align-items:center;gap:10px}
.person-avatar{width:36px;height:36px;display:grid;place-items:center;border-radius:11px;background:#fff4df;color:#b47913;border:1px solid #fedfa7;font-size:11px;font-weight:800;flex-shrink:0}
.org-avatar{background:#effaf3;color:#237648;border:1px solid #d4f1df}
.person>span:last-child{display:grid;gap:3px}
.person b{font-size:11px}
.person small{font-size:9.5px;color:var(--muted)}
.table-action{border:1px solid #fedfa7;background:#fff8eb;color:#b47913;border-radius:8px;padding:7px 11px;font-size:10px;font-weight:750;transition:all .15s}
.table-action:hover{background:#fff2d7;color:#8c5a08}
.table-action.danger{background:#fff0f1;border-color:#f9d5d8;color:#a92e3e}
.table-action.danger:hover{background:#ffe3e6}
.table-action:disabled{opacity:.5}
.role-tag{font-size:9.5px;font-weight:800;background:#fff8eb;color:#b47913;padding:5px 9px;border-radius:7px;border:1px solid #f6deb4}
.form-panel{border-color:#fae6be}
.form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}
.form-grid label{display:grid;gap:7px;font-size:11px;color:#343a45;font-weight:750;text-transform:uppercase;letter-spacing:.3px}
.form-grid input,.form-grid select{height:42px;border:1.5px solid #dedfe3;border-radius:11px;background:#fbfbfa;color:var(--text);padding:0 12px;outline:0;font-size:11.5px;width:100%;transition:border-color .16s,box-shadow .16s,background-color .16s}
.form-grid input:focus,.form-grid select:focus{border-color:#d59a20;background:#ffffff;box-shadow:0 0 0 4px rgba(213,154,32,.13)}
.form-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:20px}
.security-note{display:flex;align-items:flex-start;gap:9px;background:#fff8eb;border:1px solid #f6deb4;border-radius:10px;padding:12px;margin-top:16px;color:#9d640d;font-size:10.5px;line-height:1.6}
.security-note svg{flex-shrink:0;color:#d59a20}
.error-banner{display:flex;align-items:center;gap:12px;padding:14px 17px;border:1px solid #ffd8d4;background:#fff3f1;color:#8e3830;border-radius:12px;margin-bottom:20px}
.error-banner>svg{flex-shrink:0}
.error-banner>div{flex:1}
.error-banner b{font-size:12px}
.error-banner p{display:block;font-size:10.5px;margin:4px 0 0;line-height:1.5}
.error-banner button{display:flex;align-items:center;gap:4px;border:0;background:transparent;color:#8e3830;font-size:10px;font-weight:800}
.notice-pop{position:absolute;right:95px;top:43px;background:var(--panel);border:1px solid var(--line);box-shadow:0 14px 40px rgba(50,40,20,.12);border-radius:14px;padding:16px;width:240px;z-index:30}
.notice-pop b{font-size:12px}
.notice-pop p{font-size:10px;line-height:1.6;color:var(--muted);margin:6px 0 12px}
.notice-pop button{border:0;background:#fff8eb;color:#b47913;border:1px solid #f6deb4;border-radius:8px;padding:8px 12px;font-size:10px;font-weight:750;width:100%}
.toast{position:fixed;bottom:22px;right:22px;z-index:150;background:#1f2a3a;color:white;border-radius:12px;border:1px solid #36485e;padding:13px 16px;display:flex;align-items:center;gap:10px;box-shadow:0 14px 35px rgba(25,35,50,.25);font-size:11.5px;max-width:min(450px,calc(100vw - 30px))}
.toast>span{color:#52d294;display:flex}
.toast button{border:0;background:transparent;color:#d1d8e3;display:flex}
.toast-error{background:#9f332c}
.toast-error>span{color:white}
.mobile-menu,.scrim{display:none}
.sk-title,.sk-sub,.sk-grid>div,.sk-wide{background:linear-gradient(90deg,var(--line),#faf8f4,var(--line));background-size:200% 100%;animation:shine 1.3s infinite;border-radius:10px}
.sk-title{height:28px;width:260px;margin:10px 0}
.sk-sub{height:14px;width:390px;max-width:80%;margin-bottom:25px}
.sk-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
.sk-grid>div{height:115px}
.sk-wide{height:280px;margin-top:18px}
@keyframes shine{to{background-position:-200% 0}}
@media(max-width:1100px){.sidebar{width:230px}.main{width:calc(100% - 230px);margin-left:230px}.content{padding:25px 22px}.topbar{padding:0 22px}.stats{grid-template-columns:repeat(2,minmax(0,1fr))}.hero-art{width:200px}.hero h2{font-size:22px}}
@media(max-width:760px){.sidebar{transform:translateX(-105%);width:270px;box-shadow:0 0 30px rgba(0,0,0,.08)}.sidebar.open{transform:translateX(0)}.scrim{display:block;position:fixed;inset:0;background:rgba(25,35,50,.55);border:0;z-index:19}.main{width:100%;margin-left:0}.topbar{height:60px;padding:0 15px}.mobile-menu{display:grid;place-items:center;border:1px solid var(--line);background:var(--panel);color:var(--text);width:34px;height:34px;border-radius:9px}.crumb{margin-right:auto;margin-left:10px}.top-actions{gap:7px}.role-pill{font-size:0;padding:8px}.content{padding:23px 15px 40px}.welcome,.section-title{align-items:flex-start;flex-direction:column}.welcome>.primary,.section-title>.primary,.section-title>.outline{align-self:stretch}.welcome h1,.section-title h1{font-size:24px}.hero{padding:22px;min-height:unset}.hero-art{display:none}.hero h2{font-size:22px}.content-grid{grid-template-columns:1fr}.panel{padding:18px}.panel-head{align-items:flex-start;flex-wrap:wrap}.search{min-width:100%}.form-grid{grid-template-columns:1fr}.error-banner{align-items:flex-start;flex-wrap:wrap}.error-banner>div{min-width:calc(100% - 40px)}.error-banner button{margin-left:31px}.toast{right:12px;bottom:12px;left:12px}.sk-grid{grid-template-columns:repeat(2,1fr)}}
</style>
