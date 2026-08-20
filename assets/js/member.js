const MemberManager = {
  renderMemberCards(containerId, members) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = members.map((member, idx) => `
      <div class="member-card" data-id="${member.id}">
        <div class="member-profile" style="background:${Utils.getAvatarColor(member.name || 'Member ' + (idx+1))}">
          ${member.name ? Utils.getInitials(member.name) : (idx + 1)}
        </div>
        <div class="member-inputs">
          <input type="text" class="member-name" placeholder="Member ${idx+1} Name" value="${member.name}" required>
        </div>
        <button class="btn-icon delete" onclick="MemberManager.deleteMemberCard(this)" title="Remove Member">
          <i class="fas fa-times"></i>
        </button>
      </div>
    `).join('');
  },
  collectMembers(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return [];
    const cards = container.querySelectorAll('.member-card');
    const members = [];
    cards.forEach(card => {
      const name = card.querySelector('.member-name').value.trim();
      if (name) {
        members.push({
          id: card.dataset.id || Utils.generateId(),
          name
        });
      }
    });
    return members;
  },
  deleteMemberCard(btn) {
    const card = btn.closest('.member-card');
    card.style.animation = 'fadeOut 0.3s ease forwards';
    setTimeout(() => card.remove(), 300);
  },
  addMemberCard(containerId, members) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const newMember = { id: Utils.generateId(), name: '' };
    members.push(newMember);
    this.renderMemberCards(containerId, members);
  },
  renderMemberList(group, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;
    const members = group.members || [];
    if (members.length === 0) {
      container.innerHTML = '<div class="empty-state"><i class="fas fa-users"></i><h3>No Members</h3></div>';
      return;
    }
    container.innerHTML = members.map((m, idx) => {
      const balance = Utils.getNetBalance(m.id, group);
      const balanceClass = balance > 0 ? 'text-success' : balance < 0 ? 'text-danger' : 'text-light';
      return `
        <div class="member-card">
          <div class="member-profile" style="background:${Utils.getAvatarColor(m.name)}">${Utils.getInitials(m.name)}</div>
          <div class="member-details">
            <h4>${m.name}</h4>
            <span>Member ${idx + 1}</span>
          </div>
          <div class="${balanceClass}" style="font-weight:600;font-size:14px">
            ${balance >= 0 ? '+' : ''}${Utils.formatCurrency(balance, group.currency)}
          </div>
          <button class="btn-icon delete" onclick="MemberManager.deleteMember('${group.id}','${m.id}')" title="Remove">
            <i class="fas fa-times"></i>
          </button>
        </div>`;
    }).join('');
  },
  async deleteMember(groupId, memberId) {
    const confirmed = await UI.showConfirm('Remove this member? Related expenses will be adjusted.');
    if (!confirmed) return;
    const group = GroupManager.getGroup(groupId);
    const memberData = group.members.find(m => m.id === memberId);
    GroupManager.deleteMember(groupId, memberId);
    const updated = GroupManager.getGroup(groupId);
    this.renderMemberList(updated, 'memberList');
    UI.showToast('Member removed', 'success', function() {
      const g = GroupManager.getGroup(groupId);
      if (g && memberData) {
        g.members.push(memberData);
        Storage.saveGroup(g);
        MemberManager.renderMemberList(g, 'memberList');
        UI.showToast('Member restored', 'success');
      }
    });
  }
};
