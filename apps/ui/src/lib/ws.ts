import type { DaemonConnection, WsEnvelope } from '@/types';

export type WsStatus = 'connecting' | 'open' | 'reconnecting' | 'closed';

export interface WsClientOptions {
  conn: DaemonConnection;
  onEvent: (envelope: WsEnvelope) => void;
  onStatus?: (status: WsStatus) => void;
}

export class SolFactoryWsClient {
  private readonly url: string;
  private readonly onEvent: (envelope: WsEnvelope) => void;
  private readonly onStatus?: (status: WsStatus) => void;
  private socket: WebSocket | null = null;
  private closedByUser = false;
  private retryAttempt = 0;
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private status: WsStatus = 'connecting';

  constructor(opts: WsClientOptions) {
    const parsed = new URL(opts.conn.wsUrl);
    if (!parsed.searchParams.has('token')) {
      parsed.searchParams.set('token', opts.conn.token);
    }
    this.url = parsed.toString();
    this.onEvent = opts.onEvent;
    this.onStatus = opts.onStatus;
  }

  getStatus(): WsStatus {
    return this.status;
  }

  private setStatus(next: WsStatus): void {
    this.status = next;
    this.onStatus?.(next);
  }

  connect(): void {
    if (this.closedByUser) return;
    this.cleanupTimers();
    this.setStatus(this.retryAttempt > 0 ? 'reconnecting' : 'connecting');

    const ws = new WebSocket(this.url);
    this.socket = ws;

    ws.onopen = () => {
      this.retryAttempt = 0;
      this.setStatus('open');
      this.pingTimer = window.setInterval(() => {
        if (this.socket?.readyState === WebSocket.OPEN) {
          this.socket.send(JSON.stringify({ type: 'ping' }));
        }
      }, 20_000);
    };

    ws.onmessage = (event) => {
      if (typeof event.data !== 'string') return;
      try {
        const envelope = JSON.parse(event.data) as WsEnvelope;
        if (envelope && typeof envelope.type === 'string') {
          this.onEvent(envelope);
        }
      } catch {
        // Ignore non-JSON keepalive frames
      }
    };

    ws.onerror = () => {
      // onclose handles reconnect transition
    };

    ws.onclose = () => {
      this.cleanupTimers();
      this.socket = null;
      if (this.closedByUser) {
        this.setStatus('closed');
        return;
      }
      const delayMs = Math.min(10_000, 400 * Math.pow(1.6, this.retryAttempt));
      this.retryAttempt += 1;
      this.setStatus('reconnecting');
      this.reconnectTimer = window.setTimeout(() => this.connect(), delayMs);
    };
  }

  sendPtyInput(runId: string, data: string): boolean {
    if (this.socket?.readyState !== WebSocket.OPEN) return false;
    this.socket.send(JSON.stringify({ type: 'pty.input', runId, data }));
    return true;
  }

  sendPtyResize(runId: string, rows: number, cols: number): boolean {
    if (this.socket?.readyState !== WebSocket.OPEN) return false;
    this.socket.send(JSON.stringify({ type: 'pty.resize', runId, rows, cols }));
    return true;
  }

  close(): void {
    this.closedByUser = true;
    this.cleanupTimers();
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.setStatus('closed');
  }

  private cleanupTimers(): void {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.pingTimer !== null) {
      window.clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }
}
