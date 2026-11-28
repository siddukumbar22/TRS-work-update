<script lang="ts">
  import { goto } from '$app/navigation';
  import { ArrowRight, CheckCircle2, Eye, EyeOff, ShieldCheck } from 'lucide-svelte';

  let currentPassword = $state('');
  let newPassword = $state('');
  let confirmPassword = $state('');
  let showCurrent = $state(false);
  let showNew = $state(false);
  let showConfirm = $state(false);
  let loading = $state(false);
  let errorMessage = $state('');
  let successMessage = $state('');

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    errorMessage = '';
    successMessage = '';
    if (newPassword.length < 12) return errorMessage = 'Use at least 12 characters for your new password.';
    if (newPassword === currentPassword) return errorMessage = 'Choose a password different from your current password.';
    if (newPassword !== confirmPassword) return errorMessage = 'The new passwords do not match.';
    loading = true;
    try {
      const response = await fetch('/api/auth/change-password', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) { errorMessage = result.message || 'Could not update your password.'; return; }
      currentPassword = '';
      newPassword = '';
      confirmPassword = '';
      successMessage = result.message || 'Password updated successfully.';
      setTimeout(() => goto('/'), 900);
    } catch {
      errorMessage = 'Unable to connect. Please try again.';
    } finally {
      loading = false;
    }
  }
</script>

<svelte:head>
  <title>Change password · TRS Work Updates</title>
  <meta name="description" content="Secure your TRS Work Updates account with a new password." />
</svelte:head>

<main class="page-shell">
  <section class="password-card" aria-label="TRS Work Updates password update">
    <div class="card-header">
      <div class="welcome-icon" aria-hidden="true">
        <img src="/trs-logo.svg" alt="TRS Logo" class="welcome-logo-img" />
      </div>
      <p class="form-kicker">ACCOUNT SECURITY</p>
      <h1>TRS Work Updates</h1>
      <p class="form-subtitle">Your account requires a new password before you can proceed to your workspace.</p>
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

    <form onsubmit={submit} class="password-form">
      <div class="field-group">
        <label for="current">Current or temporary password</label>
        <div class="input-wrap">
          <input
            id="current"
            type={showCurrent ? 'text' : 'password'}
            bind:value={currentPassword}
            autocomplete="current-password"
            placeholder="Enter temporary password"
            required
          />
          <button
            type="button"
            class="password-toggle"
            aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
            onclick={() => showCurrent = !showCurrent}
          >
            {#if showCurrent}<EyeOff size={18} />{:else}<Eye size={18} />{/if}
          </button>
        </div>
      </div>

      <div class="field-group">
        <label for="new">New password</label>
        <div class="input-wrap">
          <input
            id="new"
            type={showNew ? 'text' : 'password'}
            bind:value={newPassword}
            minlength="12"
            autocomplete="new-password"
            placeholder="Min 12 characters"
            required
          />
          <button
            type="button"
            class="password-toggle"
            aria-label={showNew ? 'Hide new password' : 'Show new password'}
            onclick={() => showNew = !showNew}
          >
            {#if showNew}<EyeOff size={18} />{:else}<Eye size={18} />{/if}
          </button>
        </div>
        <small class="field-help">Use at least 12 characters. Choose a unique passphrase.</small>
      </div>

      <div class="field-group">
        <label for="confirm">Confirm new password</label>
        <div class="input-wrap">
          <input
            id="confirm"
            type={showConfirm ? 'text' : 'password'}
            bind:value={confirmPassword}
            minlength="12"
            autocomplete="new-password"
            placeholder="Re-enter new password"
            required
          />
          <button
            type="button"
            class="password-toggle"
            aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
            onclick={() => showConfirm = !showConfirm}
          >
            {#if showConfirm}<EyeOff size={18} />{:else}<Eye size={18} />{/if}
          </button>
        </div>
      </div>

      <button class="submit-button" type="submit" disabled={loading}>
        {#if loading}
          <span class="spinner" aria-hidden="true"></span>
          <span>Updating password…</span>
        {:else}
          <span>Update password</span>
          <ArrowRight size={17} />
        {/if}
      </button>
    </form>

    <div class="card-footer-info">
      <div class="secure-note">
        <ShieldCheck size={16} />
        <span>Your password is encrypted and transmitted securely.</span>
      </div>
      <div class="form-footer">
        <a href="/">Back to sign in</a>
      </div>
    </div>
  </section>
</main>

<style>
  :global(*) {
    box-sizing: border-box;
  }
  :global(body) {
    margin: 0;
    font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    background: #f7f7f5;
    color: #26364b;
  }

  .page-shell {
    min-height: 100vh;
    width: 100%;
    padding: 32px 16px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: radial-gradient(ellipse at 50% 12%, rgba(215, 151, 24, 0.08) 0%, transparent 60%),
                radial-gradient(circle at 85% 85%, rgba(191, 133, 15, 0.05) 0%, transparent 45%),
                #f7f7f5;
  }

  .password-card {
    width: 100%;
    max-width: 540px;
    background: #ffffff;
    border: 1px solid #eee5d4;
    border-radius: 28px;
    padding: 42px 42px 34px;
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.03),
                0 20px 45px -8px rgba(100, 75, 25, 0.10);
    display: flex;
    flex-direction: column;
    align-items: center;
    position: relative;
    overflow: hidden;
    animation: appear 0.45s cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  .password-card::before {
    content: "";
    position: absolute;
    inset: 0 0 auto;
    height: 5px;
    background: linear-gradient(90deg, #d59a20, #e6b544, #d59a20);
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
    width: 84px;
    height: 84px;
    border-radius: 50%;
    background: #ffffff;
    margin: 0 auto 20px;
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
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 1.5px;
    color: #d59a20;
    margin: 0 0 6px;
    text-transform: uppercase;
  }

  .card-header h1 {
    font-family: 'Manrope', -apple-system, BlinkMacSystemFont, sans-serif;
    font-size: 26px;
    font-weight: 800;
    color: #26364b;
    letter-spacing: -0.6px;
    margin: 0 0 8px;
    text-align: center;
  }

  .form-subtitle {
    font-size: 13.5px;
    line-height: 1.5;
    color: #788292;
    margin: 0 0 24px;
    text-align: center;
    max-width: 380px;
  }

  .notice {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    width: 100%;
    padding: 11px 15px;
    border-radius: 11px;
    font-size: 12.5px;
    line-height: 1.4;
    margin-bottom: 20px;
    font-weight: 600;
  }

  .notice-symbol {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    font-size: 11px;
    font-weight: 800;
    flex-shrink: 0;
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

  .password-form {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .field-group {
    display: flex;
    flex-direction: column;
    gap: 6px;
    width: 100%;
  }

  .field-group label {
    font-size: 11.5px;
    font-weight: 750;
    color: #343a45;
    letter-spacing: 0.35px;
    text-transform: uppercase;
  }

  .input-wrap {
    position: relative;
    width: 100%;
    height: 52px;
    display: flex;
    align-items: center;
    border: 1.5px solid #dedfe3;
    border-radius: 14px;
    background: #fbfbfa;
    transition: border-color 0.18s, box-shadow 0.18s, background-color 0.18s;
  }

  .input-wrap:focus-within {
    border-color: #d59a20;
    background: #ffffff;
    box-shadow: 0 0 0 4px rgba(213, 154, 32, 0.13);
  }

  .input-wrap input {
    width: 100%;
    height: 100%;
    border: 0;
    outline: 0;
    background: transparent;
    font-size: 14px;
    color: #26364b;
    padding: 0 46px 0 16px;
  }

  .password-toggle {
    position: absolute;
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    width: 32px;
    height: 32px;
    border: 0;
    background: transparent;
    color: #8c94a2;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    border-radius: 8px;
    transition: all 0.15s;
  }

  .password-toggle:hover {
    background: #fff5df;
    color: #bd8617;
  }

  .field-help {
    font-size: 11px;
    color: #858b95;
    margin-top: 2px;
  }

  .submit-button {
    width: 100%;
    height: 54px;
    margin-top: 8px;
    border: 0;
    border-radius: 14px;
    background: linear-gradient(100deg, #e87800 0%, #d99500 100%);
    color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    font-family: inherit;
    font-size: 14.5px;
    font-weight: 750;
    cursor: pointer;
    box-shadow: 0 7px 18px rgba(213, 139, 0, 0.25);
    transition: transform 0.18s, box-shadow 0.18s, filter 0.18s;
  }

  .submit-button:hover:not(:disabled) {
    transform: translateY(-1px);
    box-shadow: 0 9px 24px rgba(213, 139, 0, 0.32);
    filter: brightness(1.04);
  }

  .submit-button:disabled {
    opacity: 0.7;
    cursor: wait;
  }

  .spinner {
    width: 17px;
    height: 17px;
    border: 2px solid rgba(255, 255, 255, 0.4);
    border-top-color: #ffffff;
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
  }

  .card-footer-info {
    width: 100%;
    margin-top: 22px;
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .secure-note {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: 11.5px;
    color: #7b8392;
  }

  .form-footer {
    margin-top: 18px;
    padding-top: 16px;
    border-top: 1px solid #eee9df;
    width: 100%;
    text-align: center;
  }

  .form-footer a {
    color: #bd8617;
    font-size: 12.5px;
    font-weight: 700;
    text-decoration: none;
  }

  .form-footer a:hover {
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
    .password-card {
      padding: 34px 22px 24px;
      border-radius: 22px;
    }
    .welcome-icon {
      width: 68px;
      height: 68px;
    }
    .card-header h1 {
      font-size: 22px;
    }
    .input-wrap {
      height: 48px;
    }
    .submit-button {
      height: 50px;
    }
  }
</style>
