const GroupManager = {
  createGroup(name, description, memberCount, currency) {
    const id = Utils.generateId();
    const members = [];
    for (let i = 1; i <= memberCount; i++) {
      members.push({
        id: Utils.generateId(),
        name: ''
      });
    }
    const group = {
      id,
      name,
      description,
      currency,
      members,
      expenses: [],
      settlements: [],
      archived: false,
      createdAt: new Date().toISOString()
    };
    Storage.saveTempGroup(group);
    return group;
  },
  saveGroup(group) {
    Storage.saveGroup(group);
    Storage.clearTempGroup();
  },
  getAllGroups(includeArchived = true) {
    const groups = Storage.getGroups();
    if (includeArchived) return groups;
    return groups.filter(g => !g.archived);
  },
  getGroup(id) {
    return Storage.getGroup(id);
  },
  updateGroup(id, updates) {
    const group = this.getGroup(id);
    if (!group) return null;
    Object.assign(group, updates);
    Storage.saveGroup(group);
    return group;
  },
  archiveGroup(id) {
    return this.updateGroup(id, { archived: true });
  },
  restoreGroup(id) {
    return this.updateGroup(id, { archived: false });
  },
  deleteGroup(id) {
    Storage.deleteGroup(id);
  },
  addMember(groupId, memberData) {
    const group = this.getGroup(groupId);
    if (!group) return null;
    const member = { id: Utils.generateId(), ...memberData };
    group.members.push(member);
    Storage.saveGroup(group);
    return group;
  },
  updateMember(groupId, memberId, data) {
    const group = this.getGroup(groupId);
    if (!group) return null;
    const idx = group.members.findIndex(m => m.id === memberId);
    if (idx === -1) return null;
    group.members[idx] = { ...group.members[idx], ...data };
    Storage.saveGroup(group);
    return group;
  },
  deleteMember(groupId, memberId) {
    const group = this.getGroup(groupId);
    if (!group) return null;
    group.members = group.members.filter(m => m.id !== memberId);
    group.expenses.forEach(exp => {
      if (exp.paidBy === memberId) exp.paidBy = '';
      if (exp.splits) delete exp.splits[memberId];
    });
    group.expenses = group.expenses.filter(exp => {
      if (!exp.paidBy) return false;
      return true;
    });
    Storage.saveGroup(group);
    return group;
  },
  getGroupStats(id) {
    const group = this.getGroup(id);
    if (!group) return null;
    const totalExpenses = (group.expenses || []).reduce((sum, e) => sum + e.amount, 0);
    const expenseCount = (group.expenses || []).length;
    const memberCount = (group.members || []).length;
    return { totalExpenses, expenseCount, memberCount };
  },
  renderGroupCard(group, showActions = false) {
    const stats = this.getGroupStats(group.id);
    const isArchived = group.archived;
    return `
      <div class="group-card" style="${isArchived ? 'opacity:0.6;border:1px dashed var(--border)' : ''}">
        <div onclick="window.location.href='dashboard.html?id=${group.id}'" style="cursor:pointer">
          <div class="flex-between">
            <div class="group-name">${group.name} ${isArchived ? '<span class="badge badge-warning" style="font-size:10px">Archived</span>' : ''}</div>
            <span class="badge badge-primary">${group.currency}</span>
          </div>
          <div class="group-meta">
            <span><i class="fas fa-users"></i> ${stats.memberCount} members</span>
            <span><i class="fas fa-receipt"></i> ${stats.expenseCount} expenses</span>
          </div>
          <div class="group-balance">
            Total: <strong>${Utils.formatCurrency(stats.totalExpenses, group.currency)}</strong>
          </div>
        </div>
        ${showActions ? `
        <div style="display:flex;gap:8px;margin-top:12px;border-top:1px solid var(--border);padding-top:12px">
          <button class="btn btn-sm btn-outline" onclick="event.stopPropagation();window.location.href='dashboard.html?id=${group.id}'">
            <i class="fas fa-eye"></i> View
          </button>
          ${isArchived ? `
          <button class="btn btn-sm btn-success" onclick="event.stopPropagation();GroupManager.restoreGroup('${group.id}');GroupManager.renderGroups('groupsContainer',true)">
            <i class="fas fa-undo"></i> Restore
          </button>` : `
          <button class="btn btn-sm btn-warning" onclick="event.stopPropagation();GroupManager.archiveGroup('${group.id}');GroupManager.renderGroups('groupsContainer',true)">
            <i class="fas fa-archive"></i> Archive
          </button>`}
          <button class="btn btn-sm btn-danger" onclick="event.stopPropagation();GroupManager.handleDelete('${group.id}')">
            <i class="fas fa-trash"></i> Delete
          </button>
        </div>` : ''}
      </div>`;
  },
  async handleDelete(groupId) {
    const confirmed = await UI.showConfirm('Delete this group and ALL its data?');
    console.log(confirmed)
    if (!confirmed) return;
    const groupData = Storage.getGroup(groupId);
    this.deleteGroup(groupId);
    UI.showToast('Group deleted', 'success', function() {
      const groups = Storage.getGroups();
      groups.push(groupData);
      Storage.saveGroups(groups);
      if (document.getElementById('groupsContainer')) GroupManager.renderGroups('groupsContainer', true);
      UI.showToast('Group restored', 'success');
    });
    const groupsContainer = document.getElementById('groupsContainer');
    if (groupsContainer) this.renderGroups('groupsContainer', true);
  },
  renderGroups(containerId, showActions = false) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const allGroups = this.getAllGroups();
    const activeGroups = allGroups.filter(g => !g.archived);
    const archivedGroups = allGroups.filter(g => g.archived);
    
    if (allGroups.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <i class="fas fa-users"></i>
          <h3>No Groups Yet</h3>
          <p>Create your first group to start tracking expenses.</p>
          <a href="create-group.html" class="btn btn-primary mt-20">Create Group</a>
        </div>`;
      return;
    }
    let html = '';
    if (activeGroups.length > 0) {
      html += '<h4 style="margin-bottom:12px;color:var(--text-light);font-size:13px;text-transform:uppercase;letter-spacing:0.5px">Active Groups</h4>';
      html += '<div class="group-cards">' + activeGroups.map(g => this.renderGroupCard(g, showActions)).join('') + '</div>';
    }
    if (archivedGroups.length > 0) {
      html += '<h4 style="margin:20px 0 12px;color:var(--text-light);font-size:13px;text-transform:uppercase;letter-spacing:0.5px">Archived Groups</h4>';
      html += '<div class="group-cards">' + archivedGroups.map(g => this.renderGroupCard(g, showActions)).join('') + '</div>';
    }
    container.innerHTML = html;
  }
};
