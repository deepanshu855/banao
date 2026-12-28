import { io } from 'socket.io-client';
import { TERMINAL_EVENTS } from '../utils/constants';
import { getAgentBaseUrl } from '../utils/urlBuilders';

class TerminalService {
  constructor() {
    this.socket = null;
  }

  connect(sandboxId, onOutput) {
    if (!sandboxId) throw new Error("sandboxId is missing");
    
    if (this.socket) {
      this.disconnect();
    }

    const url = getAgentBaseUrl(sandboxId);
    this.activityUrl = url + '/activity';
    this.lastActivity = 0;
    this.socket = io(window.location.origin, {
      path: url + '/socket.io',
      transports: ['websocket'],
    });

    this.socket.on(TERMINAL_EVENTS.OUTPUT, (data) => {
      if (onOutput) onOutput(data);
    });

    this.socket.on('connect_error', (err) => {
      console.error('Terminal connection error:', err);
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  write(data) {
    if (this.socket && this.socket.connected) {
      this.socket.emit(TERMINAL_EVENTS.INPUT, data);
      if (Date.now() - this.lastActivity >= 15000) {
        this.lastActivity = Date.now();
        fetch(this.activityUrl, { method: 'POST' }).catch(() => {});
      }
    }
  }

  resize(cols, rows) {
    if (this.socket && this.socket.connected) {
      this.socket.emit(TERMINAL_EVENTS.RESIZE, { cols, rows });
    }
  }
}

export const terminalService = new TerminalService();
