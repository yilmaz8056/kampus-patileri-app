// Modüler Olay İletişimi (EventBus) — alt sistemleri gevşek bağlı tutar
export class EventBus {
  constructor() {
    this._map = new Map();
  }

  on(event, handler) {
    if (!this._map.has(event)) this._map.set(event, new Set());
    this._map.get(event).add(handler);
    return () => this.off(event, handler);
  }

  off(event, handler) {
    const set = this._map.get(event);
    if (set) set.delete(handler);
  }

  emit(event, payload) {
    const set = this._map.get(event);
    if (!set) return;
    for (const fn of set) {
      try { fn(payload); } catch (err) { console.error(`[EventBus:${event}]`, err); }
    }
  }
}
