const ReportManager = {
  generateReports(groupId, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const group = GroupManager.getGroup(groupId);
    if (!group) {
      container.innerHTML = '<div class="empty-state"><i class="fas fa-chart-bar"></i><h3>Select a group to view reports</h3></div>';
      return;
    }

    const expenses = group.expenses || [];
    const members = group.members || [];
    const totalExpense = expenses.reduce((s, e) => s + e.amount, 0);
    const highestExpense = expenses.length > 0 ? Math.max(...expenses.map(e => e.amount)) : 0;
    const highestExpenseItem = expenses.find(e => e.amount === highestExpense);

    const memberTotals = {};
    members.forEach(m => { memberTotals[m.id] = { name: m.name, total: 0, count: 0 }; });
    expenses.forEach(e => {
      if (memberTotals[e.paidBy]) {
        memberTotals[e.paidBy].total += e.amount;
        memberTotals[e.paidBy].count++;
      }
    });
    const activeMember = Object.values(memberTotals).sort((a, b) => b.total - a.total)[0];

    const categoryTotals = {};
    expenses.forEach(e => {
      categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount;
    });
    const topCategory = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])[0];

    const monthlyTotals = {};
    expenses.forEach(e => {
      const month = e.date ? e.date.substring(0, 7) : 'Unknown';
      monthlyTotals[month] = (monthlyTotals[month] || 0) + e.amount;
    });

    const months = Object.keys(monthlyTotals).sort();
    const maxMonthly = Math.max(...Object.values(monthlyTotals), 1);

    const catColors = ['#4F46E5','#22C55E','#F59E0B','#EF4444','#8B5CF6','#EC4899','#06B6D4'];
    const catEntries = Object.entries(categoryTotals);
    const totalCat = catEntries.reduce((s, [, v]) => s + v, 0);

    let html = '';

    html += '<div class="stats-grid" style="grid-template-columns:repeat(4,1fr)">';
    html += `<div class="stat-card primary"><div class="stat-value">${Utils.formatCurrency(totalExpense, group.currency)}</div><div class="stat-label">Total Expense</div></div>`;
    html += `<div class="stat-card warning"><div class="stat-value">${Utils.formatCurrency(highestExpense, group.currency)}</div><div class="stat-label">Highest Expense${highestExpenseItem ? '<br><small>'+highestExpenseItem.title+'</small>' : ''}</div></div>`;
    html += `<div class="stat-card success"><div class="stat-value">${activeMember ? activeMember.name : '-'}</div><div class="stat-label">Most Active Member</div></div>`;
    html += `<div class="stat-card danger"><div class="stat-value">${topCategory ? topCategory[0] : '-'}</div><div class="stat-label">Top Category</div></div>`;
    html += '</div>';

    if (months.length > 0) {
      html += '<div class="card mt-20"><h3 class="mb-20"><i class="fas fa-calendar"></i> Monthly Summary</h3><div class="bar-chart">';
      months.forEach(m => {
        const value = monthlyTotals[m];
        const pct = (value / maxMonthly) * 100;
        const monthName = new Date(m + '-01').toLocaleString('default', { month: 'short', year: '2-digit' });
        html += `<div class="bar" style="height:${pct}%;background:var(--primary)">
          <span class="bar-value">${Utils.formatCurrency(value, group.currency)}</span>
          <span class="bar-label">${monthName}</span>
        </div>`;
      });
      html += '</div></div>';
    }

    if (catEntries.length > 0) {
      const pieColors = catEntries.map((_, i) => catColors[i % catColors.length]);
      const conicGradient = pieColors.map((c, i) => {
        const pct = (catEntries[i][1] / totalCat) * 100;
        const prevPct = catEntries.slice(0, i).reduce((s, [, v]) => s + (v / totalCat) * 100, 0);
        return `${c} ${prevPct}% ${prevPct + pct}%`;
      }).join(', ');

      html += '<div class="card mt-20"><h3 class="mb-20"><i class="fas fa-chart-pie"></i> Category Summary</h3>';
      html += `<div class="pie-chart" style="background:conic-gradient(${conicGradient})"></div>`;
      html += '<div class="pie-legend">';
      catEntries.forEach(([cat, val], i) => {
        const pct = ((val / totalCat) * 100).toFixed(1);
        html += `<div class="pie-legend-item"><span class="legend-color" style="background:${catColors[i % catColors.length]}"></span> ${cat} (${pct}%)</div>`;
      });
      html += '</div></div>';
    }

    if (catEntries.length > 0) {
      const budgets = Storage.get('budget_' + group.id) || {};
      html += '<div class="card mt-20"><h3 class="mb-20"><i class="fas fa-chart-bar"></i> Category Breakdown <span style="font-size:12px;font-weight:400;color:var(--text-light)">(click ₹ to set budget)</span></h3>';
      catEntries.forEach(([cat, val]) => {
        const pct = (val / totalCat) * 100;
        const color = Utils.getCategoryColor(cat);
        const budget = budgets[cat] || 0;
        const budgetPct = budget > 0 ? Math.min((val / budget) * 100, 100) : 0;
        const overBudget = budget > 0 && val > budget;
        html += `<div style="margin-bottom:16px">
          <div class="flex-between mb-10">
            <span><strong>${cat}</strong></span>
            <span><strong>${Utils.formatCurrency(val, group.currency)}</strong> ${pct.toFixed(1)}%</span>
          </div>
          <div class="progress-bar" style="height:10px;margin-bottom:4px">
            <div class="progress-fill" style="width:${pct}%;background:${color}"></div>
          </div>
          <div class="flex-between" style="font-size:12px;color:var(--text-light)">
            <span>Budget: <input type="number" id="budget_${cat}" value="${budget || ''}" placeholder="Set budget" style="width:80px;padding:2px 6px;border:1px solid var(--border);border-radius:4px;font-size:12px;background:var(--card);color:var(--text)" onchange="setBudget('${group.id}','${cat}',this.value)">
            ${budget > 0 ? `<span>${Utils.formatCurrency(val, group.currency)} / ${Utils.formatCurrency(budget, group.currency)}</span>` : ''}</span>
            ${budget > 0 ? `<div style="width:100px"><div class="progress-bar" style="height:6px"><div class="progress-fill" style="width:${budgetPct}%;background:${overBudget ? 'var(--danger)' : 'var(--success)'}"></div></div>
            <span style="font-size:11px;color:${overBudget ? 'var(--danger)' : 'var(--success)'}">${budgetPct.toFixed(0)}% ${overBudget ? 'Over!' : 'Used'}</span></div>` : ''}
        </div>`;
      });
      html += '</div>';
    }

    html += '<div class="card mt-20"><h3 class="mb-20"><i class="fas fa-user"></i> Person Wise Spending</h3>';
    html += '<div class="bar-chart">';
    const maxMemberTotal = Math.max(...Object.values(memberTotals).map(m => m.total), 1);
    Object.values(memberTotals).forEach(m => {
      const pct = (m.total / maxMemberTotal) * 100;
      html += `<div class="bar" style="height:${pct}%;background:${Utils.getAvatarColor(m.name)}">
        <span class="bar-value">${Utils.formatCurrency(m.total, group.currency)}</span>
        <span class="bar-label">${m.name}</span>
      </div>`;
    });
    html += '</div></div>';

    container.innerHTML = html;
  }
};

function setBudget(groupId, category, value) {
  const budgets = Storage.get('budget_' + groupId) || {};
  if (value && parseFloat(value) > 0) budgets[category] = parseFloat(value);
  else delete budgets[category];
  Storage.set('budget_' + groupId, budgets);
  UI.showToast(value && parseFloat(value) > 0 ? 'Budget set!' : 'Budget removed', 'success');
}
