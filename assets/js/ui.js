const UI = {
  _undoActions: {},
  showToast(message, type = 'info', undoCallback) {
    const container = document.getElementById('toastContainer');
    if (!container) {
      const div = document.createElement('div');
      div.id = 'toastContainer';
      div.className = 'toast-container';
      document.body.appendChild(div);
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icons = { success: 'fa-check-circle', error: 'fa-times-circle', warning: 'fa-exclamation-circle', info: 'fa-info-circle' };
    let undoId;
    if (undoCallback) {
      undoId = 'undo_' + Date.now() + '_' + Math.random().toString(36).substr(2, 3);
      this._undoActions[undoId] = undoCallback;
    }
    toast.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i> ${message}${undoCallback ? `<button class="undo-btn" data-undo-id="${undoId}" style="margin-left:10px;padding:2px 10px;font-size:12px;background:var(--card);border:1px solid var(--border);border-radius:6px;cursor:pointer">Undo</button>` : ''} <button class="toast-close" onclick="this.parentElement.remove()">&times;</button>`;
    document.getElementById('toastContainer').appendChild(toast);
    const undoBtn = toast.querySelector('.undo-btn');
    if (undoBtn) {
      undoBtn.addEventListener('click', function () {
        const id = this.dataset.undoId;
        if (UI._undoActions[id]) { UI._undoActions[id](); delete UI._undoActions[id]; }
        toast.remove();
      });
    }
    setTimeout(() => {
      if (undoId) delete UI._undoActions[undoId];
      toast.classList.add('removing');
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  },
  showLoader() {
    let loader = document.getElementById('loaderOverlay');
    if (!loader) {
      loader = document.createElement('div');
      loader.id = 'loaderOverlay';
      loader.className = 'loader-overlay';
      loader.innerHTML = '<div class="loader"></div>';
      document.body.appendChild(loader);
    }
    loader.classList.add('active');
  },
  hideLoader() {
    const loader = document.getElementById('loaderOverlay');
    if (loader) loader.classList.remove('active');
  },
  showConfirm(message) {
    let dialog = document.getElementById('confirmDialog');

    if (!dialog) {
      dialog = document.createElement('div');
      dialog.id = 'confirmDialog';
      dialog.className = 'confirm-dialog';
      dialog.innerHTML = `
      <div class="confirm-box">
        <h3>Confirm</h3>
        <p id="confirmMessage">Are you sure?</p>
        <div class="confirm-actions">
          <button class="btn btn-outline" id="confirmCancel">Cancel</button>
          <button class="btn btn-danger" id="confirmOk">Delete</button>
        </div>
      </div>`;
      document.body.appendChild(dialog);
    }

    const messageEl = document.getElementById('confirmMessage');

    if (messageEl) {
      messageEl.textContent = message;
    }

    dialog.classList.add('active');

    console.log("dialog:", dialog);
    console.log("confirmOk:", document.getElementById('confirmOk'));
    console.log("confirmCancel:", document.getElementById('confirmCancel'));

    return new Promise(resolve => {
      document.getElementById('confirmOk').onclick = () => {
        dialog.classList.remove('active');
        resolve(true);
      };

      document.getElementById('confirmCancel').onclick = () => {
        dialog.classList.remove('active');
        resolve(false);
      };

      dialog.onclick = (e) => {
        if (e.target === dialog) {
          dialog.classList.remove('active');
          resolve(false);
        }
      };
    });
  },
  initSidebar() {
    const currentPage = Utils.getCurrentPage();
    document.querySelectorAll('.sidebar-menu a').forEach(a => {
      const href = a.getAttribute('href');
      if (href === currentPage) a.classList.add('active');
    });
    const toggle = document.getElementById('sidebarToggle');
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebarOverlay');
    if (toggle && sidebar) {
      toggle.addEventListener('click', () => {
        sidebar.classList.toggle('open');
        if (overlay) overlay.classList.toggle('active');
      });
    }
    if (overlay && sidebar) {
      overlay.addEventListener('click', () => {
        sidebar.classList.remove('open');
        overlay.classList.remove('active');
      });
    }
  },
  initTooltip() {
    document.querySelectorAll('[data-tooltip]').forEach(el => {
      el.addEventListener('mouseenter', e => {
        const tip = document.createElement('div');
        tip.className = 'tooltip';
        tip.textContent = el.dataset.tooltip;
        tip.style.cssText = 'position:fixed;background:#111;color:#fff;padding:4px 10px;border-radius:6px;font-size:12px;z-index:9999;pointer-events:none';
        document.body.appendChild(tip);
        const rect = el.getBoundingClientRect();
        tip.style.left = rect.left + rect.width / 2 - tip.offsetWidth / 2 + 'px';
        tip.style.top = rect.top - tip.offsetHeight - 8 + 'px';
        el._tip = tip;
      });
      el.addEventListener('mouseleave', () => {
        if (el._tip) { el._tip.remove(); el._tip = null; }
      });
    });
  }
};
