const Storage = {
  get(key) {
    try {
      return JSON.parse(localStorage.getItem('splitshare_' + key)) || null;
    } catch { return null; }
  },
  set(key, data) {
    try { localStorage.setItem('splitshare_' + key, JSON.stringify(data)); }
    catch(e) { console.error('Storage.set error:', e); }
  },
  remove(key) {
    localStorage.removeItem('splitshare_' + key);
  },
  getGroups() {
    return this.get('groups') || [];
  },
  saveGroups(groups) {
    this.set('groups', groups);
  },
  getSettings() {
    return this.get('settings') || { darkMode: false, currency: 'INR' };
  },
  saveSettings(settings) {
    this.set('settings', settings);
  },
  getCurrentGroupId() {
    return this.get('currentGroupId');
  },
  setCurrentGroupId(id) {
    this.set('currentGroupId', id);
  },
  clearCurrentGroupId() {
    this.remove('currentGroupId');
  },
  getTempGroup() {
    return this.get('tempGroup');
  },
  saveTempGroup(data) {
    this.set('tempGroup', data);
  },
  clearTempGroup() {
    this.remove('tempGroup');
  },
  getGroup(id) {
    const groups = this.getGroups();
    return groups.find(g => g.id === id) || null;
  },
  saveGroup(group) {
    const groups = this.getGroups();
    const idx = groups.findIndex(g => g.id === group.id);
    if (idx > -1) groups[idx] = group;
    else groups.push(group);
    this.saveGroups(groups);
  },
  deleteGroup(id) {
    let groups = this.getGroups();
    groups = groups.filter(g => String(g.id) !== String(id));
    this.saveGroups(groups);
  },
  exportAll() {
    return JSON.stringify({
      groups: this.getGroups(),
      settings: this.getSettings(),
      exportedAt: new Date().toISOString()
    });
  },
  importAll(jsonStr) {
    try {
      const data = JSON.parse(jsonStr);
      if (data.groups) this.saveGroups(data.groups);
      if (data.settings) this.saveSettings(data.settings);
      return true;
    } catch { return false; }
  },
  clearAll() {
    const keys = Object.keys(localStorage).filter(k => k.startsWith('splitshare_'));
    keys.forEach(k => localStorage.removeItem(k));
  }
};
