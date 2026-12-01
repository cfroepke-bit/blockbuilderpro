'use strict';
// Saving and loading worlds (browser localStorage) plus export/import as files.
// A save holds the seed (terrain regenerates from it) and only the blocks the player changed.

const Storage = {
  INDEX: 'bbp.worlds',
  SETTINGS: 'bbp.settings',
  PREFIX: 'bbp.world.',
  GUEST: 'bbp.guest.', // your own progress in a friend's world (never the world itself)

  list() {
    try { return JSON.parse(localStorage.getItem(this.INDEX)) || []; } catch (e) { return []; }
  },

  writeIndex(list) { localStorage.setItem(this.INDEX, JSON.stringify(list)); },

  newId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); },

  // Returns true on success, false if storage is full/unavailable
  save(payload) {
    try {
      payload.meta.played = Date.now();
      localStorage.setItem(this.PREFIX + payload.meta.id, JSON.stringify(payload));
      const list = this.list().filter(m => m.id !== payload.meta.id);
      list.unshift(payload.meta);
      this.writeIndex(list);
      return true;
    } catch (e) {
      console.error('Save failed', e);
      return false;
    }
  },

  load(id) {
    try { return JSON.parse(localStorage.getItem(this.PREFIX + id)); } catch (e) { return null; }
  },

  saveGuest(worldId, payload) {
    try { localStorage.setItem(this.GUEST + worldId, JSON.stringify(payload)); return true; } catch (e) { return false; }
  },

  loadGuest(worldId) {
    try { return JSON.parse(localStorage.getItem(this.GUEST + worldId)); } catch (e) { return null; }
  },

  remove(id) {
    localStorage.removeItem(this.PREFIX + id);
    this.writeIndex(this.list().filter(m => m.id !== id));
  },

  exportFile(payload) {
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = (payload.meta.name || 'world').replace(/[^\w\- ]+/g, '_') + '.bbpworld.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  },

  // Validates an imported payload and stores it as a new world. Returns the meta or throws.
  importText(text) {
    const p = JSON.parse(text);
    if (!p || !p.meta || typeof p.meta.seed !== 'number' || typeof p.edits !== 'object') throw new Error('Not an Elf Realms world file');
    p.meta.id = this.newId();
    p.meta.name = String(p.meta.name || 'Imported world').slice(0, 32);
    if (!this.save(p)) throw new Error('Browser storage is full');
    return p.meta;
  },

  loadSettings() {
    const def = { renderDist: 6, sensitivity: 1, fov: 75, musicVol: 0.5, fxVol: 0.7, muted: false };
    try { return Object.assign(def, JSON.parse(localStorage.getItem(this.SETTINGS)) || {}); } catch (e) { return def; }
  },

  saveSettings(s) {
    try { localStorage.setItem(this.SETTINGS, JSON.stringify(s)); } catch (e) { /* ignore */ }
  },
};

function parseSeed(text) {
  text = (text || '').trim();
  if (!text) return Math.floor(Math.random() * 4294967296) >>> 0;
  if (/^-?\d+$/.test(text)) return (Number(text) >>> 0);
  return hashString(text);
}
