const Utils = {
  generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
  },
  formatCurrency(amount, currency = 'INR') {
    const symbols = { INR: '₹', USD: '$', EUR: '€', GBP: '£', JPY: '¥' };
    return (symbols[currency] || '₹') + Math.abs(amount).toFixed(2);
  },
  formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  },
  getInitials(name) {
    return name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
  },
  getAvatarColor(name) {
    const colors = ['#4F46E5','#22C55E','#EF4444','#F59E0B','#8B5CF6','#EC4899','#06B6D4','#84CC16'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
  },
  getCategoryIcon(category) {
    const icons = {
      Food: 'fa-utensils', Travel: 'fa-plane', Shopping: 'fa-shopping-bag',
      Medical: 'fa-notes-medical', Bills: 'fa-file-invoice-dollar', Entertainment: 'fa-film'
    };
    return icons[category] || 'fa-receipt';
  },
  getCategoryColor(category) {
    const colors = {
      Food: '#22C55E', Travel: '#4F46E5', Shopping: '#F59E0B',
      Medical: '#EF4444', Bills: '#8B5CF6', Entertainment: '#EC4899'
    };
    return colors[category] || '#6B7280';
  },
  debounce(fn, delay = 300) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  },
  getMemberBalance(memberId, group) {
    let owes = 0;
    let owed = 0;
    const expenses = group.expenses || [];
    const settlements = group.settlements || [];

    expenses.forEach(exp => {
      if (exp.paidBy === memberId) {
        const ownShare = (exp.splits && exp.splits[memberId]) ? exp.splits[memberId] : 0;
        owed += exp.amount - ownShare;
      }
      if (exp.splits) {
        Object.entries(exp.splits).forEach(([mId, share]) => {
          if (mId === memberId && exp.paidBy !== memberId) {
            owes += share;
          }
        });
      }
    });

    settlements.forEach(s => {
      if (s.from === memberId) owes += s.amount;
      if (s.to === memberId) owed += s.amount;
    });

    return { owes, owed, net: owed - owes };
  },
  getNetBalance(memberId, group) {
    const { net } = this.getMemberBalance(memberId, group);
    return net;
  },
  simplifyDebts(group) {
    const members = group.members || [];
    const balances = members.map(m => ({
      id: m.id,
      name: m.name,
      balance: this.getNetBalance(m.id, group)
    }));

    const debtors = balances.filter(b => b.balance < 0).map(b => ({ ...b, balance: Math.abs(b.balance) }));
    const creditors = balances.filter(b => b.balance > 0);

    const transactions = [];
    let i = 0, j = 0;

    while (i < debtors.length && j < creditors.length) {
      const debtor = debtors[i];
      const creditor = creditors[j];
      const amount = Math.min(debtor.balance, creditor.balance);
      if (amount > 0.01) {
        transactions.push({ from: debtor.id, fromName: debtor.name, to: creditor.id, toName: creditor.name, amount: Math.round(amount * 100) / 100 });
      }
      debtor.balance -= amount;
      creditor.balance -= amount;
      if (debtor.balance < 0.01) i++;
      if (creditor.balance < 0.01) j++;
    }

    return transactions;
  },
  getCurrentPage() {
    const path = window.location.pathname.split('/').pop() || 'index.html';
    return path;
  },
  getGroupIdFromUrl() {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('id') || null;
    } catch(e) { return null; }
  },
  safeGetGroupId() {
    const urlId = this.getGroupIdFromUrl();
    if (urlId) return urlId;
    try { return Storage.getCurrentGroupId(); } catch(e) {}
    return null;
  },
  exportCSV(groupId) {
    const group = GroupManager.getGroup(groupId);
    if (!group) return;
    const members = group.members || [];
    const expenses = group.expenses || [];
    let csv = 'Title,Amount,Category,Paid By,Date,Split Type,Notes\n';
    expenses.forEach(e => {
      const paidByName = members.find(m => m.id === e.paidBy)?.name || 'Unknown';
      const notes = (e.notes || '').replace(/"/g, '""');
      csv += `"${e.title}",${e.amount},"${e.category}","${paidByName}","${e.date}","${e.splitType}","${notes}"\n`;
    });
    return csv;
  },
  downloadCSV(csv, filename) {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename + '.csv';
    a.click();
    URL.revokeObjectURL(url);
  },
  generateReminderText(fromMemberId, toMemberId, amount, groupId) {
    const group = GroupManager.getGroup(groupId);
    if (!group) return '';
    const from = (group.members || []).find(m => m.id === fromMemberId)?.name || 'Unknown';
    const to = (group.members || []).find(m => m.id === toMemberId)?.name || 'Unknown';
    return `Hey ${to}, you owe me ${Utils.formatCurrency(amount, group.currency)} for our group "${group.name}". Please settle up when you can!`;
  },
  copyToClipboard(text) {
    try {
      navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      return true;
    }
  }
};
