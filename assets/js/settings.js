const SettingsManager = {
  init() {
    const settings = Storage.getSettings();
    if (settings.darkMode) this.enableDarkMode();
    this.renderSettings();
  },
  toggleDarkMode() {
    const settings = Storage.getSettings();
    settings.darkMode = !settings.darkMode;
    Storage.saveSettings(settings);
    if (settings.darkMode) this.enableDarkMode();
    else this.disableDarkMode();
    UI.showToast(settings.darkMode ? 'Dark mode enabled' : 'Light mode enabled', 'info');
  },
  enableDarkMode() {
    document.documentElement.setAttribute('data-theme', 'dark');
  },
  disableDarkMode() {
    document.documentElement.removeAttribute('data-theme');
  },
  renderSettings() {
    const container = document.getElementById('settingsContent');
    if (!container) return;
    const settings = Storage.getSettings();
    container.innerHTML = `
      <div class="card mb-20">
        <h3 class="mb-20"><i class="fas fa-palette"></i> Appearance</h3>
        <div class="flex-between">
          <div><strong>Dark Mode</strong><br><span class="text-light">Toggle dark/light theme</span></div>
          <label class="toggle">
            <input type="checkbox" id="darkModeToggle" ${settings.darkMode ? 'checked' : ''}>
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>
      <div class="card mb-20">
        <h3 class="mb-20"><i class="fas fa-currency"></i> Currency</h3>
        <div class="form-group">
          <label>Default Currency</label>
          <select id="currencySelect">
            <option value="INR" ${settings.currency === 'INR' ? 'selected' : ''}>₹ INR - Indian Rupee</option>
            <option value="USD" ${settings.currency === 'USD' ? 'selected' : ''}>$ USD - US Dollar</option>
            <option value="EUR" ${settings.currency === 'EUR' ? 'selected' : ''}>€ EUR - Euro</option>
            <option value="GBP" ${settings.currency === 'GBP' ? 'selected' : ''}>£ GBP - British Pound</option>
            <option value="JPY" ${settings.currency === 'JPY' ? 'selected' : ''}>¥ JPY - Japanese Yen</option>
          </select>
        </div>
      </div>
      <div class="card mb-20">
        <h3 class="mb-20"><i class="fas fa-database"></i> Data Management</h3>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
          <button class="btn btn-primary" onclick="SettingsManager.exportData()"><i class="fas fa-download"></i> Export JSON</button>
          <button class="btn btn-outline" onclick="SettingsManager.importData()"><i class="fas fa-upload"></i> Import JSON</button>
          <button class="btn btn-danger" onclick="SettingsManager.clearAllData()"><i class="fas fa-trash"></i> Delete All Data</button>
          <button class="btn btn-warning" onclick="SettingsManager.resetApp()"><i class="fas fa-rotate"></i> Reset App</button>
        </div>
        <input type="file" id="importFileInput" accept=".json" style="display:none" onchange="SettingsManager.handleImport(event)">
      </div>
      <div class="card">
        <h3 class="mb-20"><i class="fas fa-info-circle"></i> About</h3>
        <p class="text-light">SplitShare v1.0 · Expense Sharing App</p>
        <p class="text-light">Built with HTML, CSS & Vanilla JavaScript</p>
      </div>`;

    document.getElementById('darkModeToggle')?.addEventListener('change', () => this.toggleDarkMode());
    document.getElementById('currencySelect')?.addEventListener('change', (e) => {
      const settings = Storage.getSettings();
      settings.currency = e.target.value;
      Storage.saveSettings(settings);
      UI.showToast('Currency updated', 'success');
    });
  },
  exportData() {
    const data = Storage.exportAll();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'splitshare-data.json';
    a.click();
    URL.revokeObjectURL(url);
    UI.showToast('Data exported!', 'success');
  },
  importData() {
    document.getElementById('importFileInput')?.click();
  },
  handleImport(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      if (Storage.importAll(e.target.result)) {
        UI.showToast('Data imported successfully!', 'success');
        setTimeout(() => window.location.reload(), 1000);
      } else {
        UI.showToast('Invalid JSON file', 'error');
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  },
  async clearAllData() {
    const confirmed = await UI.showConfirm('Delete ALL data? This cannot be undone!');
    if (!confirmed) return;
    Storage.clearAll();
    UI.showToast('All data deleted', 'success');
    setTimeout(() => window.location.reload(), 1000);
  },
  async resetApp() {
    const confirmed = await UI.showConfirm('Reset app to default settings? All data will be lost!');
    if (!confirmed) return;
    Storage.clearAll();
    Storage.saveSettings({ darkMode: false, currency: 'INR' });
    UI.showToast('App reset', 'success');
    setTimeout(() => window.location.reload(), 1000);
  }
};
