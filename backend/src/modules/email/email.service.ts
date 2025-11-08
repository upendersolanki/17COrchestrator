import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EmailOptions,
  SendEmailResult,
  EmailTemplateData,
} from './interfaces/email-options.interface';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly fromEmail: string;
  private readonly appName: string;
  private readonly frontendUrl: string;

  constructor(private readonly configService: ConfigService) {
    this.fromEmail = this.configService.get<string>(
      'email.fromEmail',
      'noreply@form17c.com',
    );
    this.appName = this.configService.get<string>('app.name', 'Form 17C Admin');
    this.frontendUrl = this.configService.get<string>(
      'app.frontendUrl',
      'http://localhost:3001',
    );
  }

  /**
   * Send an email
   * @param options Email options
   * @returns Send result
   */
  async sendEmail(options: EmailOptions): Promise<SendEmailResult> {
    try {
      // For development: log to console
      // TODO: Replace with actual email sending (NodeMailer, SendGrid, etc.)
      this.logger.log('=== EMAIL WOULD BE SENT ===');
      this.logger.log(`From: ${options.from || this.fromEmail}`);
      this.logger.log(`To: ${Array.isArray(options.to) ? options.to.join(', ') : options.to}`);
      this.logger.log(`Subject: ${options.subject}`);
      if (options.cc) {
        this.logger.log(`CC: ${Array.isArray(options.cc) ? options.cc.join(', ') : options.cc}`);
      }
      if (options.text) {
        this.logger.log(`Text:\n${options.text}`);
      }
      if (options.html) {
        this.logger.log(`HTML:\n${options.html}`);
      }
      this.logger.log('=========================');

      return {
        success: true,
        messageId: `dev-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      };
    } catch (error) {
      this.logger.error(`Failed to send email: ${error.message}`, error.stack);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Send verification email
   * @param email Recipient email
   * @param token Verification token
   * @param userName Optional user name
   */
  async sendVerificationEmail(
    email: string,
    token: string,
    userName?: string,
  ): Promise<SendEmailResult> {
    const verificationUrl = `${this.frontendUrl}/verify-email?token=${token}`;

    const subject = `Verify your email - ${this.appName}`;
    const text = this.getVerificationEmailText(verificationUrl, userName);
    const html = this.getVerificationEmailHtml(verificationUrl, userName);

    return this.sendEmail({
      to: email,
      subject,
      text,
      html,
    });
  }

  /**
   * Send password reset email
   * @param email Recipient email
   * @param token Reset token
   * @param userName Optional user name
   */
  async sendPasswordResetEmail(
    email: string,
    token: string,
    userName?: string,
  ): Promise<SendEmailResult> {
    const resetUrl = `${this.frontendUrl}/reset-password?token=${token}`;

    const subject = `Password Reset Request - ${this.appName}`;
    const text = this.getPasswordResetEmailText(resetUrl, userName);
    const html = this.getPasswordResetEmailHtml(resetUrl, userName);

    return this.sendEmail({
      to: email,
      subject,
      text,
      html,
    });
  }

  /**
   * Send welcome email
   * @param email Recipient email
   * @param userName User name
   * @param temporaryPassword Optional temporary password
   */
  async sendWelcomeEmail(
    email: string,
    userName: string,
    temporaryPassword?: string,
  ): Promise<SendEmailResult> {
    const loginUrl = `${this.frontendUrl}/login`;

    const subject = `Welcome to ${this.appName}`;
    const text = this.getWelcomeEmailText(userName, loginUrl, temporaryPassword);
    const html = this.getWelcomeEmailHtml(userName, loginUrl, temporaryPassword);

    return this.sendEmail({
      to: email,
      subject,
      text,
      html,
    });
  }

  /**
   * Send invitation email
   * @param email Recipient email
   * @param token Invitation token
   * @param inviterName Name of person who sent invitation
   * @param role Role being invited to
   */
  async sendInvitationEmail(
    email: string,
    token: string,
    inviterName: string,
    role: string,
  ): Promise<SendEmailResult> {
    const invitationUrl = `${this.frontendUrl}/accept-invitation?token=${token}`;

    const subject = `You've been invited to ${this.appName}`;
    const text = this.getInvitationEmailText(
      invitationUrl,
      inviterName,
      role,
    );
    const html = this.getInvitationEmailHtml(
      invitationUrl,
      inviterName,
      role,
    );

    return this.sendEmail({
      to: email,
      subject,
      text,
      html,
    });
  }

  // Email template methods - Text versions

  private getVerificationEmailText(url: string, userName?: string): string {
    return `
Hello${userName ? ` ${userName}` : ''},

Thank you for registering with ${this.appName}.

Please verify your email address by clicking the link below:

${url}

This link will expire in 48 hours.

If you did not create an account, please ignore this email.

Best regards,
${this.appName} Team
    `.trim();
  }

  private getPasswordResetEmailText(url: string, userName?: string): string {
    return `
Hello${userName ? ` ${userName}` : ''},

We received a request to reset your password for ${this.appName}.

Click the link below to reset your password:

${url}

This link will expire in 24 hours.

If you did not request a password reset, please ignore this email. Your password will remain unchanged.

Best regards,
${this.appName} Team
    `.trim();
  }

  private getWelcomeEmailText(
    userName: string,
    loginUrl: string,
    temporaryPassword?: string,
  ): string {
    let passwordInfo = '';
    if (temporaryPassword) {
      passwordInfo = `\n\nYour temporary password is: ${temporaryPassword}\n\nPlease change your password after your first login.`;
    }

    return `
Hello ${userName},

Welcome to ${this.appName}!

Your account has been created successfully.${passwordInfo}

You can login here:
${loginUrl}

If you have any questions, please don't hesitate to contact us.

Best regards,
${this.appName} Team
    `.trim();
  }

  private getInvitationEmailText(
    url: string,
    inviterName: string,
    role: string,
  ): string {
    return `
Hello,

${inviterName} has invited you to join ${this.appName} as a ${role}.

Click the link below to accept the invitation and set up your account:

${url}

This invitation will expire in 7 days.

If you're not sure why you received this invitation, please contact ${inviterName}.

Best regards,
${this.appName} Team
    `.trim();
  }

  // Email template methods - HTML versions

  private getVerificationEmailHtml(url: string, userName?: string): string {
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .button { display: inline-block; padding: 12px 24px; background-color: #007bff; color: white; text-decoration: none; border-radius: 4px; margin: 20px 0; }
    .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <h2>Verify Your Email</h2>
    <p>Hello${userName ? ` ${userName}` : ''},</p>
    <p>Thank you for registering with ${this.appName}.</p>
    <p>Please verify your email address by clicking the button below:</p>
    <a href="${url}" class="button">Verify Email</a>
    <p>Or copy and paste this link into your browser:</p>
    <p style="word-break: break-all; color: #007bff;">${url}</p>
    <p>This link will expire in 48 hours.</p>
    <p>If you did not create an account, please ignore this email.</p>
    <div class="footer">
      <p>Best regards,<br>${this.appName} Team</p>
    </div>
  </div>
</body>
</html>
    `.trim();
  }

  private getPasswordResetEmailHtml(url: string, userName?: string): string {
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .button { display: inline-block; padding: 12px 24px; background-color: #dc3545; color: white; text-decoration: none; border-radius: 4px; margin: 20px 0; }
    .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #666; }
    .warning { background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 12px; margin: 20px 0; }
  </style>
</head>
<body>
  <div class="container">
    <h2>Password Reset Request</h2>
    <p>Hello${userName ? ` ${userName}` : ''},</p>
    <p>We received a request to reset your password for ${this.appName}.</p>
    <p>Click the button below to reset your password:</p>
    <a href="${url}" class="button">Reset Password</a>
    <p>Or copy and paste this link into your browser:</p>
    <p style="word-break: break-all; color: #dc3545;">${url}</p>
    <div class="warning">
      <strong>Security Notice:</strong> This link will expire in 24 hours. If you did not request a password reset, please ignore this email. Your password will remain unchanged.
    </div>
    <div class="footer">
      <p>Best regards,<br>${this.appName} Team</p>
    </div>
  </div>
</body>
</html>
    `.trim();
  }

  private getWelcomeEmailHtml(
    userName: string,
    loginUrl: string,
    temporaryPassword?: string,
  ): string {
    let passwordSection = '';
    if (temporaryPassword) {
      passwordSection = `
    <div style="background-color: #e7f3ff; border-left: 4px solid #007bff; padding: 12px; margin: 20px 0;">
      <strong>Temporary Password:</strong> <code style="background-color: #fff; padding: 4px 8px; border-radius: 3px;">${temporaryPassword}</code>
      <p style="margin-top: 10px; margin-bottom: 0;">Please change your password after your first login.</p>
    </div>
      `;
    }

    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .button { display: inline-block; padding: 12px 24px; background-color: #28a745; color: white; text-decoration: none; border-radius: 4px; margin: 20px 0; }
    .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #666; }
  </style>
</head>
<body>
  <div class="container">
    <h2>Welcome to ${this.appName}!</h2>
    <p>Hello ${userName},</p>
    <p>Your account has been created successfully.</p>
    ${passwordSection}
    <p>You can login here:</p>
    <a href="${loginUrl}" class="button">Go to Login</a>
    <p>If you have any questions, please don't hesitate to contact us.</p>
    <div class="footer">
      <p>Best regards,<br>${this.appName} Team</p>
    </div>
  </div>
</body>
</html>
    `.trim();
  }

  private getInvitationEmailHtml(
    url: string,
    inviterName: string,
    role: string,
  ): string {
    return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .button { display: inline-block; padding: 12px 24px; background-color: #17a2b8; color: white; text-decoration: none; border-radius: 4px; margin: 20px 0; }
    .footer { margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; font-size: 12px; color: #666; }
    .info { background-color: #e7f3ff; border-left: 4px solid #007bff; padding: 12px; margin: 20px 0; }
  </style>
</head>
<body>
  <div class="container">
    <h2>You've Been Invited!</h2>
    <p>Hello,</p>
    <p><strong>${inviterName}</strong> has invited you to join ${this.appName} as a <strong>${role}</strong>.</p>
    <p>Click the button below to accept the invitation and set up your account:</p>
    <a href="${url}" class="button">Accept Invitation</a>
    <p>Or copy and paste this link into your browser:</p>
    <p style="word-break: break-all; color: #17a2b8;">${url}</p>
    <div class="info">
      <strong>Note:</strong> This invitation will expire in 7 days.
    </div>
    <p>If you're not sure why you received this invitation, please contact ${inviterName}.</p>
    <div class="footer">
      <p>Best regards,<br>${this.appName} Team</p>
    </div>
  </div>
</body>
</html>
    `.trim();
  }
}
