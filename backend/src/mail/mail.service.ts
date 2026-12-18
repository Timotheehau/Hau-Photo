import { Injectable, Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { config } from '../config';

/**
 * Notifications e-mail facultatives (SMTP gratuit type Brevo / Mailjet).
 * Sans configuration SMTP, la messagerie fonctionne quand même : seules les notifications sont désactivées.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly cfg = config().mail;
  private readonly transport: Transporter | null = this.cfg.host
    ? createTransport({
        host: this.cfg.host,
        port: this.cfg.port,
        secure: this.cfg.port === 465,
        auth: this.cfg.user ? { user: this.cfg.user, pass: this.cfg.pass } : undefined,
      })
    : null;

  async send(to: string | undefined, subject: string, text: string) {
    if (!this.transport || !to || !this.cfg.from) return;
    try {
      await this.transport.sendMail({ from: this.cfg.from, to, subject, text });
    } catch (err) {
      // L'échec d'un e-mail ne doit pas faire échouer la requête utilisateur.
      this.logger.error(`Envoi d'e-mail échoué : ${(err as Error).message}`);
    }
  }

  notifyAdmin(subject: string, text: string) {
    return this.send(this.cfg.adminNotify, subject, text);
  }
}
