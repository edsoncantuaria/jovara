import nodemailer from 'nodemailer';
import type { Config } from '../config';

export interface Mail {
  to: string;
  subject: string;
  text: string;
}

export interface Mailer {
  readonly configured: boolean;
  /** `true` quando o servidor SMTP aceitou a mensagem. */
  send(mail: Mail): Promise<boolean>;
}

export function createSmtpMailer(config: Config): Mailer {
  const { host, port, user, pass, secure, from } = config.mail;
  if (!host || !from) return { configured: false, send: async () => false };
  const transport = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: user ? { user, pass } : undefined,
    connectionTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return {
    configured: true,
    async send(mail) {
      try {
        await transport.sendMail({ from, ...mail });
        return true;
      } catch (error) {
        console.error('smtp: envio falhou', error instanceof Error ? error.message : error);
        return false;
      }
    },
  };
}
