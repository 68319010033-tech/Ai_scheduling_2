import { config } from '../config.js'

const BREVO_ENDPOINT = 'https://api.brevo.com/v3/smtp/email'

export function createBrevoMailer() {
  return {
    isConfigured() {
      return Boolean(config.brevoApiKey && config.brevoSenderEmail)
    },

    async sendPasswordResetEmail({ toEmail, toName, resetUrl, ttlMinutes }) {
      if (!this.isConfigured()) {
        throw new Error(
          'Brevo email is not configured (set BREVO_API_KEY and BREVO_SENDER_EMAIL)'
        )
      }

      const subject = 'รีเซ็ตรหัสผ่าน - ระบบจัดตารางสอนอัตโนมัติ'
      const htmlContent = `
        <div style="font-family: sans-serif; line-height: 1.6; color: #1f2937;">
          <h2>คำขอตั้งรหัสผ่านใหม่</h2>
          <p>สวัสดีคุณ ${toName || toEmail},</p>
          <p>เราได้รับคำขอตั้งรหัสผ่านใหม่สำหรับบัญชีของคุณ กรุณาคลิกปุ่มด้านล่างภายใน <strong>${ttlMinutes} นาที</strong> (ลิงก์นี้ใช้งานได้เพียงครั้งเดียว):</p>
          <p style="margin: 24px 0;">
            <a href="${resetUrl}" style="background:#2563eb;color:#ffffff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:600;">
              ตั้งรหัสผ่านใหม่
            </a>
          </p>
          <p>หากปุ่มไม่ทำงาน สามารถคัดลอกลิงก์นี้ไปเปิดในเบราว์เซอร์ได้:</p>
          <p style="word-break: break-all;">${resetUrl}</p>
          <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;" />
          <p style="font-size:12px;color:#6b7280;">หากคุณไม่ได้เป็นผู้ส่งคำขอนี้ สามารถเพิกเฉยอีเมลฉบับนี้ได้ทันที</p>
        </div>
      `.trim()

      const textContent = [
        `สวัสดีคุณ ${toName || toEmail},`,
        `กรุณาเปิดลิงก์ด้านล่างเพื่อตั้งรหัสผ่านใหม่ภายใน ${ttlMinutes} นาที (ใช้งานได้ครั้งเดียว):`,
        resetUrl,
        'หากคุณไม่ได้เป็นผู้ส่งคำขอนี้ สามารถเพิกเฉยอีเมลฉบับนี้ได้',
      ].join('\n\n')

      const res = await fetch(BREVO_ENDPOINT, {
        method: 'POST',
        headers: {
          'api-key': config.brevoApiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: {
            name: config.brevoSenderName,
            email: config.brevoSenderEmail,
          },
          to: [{ email: toEmail, name: toName || toEmail }],
          subject,
          htmlContent,
          textContent,
        }),
      })

      if (!res.ok) {
        const errBody = await res.text().catch(() => '')
        throw new Error(`Brevo API error (${res.status}): ${errBody.slice(0, 300)}`)
      }

      const data = await res.json().catch(() => ({}))
      return { sent: true, messageId: data.messageId || null }
    },
  }
}
