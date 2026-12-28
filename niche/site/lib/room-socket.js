// Kapow Bazaar's online rooms live on the arcade's server, which falls asleep when nobody is playing.
// This acts like a WebSocket, but it wakes the server first and keeps trying for up to 100 seconds.
class RoomSocket {
  constructor(url, wait = 100000) {
    this.url = url; this.end = Date.now() + wait; this.done = false; this.ws = null;
    fetch(url.replace(/^ws/, 'http').replace(/\/[^/]*$/, '/healthz'), { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
    this.dial();
  }
  get readyState() { return this.done ? 3 : this.ws && this.ws.readyState === 1 ? 1 : 0; }
  dial() {
    const w = this.ws = new WebSocket(this.url); let open = false, gone = false;
    w.onopen = e => { open = true; if (this.done) return w.close(); this.onopen && this.onopen(e); };
    w.onmessage = e => { if (!this.done && this.onmessage) this.onmessage(e); };
    w.onclose = w.onerror = e => {
      if (gone || this.done) return; gone = true;
      if (!open && Date.now() < this.end) { this.timer = setTimeout(() => this.dial(), 2500); return; }
      this.done = true; this.onclose && this.onclose(e);
    };
  }
  send(d) { if (this.ws && this.ws.readyState === 1) this.ws.send(d); }
  close() { this.done = true; clearTimeout(this.timer); try { this.ws.close(); } catch {} }
}
