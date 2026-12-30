// sse.js - Real-time Server-Sent Events client with auto-reconnect and event pub/sub
class SSEClient {
  constructor() {
    this.source = null;
    this.listeners = new Map();
    this.isConnected = false;
    this.reconnectAttempts = 0;
    this.maxReconnectDelay = 10000;
  }

  connect() {
    if (this.source) {
      this.source.close();
    }

    try {
      const sseUrl = window.apiUrl ? window.apiUrl('/api/events') : '/api/events';
      this.source = new EventSource(sseUrl);

      this.source.onopen = () => {
        this.isConnected = true;
        this.reconnectAttempts = 0;
        this.notify('connection', { status: 'connected' });
      };

      this.source.onerror = () => {
        this.isConnected = false;
        this.notify('connection', { status: 'disconnected' });
        this.source.close();
        this.source = null;

        // Exponential backoff reconnect
        const delay = Math.min(1000 * Math.pow(1.5, this.reconnectAttempts), this.maxReconnectDelay);
        this.reconnectAttempts++;
        setTimeout(() => this.connect(), delay);
      };

      // Listen for custom server events
      const knownEvents = ['order:new', 'order:status', 'inventory:update', 'info:update'];
      for (const eventName of knownEvents) {
        this.source.addEventListener(eventName, (e) => {
          try {
            const data = JSON.parse(e.data);
            this.notify(eventName, data);
          } catch (err) {
            console.error(`Error parsing SSE event ${eventName}:`, err);
          }
        });
      }
    } catch (e) {
      console.warn('SSE not supported or connection error:', e);
    }
  }

  on(eventName, callback) {
    if (!this.listeners.has(eventName)) {
      this.listeners.set(eventName, new Set());
    }
    this.listeners.get(eventName).add(callback);
    return () => this.off(eventName, callback);
  }

  off(eventName, callback) {
    if (this.listeners.has(eventName)) {
      this.listeners.get(eventName).delete(callback);
    }
  }

  notify(eventName, data) {
    if (this.listeners.has(eventName)) {
      for (const cb of this.listeners.get(eventName)) {
        try {
          cb(data);
        } catch (e) {
          console.error(`Error in listener for ${eventName}:`, e);
        }
      }
    }
  }
}

window.sseClient = new SSEClient();
window.sseService = window.sseClient;

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => window.sseClient.connect());
} else {
  window.sseClient.connect();
}
