# Supabase Custom SMTP Configuration & Verification Guide

By default, Supabase's built-in email provider is strictly rate-limited to **3–4 emails per hour** (designed only for testing). For the hackathon event day with 500 participants, a **Custom SMTP Provider** is required to deliver onboarding and password reset emails immediately without delay.

---

## 1. Supported SMTP Providers

Recommended transactional email providers:
- **Resend** (Recommended: 3,000 free emails/mo, zero configuration warm-up)
- **SendGrid** (100 free emails/day)
- **Amazon SES** (High volume, \$0.10 per 1,000 emails)
- **Postmark** (Highest deliverability)

---

## 2. Supabase Dashboard Configuration

1. Open your **Supabase Dashboard** $\to$ **Project Settings** $\to$ **Authentication**.
2. Scroll to **SMTP Settings** and toggle **Enable Custom SMTP**.
3. Configure the following connection parameters:

| Field | Example (Resend) | Example (SendGrid) | Example (Amazon SES) |
|---|---|---|---|
| **Sender Email** | `noreply@prayatna.acm.org` | `noreply@prayatna.acm.org` | `noreply@prayatna.acm.org` |
| **Sender Name** | `Prayatna Companion` | `Prayatna Companion` | `Prayatna Companion` |
| **Host** | `smtp.resend.com` | `smtp.sendgrid.net` | `email-smtp.ap-south-1.amazonaws.com` |
| **Port Number** | `465` (SSL) or `587` (TLS) | `587` | `587` |
| **Minimum Encryption** | `SSL` (465) or `STARTTLS` (587) | `STARTTLS` | `STARTTLS` |
| **SMTP Username** | `resend` | `apikey` | `[SES_SMTP_USERNAME]` |
| **SMTP Password** | `re_123456789...` | `SG.123456789...` | `[SES_SMTP_PASSWORD]` |

4. Click **Save Changes**.

---

## 3. Email Template Customization (Indigo Theme)

Under **Authentication** $\to$ **Email Templates** $\to$ **Reset Password**:

**Subject**: `Reset your Prayatna Companion password`

**Body**:
```html
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 24px; background-color: #F5F6F8;">
  <div style="background-color: #FFFFFF; border-radius: 16px; border: 1px solid #E6E8EE; padding: 32px; text-align: center;">
    <div style="width: 48px; height: 48px; background-color: #4338CA; border-radius: 14px; margin: 0 auto 16px; display: flex; align-items: center; justify-content: center;">
      <span style="color: #FFFFFF; font-size: 24px; font-weight: bold; line-height: 48px;">P</span>
    </div>
    
    <div style="font-size: 11px; font-weight: 600; color: #4338CA; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 8px;">
      PRAYATNA 4.0
    </div>
    
    <h1 style="font-size: 20px; font-weight: 700; color: #0B1020; margin: 0 0 12px;">
      Password Reset Request
    </h1>
    
    <p style="font-size: 14px; color: #5B6478; line-height: 1.5; margin: 0 0 24px;">
      You requested to reset your password for Prayatna Companion. Click the button below to create a new password.
    </p>
    
    <a href="{{ .ConfirmationURL }}" style="display: inline-block; background-color: #4338CA; color: #FFFFFF; font-size: 14px; font-weight: 600; text-decoration: none; padding: 12px 28px; border-radius: 12px;">
      Reset Password
    </a>
    
    <p style="font-size: 12px; color: #8F97A8; line-height: 1.4; margin: 24px 0 0;">
      If you did not request this, you can safely ignore this email.<br>This link expires in 60 minutes.
    </p>
  </div>
  
  <div style="text-align: center; font-size: 11px; color: #8F97A8; margin-top: 20px;">
    AITR ACM Student Chapter — Hackathon Ops Team
  </div>
</div>
```

---

## 4. Verification Test

Run the included verification script:

```bash
npx tsx scripts/test-smtp-reset-email.ts your-email@domain.com
```

This sends an authenticated password reset dispatch and checks Supabase's API response.
