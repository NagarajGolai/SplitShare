document.addEventListener('DOMContentLoaded', function() {
  try {
  UI.initSidebar();
  SettingsManager.init();

  const groupId = Utils.getGroupIdFromUrl() || Storage.getCurrentGroupId();
  if (groupId) {
    Storage.setCurrentGroupId(groupId);
  }

  const page = Utils.getCurrentPage();
  switch (page) {
    case 'index.html':
      renderHomeSummary();
      break;
    case 'dashboard.html':
      renderDashboard();
      break;
    case 'groups.html':
      GroupManager.renderGroups('groupsContainer', true);
      const searchInput = document.getElementById('groupSearch');
      if (searchInput) {
        searchInput.addEventListener('input', Utils.debounce(function() {
          const q = this.value.toLowerCase();
          const groups = GroupManager.getAllGroups().filter(g => g.name.toLowerCase().includes(q));
          const container = document.getElementById('groupsContainer');
          if (container) {
            if (groups.length === 0) {
              container.innerHTML = '<div class="empty-state"><i class="fas fa-search"></i><h3>No groups found</h3></div>';
              return;
            }
            container.innerHTML = '<div class="group-cards">' + groups.map(g => GroupManager.renderGroupCard(g)).join('') + '</div>';
          }
        }, 300));
      }
      break;
    case 'expenses.html':
      if (groupId) {
        document.getElementById('expenseGroupName').textContent = GroupManager.getGroup(groupId)?.name || 'Expenses';
        ExpenseManager.renderExpenseTable(groupId, 'expenseTable');
        setupExpenseFilters(groupId);
      }
      break;
    case 'balances.html':
      const balMsg = document.getElementById('noGroupBalMsg');
      if (balMsg) balMsg.style.display = groupId ? 'none' : 'block';
      if (groupId) {
        BalanceManager.renderBalances(groupId, 'balancesView');
      }
      break;
    case 'settle-up.html':
      if (groupId) {
        SettleManager.renderSettlementHistory(groupId, 'settlementHistory');
        if (document.getElementById('settleBalances')) {
          BalanceManager.renderBalances(groupId, 'settleBalances');
        }
      }
      break;
    case 'reports.html':
      if (groupId) {
        ReportManager.generateReports(groupId, 'reportsContent');
      }
      break;
  }

  const createGroupBtn = document.getElementById('createGroupBtn');
  if (createGroupBtn) {
    createGroupBtn.addEventListener('click', function() {
      const name = document.getElementById('groupName').value.trim();
      const description = document.getElementById('groupDescription').value.trim();
      const memberCount = parseInt(document.getElementById('memberCount').value);
      const currency = document.getElementById('currency').value;

      if (!name) { UI.showToast('Enter group name', 'error'); return; }
      if (!memberCount || memberCount < 1) { UI.showToast('Enter valid member count', 'error'); return; }

      GroupManager.createGroup(name, description, memberCount, currency);
      window.location.href = 'add-members.html';
    });
  }

  const memberForm = document.getElementById('memberForm');
  if (memberForm) {
    const tempGroup = Storage.getTempGroup();
    if (tempGroup) {
      MemberManager.renderMemberCards('memberCards', tempGroup.members);
    } else {
      window.location.href = 'create-group.html';
    }

    document.getElementById('addMemberBtn')?.addEventListener('click', function() {
      const container = document.getElementById('memberCards');
      const cards = container.querySelectorAll('.member-card');
      const members = [];
      cards.forEach(card => {
        members.push({
          id: card.dataset.id || Utils.generateId(),
          name: card.querySelector('.member-name').value
        });
      });
      members.push({ id: Utils.generateId(), name: '' });
      MemberManager.renderMemberCards('memberCards', members);
    });

    document.getElementById('nextBtn')?.addEventListener('click', function() {
      const members = MemberManager.collectMembers('memberCards');
      if (members.length === 0) { UI.showToast('Add at least one member', 'error'); return; }
      const tempGroup = Storage.getTempGroup();
      if (tempGroup) {
        tempGroup.members = members;
        Storage.saveTempGroup(tempGroup);
        window.location.href = 'review-group.html';
      }
    });

    document.getElementById('backBtn')?.addEventListener('click', function() {
      window.location.href = 'create-group.html';
    });
  }

  const reviewGroup = document.getElementById('reviewGroup');
  if (reviewGroup) {
    const tempGroup = Storage.getTempGroup();
    if (!tempGroup) { window.location.href = 'create-group.html'; return; }

    document.getElementById('reviewGroupName').textContent = tempGroup.name || 'Unnamed Group';
    document.getElementById('reviewDescription').textContent = tempGroup.description || 'No description';
    document.getElementById('reviewCurrency').textContent = tempGroup.currency || 'INR';
    document.getElementById('reviewMemberCount').textContent = tempGroup.members.length;

    const memberList = document.getElementById('reviewMemberList');
    memberList.innerHTML = tempGroup.members.map((m, idx) => `
      <div class="review-item">
        <span class="label">${idx + 1}. ${m.name || 'Unnamed'}</span>
      </div>
    `).join('');

    document.getElementById('createGroupBtn')?.addEventListener('click', function() {
      GroupManager.saveGroup(tempGroup);
      Storage.setCurrentGroupId(tempGroup.id);
      UI.showToast('Group created successfully!', 'success');
      setTimeout(() => window.location.href = 'dashboard.html?id=' + tempGroup.id, 500);
    });

    document.getElementById('reviewBackBtn')?.addEventListener('click', function() {
      window.location.href = 'add-members.html';
    });
  }

  const expenseModal = document.getElementById('expenseModal');
  if (expenseModal) {
    document.getElementById('expenseModalClose')?.addEventListener('click', () => expenseModal.classList.remove('active'));
    expenseModal.addEventListener('click', (e) => { if (e.target === expenseModal) expenseModal.classList.remove('active'); });
  }

  const settleModal = document.getElementById('settleModal');
  if (settleModal) {
    document.getElementById('settleModalClose')?.addEventListener('click', () => settleModal.classList.remove('active'));
    settleModal.addEventListener('click', (e) => { if (e.target === settleModal) settleModal.classList.remove('active'); });
  }

  // Keyboard shortcuts
  document.addEventListener('keydown', function(e) {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
    }
    if (e.key === 'Enter') {
      const activeModal = document.querySelector('.modal-overlay.active');
      if (activeModal) {
        const saveBtn = activeModal.querySelector('[onclick*="saveExpense"], [onclick*="saveSettlement"]');
        if (saveBtn) saveBtn.click();
      }
    }
  });
  } catch(e) { console.error('App Error:', e); }

  // PWA: register service worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(function() {});
  }

  // Add manifest link if not present
  if (!document.querySelector('link[rel="manifest"]')) {
    var link = document.createElement('link');
    link.rel = 'manifest';
    link.href = 'manifest.json';
    document.head.appendChild(link);
  }
});

function setupExpenseFilters(groupId) {
  const searchInput = document.getElementById('expenseSearch');
  const categoryFilter = document.getElementById('categoryFilter');
  const sortSelect = document.getElementById('sortExpenses');

  const applyFilters = () => {
    ExpenseManager.renderExpenseTable(groupId, 'expenseTable', {
      search: searchInput?.value || '',
      category: categoryFilter?.value || '',
      sort: sortSelect?.value || ''
    });
  };

  if (searchInput) searchInput.addEventListener('input', Utils.debounce(applyFilters, 300));
  if (categoryFilter) categoryFilter.addEventListener('change', applyFilters);
  if (sortSelect) sortSelect.addEventListener('change', applyFilters);
}

function selectGroup(groupId) {
  Storage.setCurrentGroupId(groupId);
  window.location.href = 'dashboard.html?id=' + groupId;
}
