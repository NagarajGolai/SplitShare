const renderDashboard = () => {
  const groupId = Storage.getCurrentGroupId();
  if (!groupId) {
    document.getElementById('dashboardContent').innerHTML = `
      <div class="empty-state">
        <i class="fas fa-arrow-left"></i>
        <h3>No Group Selected</h3>
        <p>Select a group from the Groups page or create a new one.</p>
        <a href="groups.html" class="btn btn-primary mt-20">View Groups</a>
      </div>`;
    return;
  }

  const group = GroupManager.getGroup(groupId);
  if (!group) {
    document.getElementById('dashboardContent').innerHTML = `
      <div class="empty-state"><i class="fas fa-exclamation-triangle"></i><h3>Group Not Found</h3></div>`;
    return;
  }

  const expenses = group.expenses || [];
  const settlements = group.settlements || [];
  const members = group.members || [];
  const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
  const memberCount = members.length;
  const expenseCount = expenses.length;

  let youOwe = 0, youAreOwed = 0;
  members.forEach(m => {
    const { net } = Utils.getMemberBalance(m.id, group);
    if (net < 0) youOwe += Math.abs(net);
    else youAreOwed += net;
  });

  let html = '';

  // Stats Cards
  html += '<div class="stats-grid">';
  html += `<div class="stat-card primary"><div class="stat-icon primary"><i class="fas fa-receipt"></i></div><div class="stat-value">${Utils.formatCurrency(totalExpenses, group.currency)}</div><div class="stat-label">Total Expenses</div></div>`;
  html += `<div class="stat-card danger"><div class="stat-icon danger"><i class="fas fa-arrow-up"></i></div><div class="stat-value">${Utils.formatCurrency(youOwe, group.currency)}</div><div class="stat-label">You Owe</div></div>`;
  html += `<div class="stat-card success"><div class="stat-icon success"><i class="fas fa-arrow-down"></i></div><div class="stat-value">${Utils.formatCurrency(youAreOwed, group.currency)}</div><div class="stat-label">You Are Owed</div></div>`;
  html += `<div class="stat-card warning"><div class="stat-icon warning"><i class="fas fa-users"></i></div><div class="stat-value">${memberCount}</div><div class="stat-label">Members · ${expenseCount} Expenses</div></div>`;
  html += '</div>';

  // Activity Feed - unified timeline
  html += '<div class="card mt-20"><h3 class="mb-20"><i class="fas fa-stream"></i> Recent Activity</h3>';
  const activities = [];
  expenses.forEach(e => {
    const paidBy = members.find(m => m.id === e.paidBy)?.name || 'Unknown';
    activities.push({
      date: e.date,
      time: e.createdAt || e.date,
      type: 'expense',
      icon: 'fa-receipt',
      color: Utils.getCategoryColor(e.category),
      html: `<strong>${paidBy}</strong> paid <strong>${Utils.formatCurrency(e.amount, group.currency)}</strong> for <em>${e.title}</em>`
    });
  });
  settlements.forEach(s => {
    const fromName = members.find(m => m.id === s.from)?.name || 'Unknown';
    const toName = members.find(m => m.id === s.to)?.name || 'Unknown';
    activities.push({
      date: s.date,
      time: s.createdAt || s.date,
      type: 'settlement',
      icon: 'fa-handshake',
      color: '#22C55E',
      html: `<strong>${fromName}</strong> settled <strong>${Utils.formatCurrency(s.amount, group.currency)}</strong> with <strong>${toName}</strong>`
    });
  });
  activities.sort((a, b) => new Date(b.time) - new Date(a.time));

  if (activities.length === 0) {
    html += '<div class="empty-state" style="padding:30px 20px"><i class="fas fa-calendar"></i><h3>No Activity Yet</h3><p>Add your first expense to get started.</p></div>';
  } else {
    html += '<div style="max-height:350px;overflow-y:auto">';
    activities.slice(0, 15).forEach(a => {
      html += `<div style="display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--border)">
        <div style="width:36px;height:36px;border-radius:50%;background:${a.color}15;color:${a.color};display:flex;align-items:center;justify-content:center;flex-shrink:0"><i class="fas ${a.icon}"></i></div>
        <div style="flex:1;font-size:14px">${a.html}</div>
        <div style="font-size:12px;color:var(--text-light);white-space:nowrap">${Utils.formatDate(a.date)}</div>
      </div>`;
    });
    html += '</div>';
  }
  html += '</div>';

  // Who Owes Whom - Detailed
  const memberBalances = members.map(m => {
    const { net } = Utils.getMemberBalance(m.id, group);
    return { ...m, net };
  });
  const creditors = memberBalances.filter(m => m.net > 0);
  const debtors = memberBalances.filter(m => m.net < 0);
  const transactions = Utils.simplifyDebts(group);

  html += '<div class="card mt-20"><h3 class="mb-20"><i class="fas fa-exchange-alt"></i> Who Owes Whom</h3>';

  // Mini summary stat cards
  html += '<div class="stats-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:16px">';
  html += `<div class="stat-card success"><div class="stat-value">${Utils.formatCurrency(creditors.reduce((s,m) => s + m.net, 0), group.currency)}</div><div class="stat-label">To Receive</div></div>`;
  html += `<div class="stat-card danger"><div class="stat-value">${Utils.formatCurrency(Math.abs(debtors.reduce((s,m) => s + m.net, 0)), group.currency)}</div><div class="stat-label">To Pay</div></div>`;
  html += `<div class="stat-card warning"><div class="stat-value">${transactions.length}</div><div class="stat-label">Payments Needed</div></div>`;
  html += '</div>';

  // Per-member net status
  html += '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin-bottom:16px">';
  memberBalances.forEach(m => {
    const cls = m.net > 0 ? 'text-success' : m.net < 0 ? 'text-danger' : 'text-light';
    const label = m.net > 0 ? 'gets back' : m.net < 0 ? 'owes' : 'settled';
    html += `<div style="padding:10px;background:var(--bg);border-radius:10px;text-align:center">
      <div style="font-weight:600;font-size:14px">${m.name}</div>
      <div class="${cls}" style="font-weight:700;font-size:15px">${m.net >= 0 ? '+' : ''}${Utils.formatCurrency(m.net, group.currency)}</div>
      <div style="font-size:11px;color:var(--text-light)">${label}</div>
    </div>`;
  });
  html += '</div>';

  // Simplified debts table
  if (transactions.length > 0) {
    html += '<div class="table-container"><div class="table-responsive"><table><thead><tr><th>From</th><th>To</th><th>Amount</th><th>Actions</th></tr></thead><tbody>';
    transactions.forEach(t => {
      html += `<tr>
        <td><strong>${t.fromName}</strong></td>
        <td><strong>${t.toName}</strong></td>
        <td style="font-weight:700;color:var(--danger)">${Utils.formatCurrency(t.amount, group.currency)}</td>
        <td>
          <button class="btn btn-sm btn-warning" onclick="copyReminder('${t.from}','${t.to}',${t.amount},'${group.id}')" title="Copy reminder"><i class="fas fa-copy"></i></button>
          <button class="btn btn-sm btn-success" onclick="quickSettle('${group.id}','${t.from}','${t.to}',${t.amount})" title="Settle now" style="margin-left:4px"><i class="fas fa-handshake"></i></button>
        </td>
      </tr>`;
    });
    html += '</tbody></table></div></div>';
  } else {
    html += '<p class="text-light">All settled up!</p>';
  }
  html += `<div style="margin-top:10px"><a href="balances.html?id=${group.id}" class="btn btn-sm btn-outline"><i class="fas fa-calculator"></i> Full Details</a></div>`;
  html += '</div>';

  // Quick Actions + Recent Expenses side by side
  html += '<div class="dashboard-grid mt-20">';

  // Recent Expenses
  html += '<div class="card"><h3 class="mb-20"><i class="fas fa-clock"></i> Recent Expenses</h3><div id="recentExpensesList">';
  const recent = [...expenses].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
  if (recent.length === 0) {
    html += '<p class="text-light">No expenses yet</p>';
  } else {
    html += '<div class="recent-expenses-list">';
    recent.forEach(e => {
      const paidBy = members.find(m => m.id === e.paidBy)?.name || 'Unknown';
      const catColor = Utils.getCategoryColor(e.category);
      const catIcon = Utils.getCategoryIcon(e.category);
      html += `<div class="recent-expense-item" onclick="ExpenseManager.showSplitPopup('${group.id}','${e.id}')" style="cursor:pointer">
        <div class="expense-info">
          <div class="expense-cat-icon" style="background:${catColor}15;color:${catColor}"><i class="fas ${catIcon}"></i></div>
          <div><div class="expense-title">${e.title}</div><div class="expense-date">${Utils.formatDate(e.date)} · ${paidBy}</div></div>
        </div>
        <div class="expense-amount">${Utils.formatCurrency(e.amount, group.currency)}</div>
      </div>`;
    });
    html += '</div>';
  }
  html += '</div></div>';

  // Quick Actions
  html += '<div class="card"><h3 class="mb-20"><i class="fas fa-bolt"></i> Quick Actions</h3><div class="quick-actions">';
  html += `<button class="quick-action-btn" onclick="ExpenseManager.showAddExpense('${group.id}')"><i class="fas fa-plus-circle"></i> Add Expense</button>`;
  html += `<button class="quick-action-btn" onclick="window.location.href='expenses.html'"><i class="fas fa-list"></i> View Expenses</button>`;
  html += `<button class="quick-action-btn" onclick="window.location.href='balances.html'"><i class="fas fa-scale-balanced"></i> Balances</button>`;
  html += `<button class="quick-action-btn" onclick="window.location.href='settle-up.html'"><i class="fas fa-handshake"></i> Settle Up</button>`;
  html += `<button class="quick-action-btn" onclick="window.location.href='reports.html'"><i class="fas fa-chart-bar"></i> Reports</button>`;
  html += `<button class="quick-action-btn" onclick="window.location.href='groups.html'"><i class="fas fa-users"></i> Manage Groups</button>`;
  html += '</div></div></div>';

  // Groups
  html += '<div class="card mt-20"><h3 class="mb-20"><i class="fas fa-layer-group"></i> All Groups</h3><div id="dashboardGroups">';
  const allGroups = GroupManager.getAllGroups();
  if (allGroups.length === 0) {
    html += '<p class="text-light">No groups</p>';
  } else {
    html += '<div class="group-cards">';
    allGroups.forEach(g => {
      const gStats = GroupManager.getGroupStats(g.id);
      html += `<div class="group-card ${g.id === group.id ? 'active' : ''}" onclick="window.location.href='dashboard.html?id=${g.id}'" style="${g.id === group.id ? 'border:2px solid var(--primary)' : ''}">
        <div class="flex-between"><div class="group-name">${g.name}</div><span class="badge badge-primary">${g.currency}</span></div>
        <div class="group-meta"><span><i class="fas fa-users"></i> ${gStats.memberCount} members</span><span><i class="fas fa-receipt"></i> ${gStats.expenseCount} expenses</span></div>
        <div class="group-balance">Total: <strong>${Utils.formatCurrency(gStats.totalExpenses, g.currency)}</strong></div>
        <div style="font-size:12px;color:var(--text-light);margin-top:4px">${g.description || ''}</div>
      </div>`;
    });
    html += '</div>';
  }
  html += '</div></div>';

  // Split Popup Modal
  html += '<div id="splitPopupModal" class="modal-overlay"><div class="modal" style="max-width:400px"><div class="modal-header"><h2>Split Details</h2><button class="modal-close" onclick="document.getElementById(\'splitPopupModal\').classList.remove(\'active\')">&times;</button></div><div id="splitPopupContent"></div></div></div>';

  document.getElementById('dashboardContent').innerHTML = html;

  // Setup split popup close on overlay click
  const splitPopup = document.getElementById('splitPopupModal');
  if (splitPopup) {
    splitPopup.addEventListener('click', function(e) {
      if (e.target === splitPopup) splitPopup.classList.remove('active');
    });
  }
}

async function quickSettle(groupId, fromId, toId, amount) {
  const group = GroupManager.getGroup(groupId);
  if (!group) return;
  const fromName = group.members.find(m => m.id === fromId)?.name || 'Unknown';
  const toName = group.members.find(m => m.id === toId)?.name || 'Unknown';
  const confirmed = await UI.showConfirm(`Record settlement: ${Utils.formatCurrency(amount, group.currency)} from ${fromName} to ${toName}?`);
  if (!confirmed) return;
  group.settlements = group.settlements || [];
  group.settlements.push({
    id: Utils.generateId(),
    from: fromId,
    to: toId,
    amount,
    date: new Date().toISOString().split('T')[0],
    createdAt: new Date().toISOString()
  });
  Storage.saveGroup(group);
  UI.showToast('Settlement recorded!', 'success');
  renderDashboard();
}

const renderHomeSummary = () => {
  const container = document.getElementById('homeSummary');
  if (!container) return;
  const groups = GroupManager.getAllGroups();
  const totalGroups = groups.length;
  const totalExpenses = groups.reduce((s, g) => s + (g.expenses || []).reduce((s2, e) => s2 + e.amount, 0), 0);
  const totalMembers = groups.reduce((s, g) => s + (g.members || []).length, 0);
  const totalSettlements = groups.reduce((s, g) => s + (g.settlements || []).length, 0);
  const currency = Storage.getSettings().currency || 'INR';

  let html = `<div class="stats-grid">
    <div class="stat-card primary"><div class="stat-value">${totalGroups}</div><div class="stat-label">Total Groups</div></div>
    <div class="stat-card warning"><div class="stat-value">${totalMembers}</div><div class="stat-label">Total Members</div></div>
    <div class="stat-card success"><div class="stat-value">${Utils.formatCurrency(totalExpenses, currency)}</div><div class="stat-label">Total Expenses</div></div>
    <div class="stat-card danger"><div class="stat-value">${totalSettlements}</div><div class="stat-label">Settlements</div></div>
  </div>`;

  html += '<div class="dashboard-grid mt-20">';
  html += '<div class="card"><h3 class="mb-20"><i class="fas fa-layer-group"></i> Your Groups</h3><div id="groupsContainer">';
  if (totalGroups === 0) {
    html += '<div class="empty-state" style="padding:20px"><i class="fas fa-users"></i><h3>No Groups Yet</h3><p>Create your first group</p></div>';
  } else {
    html += '<div class="group-cards">';
    groups.forEach(g => {
      const gStats = GroupManager.getGroupStats(g.id);
      html += `<div class="group-card ${g.archived ? 'archived' : ''}" onclick="window.location.href='dashboard.html?id=${g.id}'" style="cursor:pointer">
        <div class="flex-between"><div class="group-name">${g.name}</div><span class="badge badge-primary">${g.currency}</span></div>
        <div class="group-meta"><span><i class="fas fa-users"></i> ${gStats.memberCount}</span><span><i class="fas fa-receipt"></i> ${gStats.expenseCount}</span></div>
        <div class="group-balance">Total: <strong>${Utils.formatCurrency(gStats.totalExpenses, g.currency)}</strong></div>
      </div>`;
    });
    html += '</div>';
  }
  html += '</div></div>';

  html += '<div class="card"><h3 class="mb-20"><i class="fas fa-bolt"></i> Quick Actions</h3><div class="quick-actions">';
  html += '<a href="create-group.html" class="quick-action-btn"><i class="fas fa-plus-circle"></i> Create Group</a>';
  html += '<a href="groups.html" class="quick-action-btn"><i class="fas fa-users"></i> Manage Groups</a>';
  html += '<a href="expenses.html" class="quick-action-btn"><i class="fas fa-receipt"></i> View Expenses</a>';
  html += '<a href="reports.html" class="quick-action-btn"><i class="fas fa-chart-bar"></i> Reports</a>';
  html += '</div></div></div>';

  container.innerHTML = html;
}
