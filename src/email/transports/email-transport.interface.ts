export interface EmailMessage {
  to: string;
  subject: string;
  text: string; // email body
  from?: string; // Sender Name <email@host.es>
}

export interface EmailTransport {
  send(message: EmailMessage): Promise<void>;

  verify(): Promise<void>;
}
