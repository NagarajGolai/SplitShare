const BalanceManager = {
  calculateBalances(groupId) {
    const group = GroupManager.getGroup(groupId);
    if (!group) return { members: [], transactions: [] };
    const members = group.members || [];
    const memberBalances = members.map(m => {
      const { owes, owed, net } = Utils.getMemberBalance(m.id, group);
      return {
        id: m.id,
        name: m.name,
        net: net,
        owes,
        owed
      };
    });
    const transactions = Utils.simplifyDebts(group);
    return { members: memberBalances, transactions };
  },

  getExpenseSplits(groupId) {
    const group = GroupManager.getGroup(groupId);
    if (!group) return [];
    const members = group.members || [];
    return (group.expenses || []).map(exp => {
      const payer = members.find(m => m.id === exp.paidBy);
      const splitDetails = (exp.selectedMembers || []).map(mId => {
        const m = members.find(mm => mm.id === mId);
        const share = exp.splits ? (exp.splits[mId] || 0) : 0;
        return {
          memberId: mId,
          memberName: m ? m.name : 'Unknown',
          share: share,
          isPayer: mId === exp.paidBy
        };
      });
      return {
        id: exp.id,
        title: exp.title,
        amount: exp.amount,
        category: exp.category,
        date: exp.date,
        paidBy: exp.paidBy,
        paidByName: payer ? payer.name : 'Unknown',
        splitType: exp.splitType,
        splits: splitDetails
      };
    });
  },

  getMemberExpenseDetail(memberId, groupId) {
    const group = GroupManager.getGroup(groupId);
    if (!group) return { paid: [], owes: [] };
    const expenses = group.expenses || [];
    const paid = [];
    const owes = [];

    expenses.forEach(exp => {
      if (exp.paidBy === memberId) {
        const ownShare = exp.splits ? (exp.splits[memberId] || 0) : 0;
        paid.push({
          title: exp.title,
          amount: exp.amount,
          ownShare: ownShare,
          othersShare: exp.amount - ownShare,
          date: exp.date
        });
      }
      if (exp.splits && exp.splits[memberId] && exp.paidBy !== memberId) {
        owes.push({
          title: exp.title,
          amount: exp.splits[memberId],
          paidBy: exp.paidBy,
          date: exp.date
        });
      }
    });

    return { paid, owes };
  },

  renderBalances(groupId, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const group = GroupManager.getGroup(groupId);
    if (!group) { container.innerHTML = ''; return; }
    const { members, transactions } = this.calculateBalances(groupId);
    const expenseSplits = this.getExpenseSplits(groupId);
    const expenses = group.expenses || [];

    if (members.length === 0) {
      container.innerHTML = '<div class="empty-state"><i class="fas fa-calculator"></i><h3>No Members</h3></div>';
      return;
    }

    let html = '';

    // Summary Cards
    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
    const creditors = members.filter(m => m.net > 0);
    const debtors = members.filter(m => m.net < 0);
    html += `<div class="stats-grid" style="grid-template-columns:repeat(4,1fr)">
      <div class="stat-card primary"><div class="stat-value">${Utils.formatCurrency(totalExpenses, group.currency)}</div><div class="stat-label">Total Expenses</div></div>
      <div class="stat-card success"><div class="stat-value">${Utils.formatCurrency(creditors.reduce((s,m) => s + m.net, 0), group.currency)}</div><div class="stat-label">Total to Receive</div></div>
      <div class="stat-card danger"><div class="stat-value">${Utils.formatCurrency(Math.abs(debtors.reduce((s,m) => s + m.net, 0)), group.currency)}</div><div class="stat-label">Total to Pay</div></div>
      <div class="stat-card warning"><div class="stat-value">${expenses.length}</div><div class="stat-label">Total Expenses Count</div></div>
    </div>`;

    // Who Owes Whom - Simplified
    if (transactions.length > 0) {
      html += '<div class="card mt-20"><h3 class="mb-20"><i class="fas fa-exchange-alt"></i> Who Owes Whom</h3>';
      html += '<div class="table-container"><div class="table-responsive"><table><thead><tr><th>From</th><th>To</th><th>Amount</th><th>Remind</th></tr></thead><tbody>';
      transactions.forEach(t => {
        html += `<tr>
          <td><strong>${t.fromName}</strong></td>
          <td><strong>${t.toName}</strong></td>
          <td style="font-weight:700;color:var(--danger)">${Utils.formatCurrency(t.amount, group.currency)}</td>
          <td><button class="btn btn-sm btn-warning" onclick="copyReminder('${t.from}','${t.to}',${t.amount},'${group.id}')" title="Copy payment reminder"><i class="fas fa-copy"></i> Remind</button></td>
        </tr>`;
      });
      html += '</tbody></table></div></div></div>';
    } else {
      html += '<div class="card mt-20"><h3 class="mb-20"><i class="fas fa-exchange-alt"></i> Who Owes Whom</h3><p class="text-light">All settled up!</p></div>';
    }

    // Per-Member Balance Breakdown
    html += '<div class="card mt-20"><h3 class="mb-20"><i class="fas fa-users"></i> Member-wise Balance</h3>';
    html += '<div class="table-container"><div class="table-responsive"><table><thead><tr><th>Member</th><th>Paid</th><th>Owes</th><th>Net</th><th>Status</th></tr></thead><tbody>';
    members.forEach(m => {
      const detail = this.getMemberExpenseDetail(m.id, groupId);
      const totalPaid = detail.paid.reduce((s, p) => s + p.amount, 0);
      const totalOwes = detail.owes.reduce((s, o) => s + o.amount, 0);
      const cls = m.net > 0 ? 'text-success' : m.net < 0 ? 'text-danger' : 'text-light';
      const status = m.net > 0 ? 'To Receive' : m.net < 0 ? 'To Pay' : 'Settled';
      const badgeCls = m.net > 0 ? 'badge-success' : m.net < 0 ? 'badge-danger' : 'badge-primary';
      html += `<tr>
        <td><strong>${m.name}</strong></td>
        <td>${Utils.formatCurrency(totalPaid, group.currency)}</td>
        <td>${Utils.formatCurrency(totalOwes, group.currency)}</td>
        <td class="${cls}" style="font-weight:700">${m.net >= 0 ? '+' : ''}${Utils.formatCurrency(m.net, group.currency)}</td>
        <td><span class="badge ${badgeCls}">${status}</span></td>
      </tr>`;
    });
    html += '</tbody></table></div></div></div>';

    // Per-Expense Detailed Split
    html += '<div class="card mt-20"><h3 class="mb-20"><i class="fas fa-receipt"></i> Expense-wise Split Details</h3>';
    if (expenseSplits.length === 0) {
      html += '<p class="text-light">No expenses yet</p>';
    } else {
      expenseSplits.forEach(es => {
        const catColor = Utils.getCategoryColor(es.category);
        html += `<div style="margin-bottom:15px;padding:15px;background:var(--bg);border-radius:10px">
          <div class="flex-between" style="margin-bottom:10px">
            <div><strong>${es.title}</strong> <span class="badge badge-primary" style="background:${catColor}20;color:${catColor}">${es.category}</span></div>
            <div style="font-weight:700;font-size:16px">${Utils.formatCurrency(es.amount, group.currency)}</div>
          </div>
          <div style="font-size:13px;color:var(--text-light);margin-bottom:8px">
            Paid by <strong>${es.paidByName}</strong> &middot; ${Utils.formatDate(es.date)} &middot; Split: <span class="badge badge-${es.splitType === 'equal' ? 'success' : es.splitType === 'exact' ? 'warning' : 'primary'}">${es.splitType}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:6px">
            ${es.splits.map(s => `
              <div style="display:flex;justify-content:space-between;padding:4px 8px;background:var(--card);border-radius:6px;font-size:13px">
                <span>${s.memberName} ${s.isPayer ? '<span class="badge badge-primary" style="font-size:10px;padding:1px 6px">paid</span>' : ''}</span>
                <span style="font-weight:600">${Utils.formatCurrency(s.share, group.currency)}</span>
              </div>
            `).join('')}
          </div>
        </div>`;
      });
    }
    html += '</div>';

    // Per-Member Detailed Transaction History
    html += '<div class="card mt-20"><h3 class="mb-20"><i class="fas fa-clock"></i> Member Transaction History</h3>';
    members.forEach(m => {
      const detail = this.getMemberExpenseDetail(m.id, groupId);
      html += `<div style="margin-bottom:12px;padding:12px;background:var(--bg);border-radius:10px">
        <h4 style="margin-bottom:8px;color:${Utils.getAvatarColor(m.name)}"><i class="fas fa-user"></i> ${m.name}</h4>`;
      if (detail.paid.length > 0) {
        html += '<div style="margin-bottom:6px"><span class="badge badge-success" style="font-size:11px">Paid For</span></div>';
        detail.paid.forEach(p => {
          html += `<div class="flex-between" style="font-size:13px;padding:2px 0"><span>${p.title} <span class="text-light">(${Utils.formatDate(p.date)})</span></span><span class="text-success">${Utils.formatCurrency(p.amount, group.currency)}</span></div>`;
        });
      }
      if (detail.owes.length > 0) {
        html += '<div style="margin-top:6px;margin-bottom:6px"><span class="badge badge-danger" style="font-size:11px">Owes For</span></div>';
        detail.owes.forEach(o => {
          const paidByName = members.find(mm => mm.id === o.paidBy)?.name || 'Unknown';
          html += `<div class="flex-between" style="font-size:13px;padding:2px 0"><span>${o.title} (to ${paidByName}) <span class="text-light">(${Utils.formatDate(o.date)})</span></span><span class="text-danger">${Utils.formatCurrency(o.amount, group.currency)}</span></div>`;
        });
      }
      if (detail.paid.length === 0 && detail.owes.length === 0) {
        html += '<p class="text-light" style="font-size:13px">No transactions</p>';
      }
      html += '</div>';
    });
    html += '</div>';

    // Owed vs Owes Grid
    html += '<div class="balances-grid mt-20">';
    html += '<div class="balance-card"><h3><i class="fas fa-arrow-up text-success"></i> You Are Owed</h3>';
    if (creditors.length === 0) html += '<p class="text-light">No one is owed money</p>';
    else creditors.forEach(m => {
      html += `<div class="balance-item"><span>${m.name}</span><span class="text-success" style="font-weight:700;font-size:16px">+${Utils.formatCurrency(m.net, group.currency)}</span></div>`;
    });
    html += '</div>';
    html += '<div class="balance-card"><h3><i class="fas fa-arrow-down text-danger"></i> You Owe</h3>';
    if (debtors.length === 0) html += '<p class="text-light">No one owes money</p>';
    else debtors.forEach(m => {
      html += `<div class="balance-item"><span>${m.name}</span><span class="text-danger" style="font-weight:700;font-size:16px">${Utils.formatCurrency(m.net, group.currency)}</span></div>`;
    });
    html += '</div></div>';

    container.innerHTML = html;
  }
};

function copyReminder(fromId, toId, amount, groupId) {
  const text = Utils.generateReminderText(fromId, toId, amount, groupId);
  if (!text) return;
  Utils.copyToClipboard(text);
  UI.showToast('Reminder copied to clipboard!', 'success');
}
