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

  get isConfigured() {
    return Boolean(this.transport && this.cfg.from);
  }

  /** Renvoie true si l'e-mail est parti. Un échec est journalisé sans faire échouer la requête. */
  async send(to: string | null | undefined, subject: string, text: string): Promise<boolean> {
    if (!this.transport || !to || !this.cfg.from) return false;
    try {
      await this.transport.sendMail({ from: this.cfg.from, to, subject, text });
      return true;
    } catch (err) {
      this.logger.error(`Envoi d'e-mail échoué : ${(err as Error).message}`);
      return false;
    }
  }

  notifyAdmin(subject: string, text: string) {
    return this.send(this.cfg.adminNotify, subject, text);
  }
}
