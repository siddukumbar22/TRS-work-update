import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { config } from '../config/env.js';

export interface CredentialsEmailPayload {
  to: string;
  name: string;
  email: string;
  employeeId: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'EMPLOYEE';
  temporaryPassword: string;
  loginUrl?: string;
}

export interface EmailDeliveryResult {
  success: boolean;
  messageId?: string;
  previewUrl?: string;
  error?: string;
}

export class EmailService {
  private transporter: Transporter | null = null;

  constructor() {
    this.initTransporter();
  }

  public initTransporter() {
    const host = process.env.SMTP_HOST || config.smtpHost || (process.env.SMTP_USER?.includes('@gmail.com') ? 'smtp.gmail.com' : '');
    const user = process.env.SMTP_USER || config.smtpUser;
    const pass = process.env.SMTP_PASS || config.smtpPass;
    const port = parseInt(process.env.SMTP_PORT || String(config.smtpPort || (host === 'smtp.gmail.com' ? '465' : '587')), 10);
    const secure = (process.env.SMTP_SECURE || String(config.smtpSecure)) === 'true' || port === 465;

    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: {
          user,
          pass
        },
        connectionTimeout: 10000,
        greetingTimeout: 5000,
        socketTimeout: 15000,
        tls: {
          rejectUnauthorized: false
        }
      });
      console.log(`[EmailService] SMTP transporter successfully initialized with ${host}:${port} (${user})`);
    } else {
      this.transporter = null;
    }
  }

  async sendCredentialsEmail(payload: CredentialsEmailPayload): Promise<EmailDeliveryResult> {
    const portalUrl = payload.loginUrl || config.frontendOrigin || 'http://localhost:5173';
    const roleTitle = payload.role === 'ADMIN' ? 'Administrator / Team Lead' : payload.role === 'SUPER_ADMIN' ? 'Super Administrator' : 'Employee';

    const subject = `Welcome to WorkPulse — Your ${roleTitle} Account Credentials`;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>${subject}</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #f7f7f5; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #26364b;">
        <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f7f7f5; padding: 36px 16px;">
          <tr>
            <td align="center">
              <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 580px; background-color: #ffffff; border-radius: 16px; border: 1px solid #eee5d4; overflow: hidden; box-shadow: 0 4px 18px rgba(0,0,0,0.04);">
                <!-- Header -->
                <tr>
                  <td style="background: linear-gradient(135deg, #e87800 0%, #d99500 100%); padding: 30px 36px; text-align: left;">
                    <h1 style="margin: 0; font-size: 24px; font-weight: 800; color: #ffffff; letter-spacing: -0.5px;">WorkPulse</h1>
                    <p style="margin: 6px 0 0 0; font-size: 13px; color: rgba(255,255,255,0.9);">Taaynadu Raghavendra Servicess Private Limited</p>
                  </td>
                </tr>

                <!-- Content -->
                <tr>
                  <td style="padding: 36px 36px 28px 36px;">
                    <h2 style="margin: 0 0 16px 0; font-size: 20px; font-weight: 700; color: #1e293b;">Hello ${payload.name},</h2>
                    <p style="margin: 0 0 20px 0; font-size: 14.5px; line-height: 1.6; color: #475569;">
                      Your <strong>${roleTitle}</strong> account has been created on the WorkPulse Portal. You can now log in to manage your attendance, daily work reports, and tasks.
                    </p>

                    <!-- Credentials Box -->
                    <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; margin: 24px 0; padding: 20px;">
                      <tr>
                        <td style="padding: 8px 12px; font-size: 13px; color: #64748b; font-weight: 600; width: 140px;">Portal URL:</td>
                        <td style="padding: 8px 12px; font-size: 13.5px; color: #0f172a; font-weight: 600;"><a href="${portalUrl}" style="color: #d97706; text-decoration: none;">${portalUrl}</a></td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 12px; font-size: 13px; color: #64748b; font-weight: 600;">Login Email:</td>
                        <td style="padding: 8px 12px; font-size: 13.5px; color: #0f172a; font-weight: 600;">${payload.email}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 12px; font-size: 13px; color: #64748b; font-weight: 600;">Employee ID:</td>
                        <td style="padding: 8px 12px; font-size: 13.5px; color: #0f172a; font-weight: 600;">${payload.employeeId}</td>
                      </tr>
                      <tr>
                        <td style="padding: 8px 12px; font-size: 13px; color: #64748b; font-weight: 600;">Temporary Password:</td>
                        <td style="padding: 8px 12px; font-size: 15px; color: #b45309; font-weight: 700; font-family: monospace; background-color: #fef3c7; border-radius: 6px;">${payload.temporaryPassword}</td>
                      </tr>
                    </table>

                    <!-- Security Alert -->
                    <div style="background-color: #fffbeb; border-left: 4px solid #f59e0b; padding: 14px 16px; border-radius: 0 8px 8px 0; margin-bottom: 26px;">
                      <p style="margin: 0; font-size: 13px; line-height: 1.5; color: #92400e;">
                        <strong>Action Required:</strong> For your security, this is a one-time temporary password. You will be required to choose a new strong password immediately upon your first sign in.
                      </p>
                    </div>

                    <!-- CTA Button -->
                    <table width="100%" cellpadding="0" cellspacing="0" style="margin: 28px 0 16px 0;">
                      <tr>
                        <td align="center">
                          <a href="${portalUrl}" style="display: inline-block; background: linear-gradient(100deg, #e87800 0%, #d99500 100%); color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 700; padding: 14px 32px; border-radius: 10px; box-shadow: 0 4px 12px rgba(217, 119, 6, 0.3);">
                            Sign In to WorkPulse
                          </a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>

                <!-- Footer -->
                <tr>
                  <td style="background-color: #f8fafc; border-top: 1px solid #f1f5f9; padding: 20px 36px; text-align: center;">
                    <p style="margin: 0; font-size: 12px; color: #94a3b8;">
                      This is an automated security email from WorkPulse. If you did not expect this invitation, please contact your company administrator.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
      </html>
    `;

    const text = `
Hello ${payload.name},

Your ${roleTitle} account has been created on the WorkPulse Portal.

Portal URL: ${portalUrl}
Login Email: ${payload.email}
Employee ID: ${payload.employeeId}
Temporary Password: ${payload.temporaryPassword}

Important: This is a temporary password. You will be prompted to change it upon your first login.

WorkPulse Platform
Taaynadu Raghavendra Servicess Private Limited
    `.trim();

    // Re-attempt init in case credentials were added to .env
    if (!this.transporter) {
      this.initTransporter();
    }

    // If transporter is configured, attempt sending real SMTP email
    if (this.transporter) {
      try {
        const fromAddress = process.env.SMTP_FROM || config.smtpFrom || `\"WorkPulse Portal\" <${process.env.SMTP_USER || 'noreply@trs-work-updates.com'}>`;
        const info = await this.transporter.sendMail({
          from: fromAddress,
          to: payload.to,
          subject,
          text,
          html
        });
        console.log(`[EmailService] Credentials email sent to ${payload.to} (ID: ${info.messageId})`);
        return {
          success: true,
          messageId: info.messageId
        };
      } catch (err: any) {
        console.error(`[EmailService] Failed to send email to ${payload.to}:`, err.message);
        return {
          success: false,
          error: err.message || 'SMTP delivery failed'
        };
      }
    }

    // Fallback: SMTP not configured in development/test environment
    console.log(`[EmailService] SMTP not configured. Mocking credentials email delivery for ${payload.to}.`);
    console.log(`[EmailService] Credentials for ${payload.name} (${payload.role}): Email: ${payload.email}, Temp Pass: ${payload.temporaryPassword}`);
    return {
      success: true,
      messageId: `mock-${Date.now()}`
    };
  }
}
