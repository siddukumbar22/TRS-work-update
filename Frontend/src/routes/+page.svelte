<script lang="ts">
  import { goto } from '$app/navigation';

  const demoMode = import.meta.env.DEV;
  let email = $state(demoMode ? 'demo@trs-work-updates.local' : '');
  let password = $state('');
  let demoRole = $state('EMPLOYEE');
  let showPassword = $state(false);
  let rememberMe = $state(true);
  let loading = $state(false);
  let errorMessage = $state('');
  let successMessage = $state('');
  let emailError = $state('');
  let passwordError = $state('');

  function validate() {
    emailError = '';
    passwordError = '';
    errorMessage = '';
    successMessage = '';

    const normalizedEmail = email.trim();
    if (!normalizedEmail) emailError = 'Enter your company email address.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) emailError = 'Enter a valid email address.';
    if (!password) passwordError = 'Enter your password.';
    return !emailError && !passwordError;
  }

  async function signIn(event: SubmitEvent) {
    event.preventDefault();
    if (!validate()) return;

    loading = true;
    errorMessage = '';
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          rememberMe,
          ...(demoMode ? { role: demoRole } : {})
        })
      });
      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (response.status === 401) errorMessage = result.message ?? 'Email or password is incorrect.';
        else if (response.status === 403) errorMessage = result.message ?? 'Your account is inactive or your temporary password has expired.';
        else errorMessage = result.message ?? 'We couldn’t sign you in. Please try again.';
        return;
      }

      if (result.mustChangePassword) {
        await goto('/change-password');
        return;
      }

      const destinations: Record<string, string> = {
        SUPER_ADMIN: '/super-admin',
        ADMIN: '/admin',
        EMPLOYEE: '/employee'
      };
      const destination = destinations[result.user?.role];
      if (!destination) {
        errorMessage = 'Your account role is not configured. Please contact your administrator.';
        return;
      }
      successMessage = 'Signed in successfully. Redirecting…';
      await goto(destination);
    } catch {
      errorMessage = 'Unable to connect. Check your connection and try again.';
    } finally {
      loading = false;
    }
  }
</script>

<svelte:head>
  <title>Sign in · TRS Work Updates</title>
</svelte:head>

<main class="page-shell">
  <section class="login-card" aria-label="TRS Work Updates sign in">
    <div class="card-header">
      <div class="welcome-icon" aria-hidden="true">
        <img src="/trs-logo.svg" alt="TRS Logo" class="welcome-logo-img" />
      </div>
      <p class="form-kicker">Taaynadu Raghavendra servicess private limited</p>
      <h1>Taaynadu Raghavendra Servicess Private Limited</h1>

      <p class="form-kicker">WELCOME BACK</p>
      <h2>TRS Work Updates</h2>
      <p class="form-subtitle">Use the company credentials provided by your administrator.</p>

    </div>

    {#if errorMessage}
      <div class="notice notice-error" role="alert">
        <span class="notice-symbol">!</span>
        <span>{errorMessage}</span>
      </div>
    {/if}
    {#if successMessage}
      <div class="notice notice-success" role="status">
        <span class="notice-symbol">✓</span>
        <span>{successMessage}</span>
      </div>
    {/if}

    <form onsubmit={signIn} novalidate class="login-form">
      <div class="field-group">
        <label for="email">Company email</label>
        <div class="input-wrap" class:field-invalid={emailError}>
          
          <input
            id="email"
            type="email"
            bind:value={email}
            autocomplete="username"
            placeholder="you@company.com"
            aria-invalid={!!emailError}
            aria-describedby={emailError ? 'email-error' : undefined}
            oninput={() => emailError = ''}
          />
        </div>
        {#if emailError}<p id="email-error" class="field-error">{emailError}</p>{/if}
      </div>

      <div class="field-group">
        <label for="password">Password</label>
        <div class="input-wrap" class:field-invalid={passwordError}>
          <input
            id="password"
            type={showPassword ? 'text' : 'password'}
            bind:value={password}
            autocomplete="current-password"
            placeholder="Enter your password"
            aria-invalid={!!passwordError}
            aria-describedby={passwordError ? 'password-error' : undefined}
            oninput={() => passwordError = ''}
          />
          <button
            class="password-toggle"
            type="button"
            onclick={() => showPassword = !showPassword}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {#if showPassword}
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7M9.9 5.2A10.8 10.8 0 0112 5c5.2 0 8.5 5 8.5 7s-1.1 3.5-2.7 4.8M6.2 6.3C3.8 7.8 2.5 10.2 2.5 12c0 2 3.3 7 9.5 7 1.1 0 2.1-.2 3-.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
            {:else}
              <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M2.5 12s3.3-7 9.5-7 9.5 7 9.5 7-3.3 7-9.5 7-9.5-7z" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.6"/></svg>
            {/if}
          </button>
        </div>
        {#if passwordError}<p id="password-error" class="field-error">{passwordError}</p>{/if}
        <div class="forgot-row">
          <a class="text-link" href="/forgot-password">Forgot password?</a>
        </div>
      </div>

      {#if demoMode}
        <div class="field-group">
          <label for="demo-role">role</label>
          <div class="input-wrap select-wrap">
            <select id="demo-role" bind:value={demoRole}>
              <option value="EMPLOYEE">Employee</option>
              <option value="ADMIN">Admin</option>
              <option value="SUPER_ADMIN">Super Admin</option>
            </select>
          </div>
        </div>
      {/if}

      <div class="remember-container">
        <label class="remember-row">
          <input type="checkbox" bind:checked={rememberMe} />
          <span class="custom-check" aria-hidden="true">
            <svg viewBox="0 0 16 16" fill="none"><path d="M3 8l3.2 3.2L13 4.5" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </span>
          <span>Remember me</span>
        </label>
      </div>

      <button class="submit-button" type="submit" disabled={loading}>
        {#if loading}
          <span class="spinner" aria-hidden="true"></span><span>Signing you in…</span>
        {:else}
          <span>Sign in</span>
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12h14m-6-6l6 6-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
        {/if}
      </button>
    </form>

    <div class="card-footer-info">
      <div class="secure-note">
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3.5l7 3v5.1c0 4.4-3 7.6-7 9.4-4-1.8-7-5-7-9.4V6.5l7-3z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M9 12l2 2 4-4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>
        <span>Your account is protected with secure sign-in.</span>
      </div>
      <div class="form-footer">
        <span>Work better, together.</span>
        <span class="footer-separator" aria-hidden="true">·</span>
        <a href="/privacy">Privacy &amp; security</a>
      </div>
    </div>
  </section>
</main>

<style>
.page-shell {
    min-height: 100vh;
    width: 100%;
    padding: 28px 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: radial-gradient(ellipse at 50% 12%, rgba(215, 151, 24, 0.08) 0%, transparent 60%),
                radial-gradient(circle at 85% 85%, rgba(191, 133, 15, 0.05) 0%, transparent 45%),
                #f7f7f5;
    box-sizing: border-box;
  }

  .login-card {
    width: 100%;
    max-width: 570px;
    height: auto;
    background: #ffffff;
    border: 1px solid #eee5d4;
    border-radius: 28px;
    padding: 42px 42px 34px;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.03),
                0 20px 40px -8px rgba(100, 75, 25, 0.10),
                0 0 0 1px rgba(238, 229, 212, 0.35);
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    box-sizing: border-box;
    animation: appear 0.45s cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  .card-header {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    width: 100%;
  }

  .welcome-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 88px;
    height: 88px;
    border-radius: 50%;
    background: #ffffff;
    margin: 0 auto 22px;
    border: 3px solid #d59a20;
    box-shadow: 0 4px 14px rgba(180, 126, 16, 0.12);
    overflow: hidden;
    padding: 6px;
  }

  .welcome-logo-img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
  }

  .form-kicker {
    font-size: 1px;
    font-weight: 800;
    letter-spacing: 1.8px;
    color: #26364b;
    margin: 0 0 7px;
    text-transform: uppercase;
    text-align: center;
  }

  .card-header h1 {
    font-family: 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 20px;
    font-weight: 800;
    color: #26364b;
    letter-spacing: -0.6px;
    margin: 0 0 7px;
    text-align: center;
    line-height: 1.25;
  }

  .card-header h2 {
    font-family: 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 23px;
    font-weight: 800;
    color: #26364b;
    letter-spacing: -0.6px;
    margin: 0 0 7px;
    text-align: center;
    line-height: 1.25;
  }

  .form-subtitle {
    font-size: 13px;
    line-height: 1.5;
    color: #858b95;
    margin: 0 0 20px;
    text-align: center;
    max-width: 320px;
  }
  .notice {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    width: 100%;
    padding: 10px 14px;
    border-radius: 10px;
    font-size: 12px;
    line-height: 1.4;
    margin-bottom: 18px;
    text-align: center;
    font-weight: 500;
    box-sizing: border-box;
  }

  .notice-symbol {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 18px;
    height: 18px;
    border-radius: 50%;
    font-size: 11px;
    font-weight: 800;
  }

  .notice-error {
    background: #fff0f1;
    border: 1px solid #f9d5d8;
    color: #a92e3e;
  }

  .notice-error .notice-symbol {
    background: #f8cfd3;
    color: #a92e3e;
  }

  .notice-success {
    background: #effaf3;
    border: 1px solid #d4f1df;
    color: #237648;
  }

  .notice-success .notice-symbol {
    background: #d4f2df;
    color: #237648;
  }

  .login-form {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .field-group {
    width: 100%;
    margin-bottom: 16px;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .field-group label {
    display: block;
    font-size: 12px;
    font-weight: 700;
    color: #3b3552;
    margin-bottom: 7px;
    text-align: left;
    width: 100%;
  }

  .input-wrap {
    position: relative;
    width: 100%;
    height: 48px;
    display: flex;
    align-items: center;
    border: 1.5px solid #dedfe3;
    border-radius: 14px;
    background: #fbfbfa;
    transition: border-color 0.18s, box-shadow 0.18s, background-color 0.18s;
    box-sizing: border-box;
  }

  .input-wrap:focus-within {
    border-color: #d59a20;
    background: #ffffff;
    box-shadow: 0 0 0 4px rgba(213, 154, 32, 0.13);
  }

  .input-wrap.field-invalid {
    border-color: #df5867;
    background: #fffbfa;
    box-shadow: 0 0 0 4px rgba(223, 88, 103, 0.1);
  }

  .field-icon {
    position: absolute;
    left: 15px;
    top: 50%;
    transform: translateY(-50%);
    width: 18px;
    height: 18px;
    color: #9a94ab;
    pointer-events: none;
    transition: color 0.18s;
  }

  .input-wrap:focus-within .field-icon {
    color: #c28a18;
  }

  /* Center alignment for entering login credentials */
  .input-wrap input,
  .input-wrap select {
    width: 100%;
    height: 100%;
    border: 0;
    outline: 0;
    background: transparent;
    font-family: inherit;
    font-size: 13px;
    font-weight: 500;
    color: #211d35;
    text-align: left;
    padding: 0 46px 0 16px;
    box-sizing: border-box;
  }

  .input-wrap input::placeholder {
    color: #aba5b9;
    text-align: left;
  }

  .password-toggle {
    position: absolute;
    right: 9px;
    top: 50%;
    transform: translateY(-50%);
    width: 32px;
    height: 32px;
    border: 0;
    background: transparent;
    color: #9a94ab;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    border-radius: 8px;
    transition: all 0.18s;
    padding: 0;
  }

  .password-toggle:hover {
    background: #fff5df;
    color: #bd8617;
  }

  .password-toggle svg {
    width: 18px;
    height: 18px;
  }

  .select-wrap select {
    cursor: pointer;
    text-align: center;
    text-align-last: center;
    appearance: none;
    -webkit-appearance: none;
    background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%239a94ab' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
    background-repeat: no-repeat;
    background-position: right 14px center;
    background-size: 15px;
  }

  .field-error {
    font-size: 11px;
    color: #c84050;
    margin: 6px 0 0;
    text-align: center;
    width: 100%;
  }

  .forgot-row {
    margin-top: 6px;
    text-align: center;
    width: 100%;
  }

  .text-link {
    font-size: 11.5px;
    color: #bd8617;
    text-decoration: none;
    font-weight: 700;
    transition: color 0.15s;
  }

  .text-link:hover {
    text-decoration: underline;
    color: #9d6d0d;
  }

  .remember-container {
    width: 100%;
    display: flex;
    justify-content: center;
    margin: 4px 0 18px;
  }

  .remember-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    font-size: 12px;
    color: #6c657e;
    cursor: pointer;
    user-select: none;
    position: relative;
  }

  .remember-row input {
    position: absolute;
    opacity: 0;
    width: 18px;
    height: 18px;
    cursor: pointer;
  }

  .custom-check {
    width: 17px;
    height: 17px;
    border: 1.5px solid #d4cfe0;
    border-radius: 5px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.18s;
    background: #ffffff;
  }

  .custom-check svg {
    width: 11px;
    height: 11px;
    opacity: 0;
    transition: opacity 0.15s;
  }

  .remember-row input:checked + .custom-check {
    background: #d59a20;
    border-color: #bd8617;
  }

  .remember-row input:checked + .custom-check svg {
    opacity: 1;
  }

  .remember-row input:focus-visible + .custom-check {
    outline: 3px solid rgba(118, 83, 215, 0.28);
  }

  .submit-button {
    width: 100%;
    height: 48px;
    border: 0;
    border-radius: 12px;
    background: linear-gradient(100deg, #e87800, #d99500);
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-family: inherit;
    font-size: 13.5px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 18px rgba(213, 139, 0, 0.25);
    transition: transform 0.18s, box-shadow 0.18s, filter 0.18s;
  }

  .submit-button:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 8px 24px rgba(213, 139, 0, 0.32);
    filter: brightness(1.04);
  }

  .submit-button:active:not(:disabled) {
    transform: translateY(0);
    box-shadow: 0 4px 12px rgba(213, 139, 0, 0.22);
  }

  .submit-button:disabled {
    opacity: 0.72;
    cursor: wait;
  }

  .submit-button svg {
    width: 16px;
    height: 16px;
  }

  .spinner {
    width: 16px;
    height: 16px;
    border: 2px solid rgba(255, 255, 255, 0.4);
    border-top-color: #ffffff;
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
  }

  .card-footer-info {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }

  .secure-note {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    color: #948ea4;
    font-size: 11px;
    margin-top: 20px;
    text-align: center;
    width: 100%;
  }

  .secure-note svg {
    width: 15px;
    height: 15px;
    color: #856ecd;
    flex-shrink: 0;
  }

  .help-text {
    text-align: center;
    font-size: 11.5px;
    color: #8c869f;
    margin: 14px 0 0;
    width: 100%;
  }

  .help-text a {
    color: #bd8617;
    font-weight: 700;
    text-decoration: none;
  }

  .help-text a:hover {
    text-decoration: underline;
  }

  .form-footer {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    font-size: 11px;
    color: #9c96ab;
    padding-top: 18px;
    margin-top: 18px;
    border-top: 1px solid #f0edf6;
    width: 100%;
    text-align: center;
  }

  .footer-separator {
    color: #c4bece;
    font-weight: bold;
  }

  .form-footer a {
    color: #9c96ab;
    text-decoration: none;
    transition: color 0.15s;
  }

  .form-footer a:hover {
    color: #bd8617;
    text-decoration: underline;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  @keyframes appear {
    from {
      opacity: 0;
      transform: translateY(12px) scale(0.99);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
    }
  }

  @media (max-width: 480px) {
    .page-shell {
      padding: 16px 12px;
    }

    .login-card {
      padding: 28px 20px 22px;
      border-radius: 20px;
      max-width: 100%;
    }

    .welcome-icon {
      width: 58px;
      height: 58px;
    }

    .card-header h2 {
      font-size: 21px;
    }

    .form-subtitle {
      font-size: 12px;
      margin-bottom: 16px;
    }

    .input-wrap {
      height: 46px;
    }

    .submit-button {
      height: 46px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }
  }

  /* Reference-matched TRS login polish: visual styling only */
  .page-shell {
    background-color: #f7f7f5;
  }

  .login-card {
    position: relative;
    overflow: hidden;
    border-color: #eee5d4;
    box-shadow: 0 18px 45px rgba(55, 45, 25, 0.08);
  }

  .login-card::before {
    content: "";
    position: absolute;
    inset: 0 0 auto;
    height: 5px;
    background: linear-gradient(90deg, #d59a20, #e6b544, #d59a20);
  }

  .card-header h2 {
    font-size: 30px;
    color: #283342;
    letter-spacing: -0.8px;
  }

  .form-kicker {
    display: none;
  }

  .form-subtitle {
    font-size: 15px;
    margin-bottom: 28px;
  }

  .field-group {
    align-items: stretch;
    margin-bottom: 22px;
  }

  .field-group label {
    text-align: left;
    color: #343a45;
    font-size: 13px;
    letter-spacing: 0.35px;
    text-transform: uppercase;
  }

  .input-wrap {
    height: 54px;
    border-radius: 15px;
    box-shadow: 0 2px 4px rgba(20, 25, 35, 0.025);
  }

  .input-wrap input,
  .input-wrap select {
    text-align: left;
    padding-left: 17px;
    padding-right: 45px;
    font-size: 15px;
  }

  .input-wrap input::placeholder {
    text-align: left;
  }

  .forgot-row {
    text-align: right;
  }

  .text-link {
    color: #bd8617;
    font-size: 13px;
  }

  .submit-button {
    height: 56px;
    border-radius: 15px;
    background: linear-gradient(100deg, #e87800 0%, #d99500 100%);
    font-size: 15px;
    box-shadow: 0 7px 18px rgba(213, 139, 0, 0.24);
  }

  .submit-button:hover:not(:disabled) {
    box-shadow: 0 9px 24px rgba(213, 139, 0, 0.3);
  }

  .remember-container {
    justify-content: flex-start;
  }

  .remember-row {
    justify-content: flex-start;
  }

  .custom-check {
    flex-shrink: 0;
  }

  .secure-note {
    color: #777e89;
    font-size: 12px;
  }

  .help-text {
    color: #5f6875;
    font-size: 13px;
  }

  .form-footer {
    color: #8a8f98;
    border-color: #eee9df;
  }

  @media (max-width: 480px) {
    .login-card {
      padding: 36px 22px 26px;
    }

    .card-header h2 {
      font-size: 25px;
    }

    .input-wrap {
      height: 50px;
    }

    .submit-button {
      height: 52px;
    }
  }
</style>
