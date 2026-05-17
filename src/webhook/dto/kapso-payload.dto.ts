export interface KapsoMessage {
  id?: string;
  from?: string;
  type?: 'text' | 'audio' | 'image' | string;
  text?: { body?: string };
  audio?: { url?: string };
}

export interface KapsoPayload {
  event?: string;
  message?: KapsoMessage;
}

export interface TestRequest {
  phone?: string;
  message?: string;
  audioUrl?: string;
}
