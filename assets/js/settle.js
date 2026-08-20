const SettleManager = {
  showSettleModal(groupId) {
    const group = GroupManager.getGroup(groupId);
    if (!group) return;
    const { members } = BalanceManager.calculateBalances(groupId);
    const debtors = members.filter(m => m.net < 0);
    const creditors = members.filter(m => m.net > 0);

    const modal = document.getElementById('settleModal');
    if (!modal) return;
    document.getElementById('settleGroupId').value = groupId;

    const fromSelect = document.getElementById('settleFrom');
    fromSelect.innerHTML = '<option value="">Select who pays</option>' +
      debtors.map(m => `<option value="${m.id}">${m.name} (owes ${Utils.formatCurrency(Math.abs(m.net), group.currency)})</option>`).join('');

    const toSelect = document.getElementById('settleTo');
    toSelect.innerHTML = '<option value="">Select who receives</option>' +
      creditors.map(m => `<option value="${m.id}">${m.name} (gets ${Utils.formatCurrency(m.net, group.currency)})</option>`).join('');

    document.getElementById('settleAmount').value = '';
    modal.classList.add('active');
  },
  saveSettlement() {
    const groupId = document.getElementById('settleGroupId').value;
    const from = document.getElementById('settleFrom').value;
    const to = document.getElementById('settleTo').value;
    const amount = parseFloat(document.getElementById('settleAmount').value);

    if (!from || !to) { UI.showToast('Select both parties', 'error'); return; }
    if (from === to) { UI.showToast('Cannot settle with yourself', 'error'); return; }
    if (!amount || amount <= 0) { UI.showToast('Enter valid amount', 'error'); return; }

    const group = GroupManager.getGroup(groupId);
    if (!group) return;

    group.settlements = group.settlements || [];
    group.settlements.push({
      id: Utils.generateId(),
      from,
      to,
      amount,
      date: new Date().toISOString().split('T')[0],
      createdAt: new Date().toISOString()
    });

    Storage.saveGroup(group);
    document.getElementById('settleModal').classList.remove('active');
    UI.showToast('Settlement recorded!', 'success');

    if (document.getElementById('balancesView')) BalanceManager.renderBalances(groupId, 'balancesView');
    if (typeof renderDashboard === 'function') renderDashboard();
  },
  renderSettlementHistory(groupId, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const group = GroupManager.getGroup(groupId);
    if (!group) return;
    const settlements = group.settlements || [];
    if (settlements.length === 0) {
      container.innerHTML = '<div class="empty-state"><i class="fas fa-handshake"></i><h3>No Settlements Yet</h3></div>';
      return;
    }
    const members = group.members || [];
    let html = '<div class="table-container"><div class="table-responsive"><table><thead><tr><th>Date</th><th>From</th><th>To</th><th>Amount</th></tr></thead><tbody>';
    settlements.reverse().forEach(s => {
      const fromName = members.find(m => m.id === s.from)?.name || 'Unknown';
      const toName = members.find(m => m.id === s.to)?.name || 'Unknown';
      html += `<tr><td>${Utils.formatDate(s.date)}</td><td>${fromName}</td><td>${toName}</td><td style="font-weight:600">${Utils.formatCurrency(s.amount, group.currency)}</td></tr>`;
    });
    html += '</tbody></table></div></div>';
    container.innerHTML = html;
  }
};
