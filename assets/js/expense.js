const ExpenseManager = {
  addExpense(groupId, data) {
    const group = GroupManager.getGroup(groupId);
    if (!group) return null;
    const splits = {};
    const selectedMembers = data.selectedMembers || group.members.map(m => m.id);
    const membersToSplit = group.members.filter(m => selectedMembers.includes(m.id));
    if (membersToSplit.length === 0) return null;

    switch (data.splitType) {
      case 'equal':
        const equalShare = data.amount / membersToSplit.length;
        membersToSplit.forEach(m => { splits[m.id] = equalShare; });
        break;
      case 'exact':
        if (data.splits) {
          Object.entries(data.splits).forEach(([mId, val]) => { splits[mId] = parseFloat(val) || 0; });
        }
        break;
      case 'percentage': {
        if (data.splits) {
          Object.entries(data.splits).forEach(([mId, val]) => {
            splits[mId] = (data.amount * (parseFloat(val) || 0)) / 100;
          });
        }
        break;
      }
    }

    const expense = {
      id: Utils.generateId(),
      title: data.title,
      amount: parseFloat(data.amount),
      paidBy: data.paidBy,
      category: data.category || 'Others',
      splitType: data.splitType,
      splits,
      selectedMembers,
      date: data.date || new Date().toISOString().split('T')[0],
      notes: data.notes || '',
      createdAt: new Date().toISOString()
    };

    group.expenses = group.expenses || [];
    group.expenses.push(expense);
    Storage.saveGroup(group);
    return group;
  },
  updateExpense(groupId, expenseId, data) {
    const group = GroupManager.getGroup(groupId);
    if (!group) return null;
    const idx = (group.expenses || []).findIndex(e => e.id === expenseId);
    if (idx === -1) return null;

    const existing = group.expenses[idx];
    const updatedData = { ...existing, ...data };

    if (data.splitType || data.amount || data.selectedMembers || data.paidBy) {
      let splits = {};
      const selectedMembers = data.selectedMembers || existing.selectedMembers || group.members.map(m => m.id);
      const membersToSplit = group.members.filter(m => selectedMembers.includes(m.id));
      const amount = data.amount || existing.amount;
      const splitType = data.splitType || existing.splitType;

      switch (splitType) {
        case 'equal':
          const equalShare = amount / membersToSplit.length;
          membersToSplit.forEach(m => { splits[m.id] = equalShare; });
          break;
        case 'exact':
          if (data.splits) Object.entries(data.splits).forEach(([mId, val]) => { splits[mId] = parseFloat(val) || 0; });
          else splits = existing.splits;
          break;
        case 'percentage':
          if (data.splits) Object.entries(data.splits).forEach(([mId, val]) => { splits[mId] = (amount * (parseFloat(val) || 0)) / 100; });
          else splits = existing.splits;
          break;
      }

      updatedData.splits = splits;
      updatedData.selectedMembers = selectedMembers;
    }

    group.expenses[idx] = updatedData;
    Storage.saveGroup(group);
    return group;
  },
  deleteExpense(groupId, expenseId) {
    const group = GroupManager.getGroup(groupId);
    if (!group) return null;
    group.expenses = (group.expenses || []).filter(e => e.id !== expenseId);
    Storage.saveGroup(group);
    return group;
  },
  getExpenses(groupId, filters = {}) {
    const group = GroupManager.getGroup(groupId);
    if (!group) return [];
    let expenses = [...(group.expenses || [])];

    if (filters.search) {
      const q = filters.search.toLowerCase();
      expenses = expenses.filter(e => e.title.toLowerCase().includes(q));
    }
    if (filters.category) {
      expenses = expenses.filter(e => e.category === filters.category);
    }
    if (filters.sort) {
      switch (filters.sort) {
        case 'newest': expenses.sort((a, b) => new Date(b.date) - new Date(a.date)); break;
        case 'oldest': expenses.sort((a, b) => new Date(a.date) - new Date(b.date)); break;
        case 'highest': expenses.sort((a, b) => b.amount - a.amount); break;
        case 'lowest': expenses.sort((a, b) => a.amount - b.amount); break;
      }
    }
    return expenses;
  },
  renderExpenseTable(groupId, containerId, filters = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const group = GroupManager.getGroup(groupId);
    if (!group) { container.innerHTML = ''; return; }
    const expenses = this.getExpenses(groupId, filters);

    if (expenses.length === 0) {
      container.innerHTML = `<div class="empty-state"><i class="fas fa-receipt"></i><h3>No Expenses</h3><p>Add your first expense.</p></div>`;
      return;
    }

    const members = group.members || [];
    const rows = expenses.map(exp => {
      const paidByMember = members.find(m => m.id === exp.paidBy);
      const paidByName = paidByMember ? paidByMember.name : 'Unknown';
      const catColor = Utils.getCategoryColor(exp.category);
      const catIcon = Utils.getCategoryIcon(exp.category);
      return `
        <tr onclick="ExpenseManager.showSplitPopup('${group.id}','${exp.id}')" style="cursor:pointer">
          <td>
            <div style="display:flex;align-items:center;gap:10px">
              <div style="width:36px;height:36px;border-radius:8px;background:${catColor}15;color:${catColor};display:flex;align-items:center;justify-content:center">
                <i class="fas ${catIcon}"></i>
              </div>
              <div>
                <div style="font-weight:500;font-size:14px">${exp.title}</div>
                <div style="font-size:12px;color:var(--text-light)">${Utils.formatDate(exp.date)}</div>
              </div>
            </div>
          </td>
          <td><span class="badge badge-primary">${exp.category}</span></td>
          <td>${paidByName}</td>
          <td><span class="badge badge-${exp.splitType === 'equal' ? 'success' : exp.splitType === 'exact' ? 'warning' : 'primary'}">${exp.splitType}</span></td>
          <td style="font-weight:600">${Utils.formatCurrency(exp.amount, group.currency)}</td>
          <td>
            <div class="table-actions">
              <button class="edit-btn" onclick="event.stopPropagation();ExpenseManager.showEditExpense('${group.id}','${exp.id}')" title="Edit"><i class="fas fa-edit"></i></button>
              <button class="delete-btn" onclick="event.stopPropagation();ExpenseManager.handleDelete('${group.id}','${exp.id}')" title="Delete"><i class="fas fa-trash"></i></button>
            </div>
          </td>
        </tr>`;
    }).join('');

    container.innerHTML = `
      <div class="table-container">
        <div class="table-responsive">
          <table>
            <thead><tr>
              <th>Expense</th><th>Category</th><th>Paid By</th><th>Split</th><th>Amount</th><th>Actions</th>
            </tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>`;
  },
  async handleDelete(groupId, expenseId) {
    const confirmed = await UI.showConfirm('Delete this expense?');
    if (!confirmed) return;
    const group = GroupManager.getGroup(groupId);
    const expense = group.expenses.find(e => e.id === expenseId);
    if (!expense) return;
    this.deleteExpense(groupId, expenseId);
    UI.showToast('Expense deleted', 'success', function() {
      group.expenses.push(expense);
      Storage.saveGroup(group);
      if (document.getElementById('expenseTable')) ExpenseManager.renderExpenseTable(groupId, 'expenseTable');
      if (typeof renderDashboard === 'function') renderDashboard();
      UI.showToast('Expense restored', 'success');
    });
    this.renderExpenseTable(groupId, 'expenseTable');
    if (typeof renderDashboard === 'function') renderDashboard();
  },
  showAddExpense(groupId) {
    const group = GroupManager.getGroup(groupId);
    if (!group) return;
    const modal = document.getElementById('expenseModal');
    if (!modal) return;
    document.getElementById('expenseModalTitle').textContent = 'Add Expense';
    document.getElementById('expenseId').value = '';
    document.getElementById('expenseTitle').value = '';
    document.getElementById('expenseAmount').value = '';
    document.getElementById('expenseDate').value = new Date().toISOString().split('T')[0];
    document.getElementById('expenseNotes').value = '';
    document.getElementById('expenseCategory').value = 'Food';
    document.getElementById('expenseSplitType').value = 'equal';

    const paidBySelect = document.getElementById('expensePaidBy');
    paidBySelect.innerHTML = group.members.map(m => `<option value="${m.id}">${m.name}</option>`).join('');

    const membersList = document.getElementById('expenseMembers');
    membersList.innerHTML = group.members.map(m => `
      <label style="display:flex;align-items:center;gap:8px;padding:4px 0">
        <input type="checkbox" value="${m.id}" checked> ${m.name}
      </label>
    `).join('');

    document.getElementById('splitDetails').innerHTML = '';
    modal.classList.add('active');
  },
  showEditExpense(groupId, expenseId) {
    const group = GroupManager.getGroup(groupId);
    if (!group) return;
    const expense = (group.expenses || []).find(e => e.id === expenseId);
    if (!expense) return;

    const modal = document.getElementById('expenseModal');
    if (!modal) return;
    document.getElementById('expenseModalTitle').textContent = 'Edit Expense';
    document.getElementById('expenseId').value = expenseId;
    document.getElementById('expenseTitle').value = expense.title;
    document.getElementById('expenseAmount').value = expense.amount;
    document.getElementById('expenseDate').value = expense.date;
    document.getElementById('expenseNotes').value = expense.notes || '';
    document.getElementById('expenseCategory').value = expense.category;
    document.getElementById('expenseSplitType').value = expense.splitType;

    const paidBySelect = document.getElementById('expensePaidBy');
    paidBySelect.innerHTML = group.members.map(m =>
      `<option value="${m.id}" ${m.id === expense.paidBy ? 'selected' : ''}>${m.name}</option>`
    ).join('');

    const membersList = document.getElementById('expenseMembers');
    membersList.innerHTML = group.members.map(m => `
      <label style="display:flex;align-items:center;gap:8px;padding:4px 0">
        <input type="checkbox" value="${m.id}" ${(expense.selectedMembers || []).includes(m.id) ? 'checked' : ''}> ${m.name}
      </label>
    `).join('');

    this.renderSplitDetails(groupId, expense.splitType);
    modal.classList.add('active');
  },
  saveExpense() {
    const groupId = Storage.getCurrentGroupId();
    if (!groupId) { UI.showToast('No group selected', 'error'); return; }
    const expenseId = document.getElementById('expenseId').value;
    const title = document.getElementById('expenseTitle').value.trim();
    const amount = parseFloat(document.getElementById('expenseAmount').value);
    const paidBy = document.getElementById('expensePaidBy').value;
    const category = document.getElementById('expenseCategory').value;
    const splitType = document.getElementById('expenseSplitType').value;
    const date = document.getElementById('expenseDate').value;
    const notes = document.getElementById('expenseNotes').value.trim();

    if (!title) { UI.showToast('Enter expense title', 'error'); return; }
    if (!amount || amount <= 0) { UI.showToast('Enter valid amount', 'error'); return; }
    if (!paidBy) { UI.showToast('Select who paid', 'error'); return; }

    const selectedMembers = [];
    document.querySelectorAll('#expenseMembers input:checked').forEach(cb => selectedMembers.push(cb.value));
    if (selectedMembers.length === 0) { UI.showToast('Select at least one member', 'error'); return; }

    let splits = {};
    if (splitType === 'exact' || splitType === 'percentage') {
      document.querySelectorAll('#splitDetails .split-member-row').forEach(row => {
        const mId = row.dataset.memberId;
        const val = parseFloat(row.querySelector('input').value) || 0;
        splits[mId] = val;
      });
      if (splitType === 'exact') {
        const total = Object.values(splits).reduce((a, b) => a + b, 0);
        if (Math.abs(total - amount) > 0.01) {
          UI.showToast(`Split total (${total}) must equal amount (${amount})`, 'error');
          return;
        }
      }
      if (splitType === 'percentage') {
        const total = Object.values(splits).reduce((a, b) => a + b, 0);
        if (Math.abs(total - 100) > 0.01) {
          UI.showToast('Percentages must total 100%', 'error');
          return;
        }
      }
    }

    const data = { title, amount, paidBy, category, splitType, selectedMembers, splits, date, notes };

    if (expenseId) {
      this.updateExpense(groupId, expenseId, data);
      UI.showToast('Expense updated!', 'success');
    } else {
      this.addExpense(groupId, data);
      UI.showToast('Expense added!', 'success');
    }

    document.getElementById('expenseModal').classList.remove('active');
    this.renderExpenseTable(groupId, 'expenseTable');
    if (typeof renderDashboard === 'function') renderDashboard();
  },
  renderSplitDetails(groupId, splitType) {
    const group = GroupManager.getGroup(groupId);
    if (!group) return;
    const container = document.getElementById('splitDetails');
    if (splitType === 'equal') {
      container.innerHTML = '<p style="color:var(--text-light);font-size:14px">Amount will be split equally among selected members.</p>';
      return;
    }
    const amount = parseFloat(document.getElementById('expenseAmount').value) || 0;
    const selectedMembers = [];
    document.querySelectorAll('#expenseMembers input:checked').forEach(cb => selectedMembers.push(cb.value));
    const membersToShow = group.members.filter(m => selectedMembers.includes(m.id));

    container.innerHTML = membersToShow.map(m => {
      const defVal = splitType === 'exact' ? (amount / membersToShow.length).toFixed(0) : (100 / membersToShow.length).toFixed(1);
      const unit = splitType === 'percentage' ? '%' : group.currency;
      return `
        <div class="split-member-row" data-member-id="${m.id}">
          <label>${m.name}</label>
          <input type="number" step="0.01" min="0" value="${defVal}">
          <span class="split-unit">${unit}</span>
        </div>`;
    }).join('');
  },
  showSplitPopup(groupId, expenseId) {
    const group = GroupManager.getGroup(groupId);
    if (!group) return;
    const expense = (group.expenses || []).find(e => e.id === expenseId);
    if (!expense) return;
    const members = group.members || [];
    const paidBy = members.find(m => m.id === expense.paidBy)?.name || 'Unknown';
    const catColor = Utils.getCategoryColor(expense.category);
    const catIcon = Utils.getCategoryIcon(expense.category);
    let html = '';
    html += `<div style="text-align:center;margin-bottom:15px">
      <div style="width:50px;height:50px;border-radius:12px;background:${catColor}15;color:${catColor};display:flex;align-items:center;justify-content:center;margin:0 auto 10px;font-size:22px"><i class="fas ${catIcon}"></i></div>
      <h3 style="font-size:18px">${expense.title}</h3>
      <div style="font-size:24px;font-weight:700;margin:8px 0">${Utils.formatCurrency(expense.amount, group.currency)}</div>
      <div style="font-size:13px;color:var(--text-light)">Paid by <strong>${paidBy}</strong> · ${Utils.formatDate(expense.date)}</div>
      <div style="margin-top:5px"><span class="badge badge-primary">${expense.category}</span> <span class="badge badge-${expense.splitType === 'equal' ? 'success' : expense.splitType === 'exact' ? 'warning' : 'primary'}">${expense.splitType}</span></div>
    </div>`;
    if (expense.notes) html += `<div style="font-size:13px;color:var(--text-light);margin-bottom:12px;padding:8px;background:var(--bg);border-radius:8px">${expense.notes}</div>`;
    html += '<h4 style="margin-bottom:8px;font-size:14px">Split Details</h4>';
    const selectedMembers = expense.selectedMembers || group.members.map(m => m.id);
    const splitMembers = group.members.filter(m => selectedMembers.includes(m.id));
    splitMembers.forEach(m => {
      const share = expense.splits ? (expense.splits[m.id] || 0) : 0;
      const isPayer = m.id === expense.paidBy;
      const bgColor = isPayer ? 'rgba(79,70,229,0.05)' : 'var(--bg)';
      html += `<div class="flex-between" style="padding:8px 10px;background:${bgColor};border-radius:8px;margin-bottom:4px">
        <span>${m.name} ${isPayer ? '<span class="badge badge-primary" style="font-size:10px">paid</span>' : ''}</span>
        <span style="font-weight:600">${isPayer ? '-' : ''}${Utils.formatCurrency(share, group.currency)}</span>
      </div>`;
    });
    if (expense.splits) {
      const totalSplit = Object.values(expense.splits).reduce((s, v) => s + v, 0);
      html += `<div class="flex-between" style="padding:8px 10px;margin-top:4px;border-top:2px solid var(--border);font-weight:700">
        <span>Total</span><span>${Utils.formatCurrency(totalSplit, group.currency)}</span>
      </div>`;
    }
    let modal = document.getElementById('splitPopupModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'splitPopupModal';
      modal.className = 'modal-overlay';
      modal.innerHTML = '<div class="modal" style="max-width:400px"><div class="modal-header"><h2>Split Details</h2><button class="modal-close" onclick="this.closest(\'.modal-overlay\').classList.remove(\'active\')">&times;</button></div><div id="splitPopupContent"></div></div>';
      document.body.appendChild(modal);
      modal.addEventListener('click', function(e) { if (e.target === modal) modal.classList.remove('active'); });
    }
    document.getElementById('splitPopupContent').innerHTML = html;
    modal.classList.add('active');
  }
};
