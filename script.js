const loginScreen = document.getElementById('loginScreen');
const appShell = document.getElementById('appShell');
const toast = document.getElementById('toast');
const messagesElement = document.getElementById('messages');
const conversationMessagesElement = document.getElementById('conversationMessages');
const conversationMessageInput = document.getElementById('conversationMessageInput');
const historyKey = 'codingCommunityChatHistory';
const botsKey = 'codingCommunityDemoBots';
const bannedUsersKey = 'codingCommunityBannedUsers';
const accountsKey = 'codingCommunityDemoAccounts';
const conversationsKey = 'codingCommunityPrivateConversations';
const activeAccountEmailKey = 'codingCommunityActiveAccountEmail';
const ownerUserName = 'Ivorn_Sensei';
let toastTimer;

function getBannedUsers() {
  try {
    const users = JSON.parse(localStorage.getItem(bannedUsersKey) || '[]');
    return Array.isArray(users) ? users.filter((name) => typeof name === 'string') : [];
  } catch {
    return [];
  }
}

function isBannedUser(name) {
  return getBannedUsers().some((bannedName) => bannedName.toLowerCase() === name.trim().toLowerCase());
}

function isOwner() {
  return document.getElementById('userName').textContent.trim().toLowerCase() === ownerUserName.toLowerCase();
}

function updateOwnerControls() {
  const owner = isOwner();
  const inPrivateConversations = document.getElementById('topSection').textContent === 'Groups & DMs';
  document.getElementById('memberManagerButton').classList.toggle('hidden', !owner || inPrivateConversations);
  document.getElementById('botManagerButton').classList.toggle('hidden', !owner || inPrivateConversations);
  document.getElementById('topInviteButton').classList.toggle('hidden', inPrivateConversations);
}

const savedUserName = localStorage.getItem('codingCommunityDemoUser');
if (savedUserName && !isBannedUser(savedUserName)) {
  document.getElementById('userName').textContent = savedUserName;
  document.querySelector('.user-avatar').textContent = savedUserName.charAt(0).toUpperCase();
  loginScreen.classList.add('hidden');
  appShell.classList.remove('hidden');
  updateOwnerControls();
  if (!localStorage.getItem(activeAccountEmailKey)) {
    try {
      const accounts = JSON.parse(localStorage.getItem(accountsKey) || '[]');
      const account = Array.isArray(accounts) && accounts.find((item) => item && item.username?.toLowerCase() === savedUserName.toLowerCase());
      if (account?.email) localStorage.setItem(activeAccountEmailKey, account.email);
    } catch {
      // An account can still use chat if older local data is malformed.
    }
  }
} else if (savedUserName) {
  localStorage.removeItem('codingCommunityDemoUser');
}

function notify(message) {
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}

const spamAttempts = [];
const messageInput = document.getElementById('messageInput');

function spamStateKey() {
  const name = document.getElementById('userName').textContent.trim().toLowerCase();
  return `codingCommunitySpamState:${name}`;
}

function readSpamState() {
  try {
    const state = JSON.parse(localStorage.getItem(spamStateKey()) || '{}');
    return { warnings: Number(state.warnings) || 0, banned: state.banned === true };
  } catch {
    return { warnings: 0, banned: false };
  }
}

function writeSpamState(state) {
  try {
    localStorage.setItem(spamStateKey(), JSON.stringify(state));
  } catch {
    notify('Your moderation status could not be saved in this browser.');
  }
}

function enforceLocalBan() {
  [messageInput, conversationMessageInput].forEach((input) => {
    input.disabled = true;
    input.placeholder = 'You are banned from sending messages on this device';
    input.form.querySelector('button[type="submit"]').disabled = true;
  });
}

function isSpamMessage(text) {
  const now = Date.now();
  const normalizedText = text.toLowerCase().replace(/\\s+/g, ' ');
  spamAttempts.push({ time: now, text: normalizedText });
  while (spamAttempts.length && now - spamAttempts[0].time > 10000) spamAttempts.shift();
  const recentDuplicates = spamAttempts.filter((attempt) =>
    attempt.text === normalizedText && now - attempt.time <= 30000
  );
  return spamAttempts.length >= 5 || recentDuplicates.length >= 3;
}

function messageToRecord(article) {
  const avatar = article.querySelector('.avatar');
  const meta = article.querySelector('.message-meta');
  const role = meta.querySelector('.role-tag');
  return {
    name: meta.querySelector('strong').textContent,
    avatarText: avatar.textContent.trim().charAt(0),
    avatarClass: Array.from(avatar.classList).find((name) => name.startsWith('avatar-') || name === 'user-avatar') || 'avatar-purple',
    role: role?.textContent || '',
    roleClass: role?.classList.contains('role-staff') ? 'role-staff' : role?.classList.contains('role-vip') ? 'role-vip' : '',
    time: meta.querySelector('time')?.textContent || '',
    text: article.querySelector('.message-body p').textContent
  };
}

const starterMessages = Array.from(messagesElement.querySelectorAll('.message'), messageToRecord);
const welcomeCard = messagesElement.querySelector('.welcome-card');
let chatHistory = {};
try {
  const storedHistory = JSON.parse(localStorage.getItem(historyKey) || '{}');
  if (storedHistory && typeof storedHistory === 'object' && !Array.isArray(storedHistory)) {
    chatHistory = storedHistory;
  }
} catch {
  chatHistory = {};
}
if (!Array.isArray(chatHistory.general)) chatHistory.general = starterMessages;
const sampleChatSignatures = new Set([
  'astra|Good morning, everyone! Welcome to our little corner of the internet ✨',
  'moonlit|Just joined and already loving the energy here 🌙',
  'juno|Welcome! Check out #showcase — people are sharing some amazing projects today.'
]);
chatHistory.general = chatHistory.general.filter((record) =>
  !sampleChatSignatures.has(`${record.name}|${record.text}`)
);
['introductions', 'showcase', 'help', 'off-topic', 'server-ip'].forEach((channel) => {
  if (!Array.isArray(chatHistory[channel])) chatHistory[channel] = [];
});

let conversations = [];
try {
  const storedConversations = JSON.parse(localStorage.getItem(conversationsKey) || '[]');
  if (Array.isArray(storedConversations)) {
    conversations = storedConversations.filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string' && ['dm', 'group'].includes(item.type));
  }
} catch {
  conversations = [];
}
conversations.forEach((conversation) => {
  const key = `${conversation.type}-${conversation.id}`;
  if (!Array.isArray(chatHistory[key])) chatHistory[key] = [];
});

function saveConversations() {
  try {
    localStorage.setItem(conversationsKey, JSON.stringify(conversations));
  } catch {
    notify('Conversations could not be saved in this browser.');
  }
}

function saveHistory() {
  try {
    localStorage.setItem(historyKey, JSON.stringify(chatHistory));
  } catch {
    notify('Chat history could not be saved in this browser.');
  }
}

let bots = [];
try {
  const storedBots = JSON.parse(localStorage.getItem(botsKey) || '[]');
  if (Array.isArray(storedBots)) {
    bots = storedBots.filter((bot) => bot && typeof bot.name === 'string' && typeof bot.channel === 'string');
  }
} catch {
  bots = [];
}

function updateRankShop() {
  const account = getActiveAccount();
  const isCommunityOwner = account?.username?.trim().toLowerCase() === ownerUserName.toLowerCase();
  if (isCommunityOwner && account.rank !== 'Owner') {
    account.rank = 'Owner';
    try {
      localStorage.setItem(accountsKey, JSON.stringify(readAccounts()));
    } catch {
      notify('The Owner rank could not be saved in this browser.');
    }
  }
  const rank = isCommunityOwner ? 'Owner' : account?.rank || 'Member';
  document.getElementById('currentRank').textContent = rank;
  document.querySelectorAll('.rank-card').forEach((card) => {
    const rankButton = card.querySelector('.rank-button[data-rank]');
    if (!rankButton) return;
    const cardRank = rankButton.dataset.rank;
    const isCurrentRank = cardRank === rank;
    card.classList.toggle('current-rank-card', isCurrentRank);
    if (isCurrentRank) {
      rankButton.disabled = true;
      rankButton.replaceChildren(document.createTextNode('Your rank'));
    } else if (cardRank !== 'Member') {
      rankButton.disabled = false;
      const label = document.createTextNode(`Choose ${cardRank} `);
      const arrow = document.createElement('span');
      arrow.textContent = '→';
      rankButton.replaceChildren(label, arrow);
    }
  });
}

function saveBots() {
  try {
    localStorage.setItem(botsKey, JSON.stringify(bots));
  } catch {
    notify('Bot settings could not be saved in this browser.');
  }
}

function renderBots() {
  const members = document.getElementById('botMembers');
  const list = document.getElementById('botList');
  members.replaceChildren();
  list.replaceChildren();

  bots.forEach((bot) => {
    const member = document.createElement('div');
    member.className = 'online-person';
    const avatar = document.createElement('span');
    avatar.className = 'avatar avatar-blue';
    avatar.textContent = bot.name.charAt(0).toUpperCase();
    const status = document.createElement('span');
    status.className = 'status-dot';
    avatar.append(status);
    const details = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = bot.name;
    const subtitle = document.createElement('small');
    subtitle.textContent = `Bot · #${bot.channel}`;
    details.append(name, subtitle);
    const badge = document.createElement('span');
    badge.className = 'mini-role';
    badge.textContent = 'BOT';
    member.append(avatar, details, badge);
    members.append(member);

    const row = document.createElement('div');
    row.className = 'bot-list-item';
    const label = document.createElement('span');
    label.textContent = `${bot.name} · #${bot.channel}`;
    const remove = document.createElement('button');
    remove.className = 'bot-remove-button';
    remove.type = 'button';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', `Remove bot ${bot.name}`);
    remove.addEventListener('click', () => {
      bots = bots.filter((item) => item.id !== bot.id);
      saveBots();
      renderBots();
      notify(`${bot.name} removed from this browser.`);
    });
    row.append(label, remove);
    list.append(row);
  });
  if (!bots.length) {
    const empty = document.createElement('p');
    empty.className = 'bot-empty';
    empty.textContent = 'No bots added yet.';
    list.append(empty);
  }
}

function getMessageAuthorRank(name) {
  if (name.trim().toLowerCase() === ownerUserName.toLowerCase()) return 'Owner';
  const account = readAccounts().find((item) => item.username?.trim().toLowerCase() === name.trim().toLowerCase());
  return ['Helper', 'Moderator', 'Admin', 'Owner'].includes(account?.rank) ? account.rank : '';
}

function createMessage(record) {
  const message = document.createElement('article');
  message.className = 'message';
  const avatar = document.createElement('div');
  const allowedAvatarClasses = ['avatar-purple', 'avatar-blue', 'avatar-orange', 'avatar-pink', 'user-avatar'];
  avatar.className = `avatar ${allowedAvatarClasses.includes(record.avatarClass) ? record.avatarClass : 'avatar-purple'}`;
  avatar.textContent = record.avatarText || record.name.charAt(0).toUpperCase();

  const body = document.createElement('div');
  body.className = 'message-body';
  const meta = document.createElement('div');
  meta.className = 'message-meta';
  const name = document.createElement('strong');
  name.textContent = record.name;
  meta.append(name);
  if (record.role) {
    const role = document.createElement('span');
    role.className = `role-tag ${record.roleClass === 'role-staff' ? 'role-staff' : 'role-vip'}`;
    role.textContent = record.role;
    meta.append(role);
  }
  const rank = getMessageAuthorRank(record.name);
  if (rank) {
    const rankBadge = document.createElement('span');
    rankBadge.className = `role-tag rank-badge rank-${rank.toLowerCase()}`;
    rankBadge.textContent = rank;
    meta.append(rankBadge);
  }
  const time = document.createElement('time');
  time.textContent = record.time;
  meta.append(time);

  const paragraph = document.createElement('p');
  paragraph.textContent = record.text;
  body.append(meta, paragraph);
  message.append(avatar, body);
  return message;
}

function renderMessages(channel) {
  const isPrivateConversation = conversations.some((conversation) => `${conversation.type}-${conversation.id}` === channel);
  const target = isPrivateConversation ? conversationMessagesElement : messagesElement;
  target.replaceChildren();
  const divider = document.createElement('div');
  divider.className = 'date-divider';
  const today = document.createElement('span');
  today.textContent = 'TODAY';
  divider.append(today);
  target.append(divider);
  (chatHistory[channel] || []).forEach((record) => target.append(createMessage(record)));
  if (!isPrivateConversation && channel === 'general' && welcomeCard) target.append(welcomeCard);
  target.scrollTop = target.scrollHeight;
}

let activeChannel = document.querySelector('.active-channel').dataset.channel;
let activeConversation = activeChannel;

function renderConversations() {
  const list = document.getElementById('conversationList');
  const viewList = document.getElementById('conversationsViewList');
  list.replaceChildren();
  viewList.replaceChildren();
  conversations.forEach((conversation) => {
    const key = `${conversation.type}-${conversation.id}`;
    const sidebarButton = document.createElement('button');
    sidebarButton.type = 'button';
    sidebarButton.className = `conversation-item${activeConversation === key ? ' active-conversation' : ''}`;
    sidebarButton.dataset.conversation = key;
    const sidebarIcon = document.createElement('span');
    sidebarIcon.className = 'conversation-item-icon';
    sidebarIcon.textContent = conversation.type === 'group' ? '♧' : '@';
    const sidebarLabel = document.createElement('span');
    sidebarLabel.textContent = conversation.name;
    sidebarButton.append(sidebarIcon, sidebarLabel);
    if (conversation.muted) {
      sidebarButton.title = 'Muted chat';
      const mutedIcon = document.createElement('span');
      mutedIcon.className = 'conversation-muted-icon';
      mutedIcon.textContent = '🔕';
      sidebarButton.append(mutedIcon);
    }
    sidebarButton.addEventListener('click', () => selectConversation(conversation));
    list.append(sidebarButton);

    const viewButton = document.createElement('button');
    viewButton.type = 'button';
    viewButton.className = 'conversations-view-item';
    viewButton.dataset.conversation = key;
    const viewIcon = document.createElement('span');
    viewIcon.className = 'conversations-view-icon';
    viewIcon.textContent = conversation.type === 'group' ? '♧' : '@';
    const details = document.createElement('span');
    const name = document.createElement('strong');
    name.textContent = conversation.name;
    const type = document.createElement('small');
    type.textContent = conversation.type === 'group' ? 'Private group' : 'Direct message';
    details.append(name, type);
    viewButton.append(viewIcon, details);
    if (conversation.muted) {
      viewButton.title = 'Muted chat';
      const mutedIcon = document.createElement('span');
      mutedIcon.className = 'conversation-muted-icon';
      mutedIcon.textContent = '🔕';
      viewButton.append(mutedIcon);
    }
    viewButton.addEventListener('click', () => selectConversation(conversation));
    viewList.append(viewButton);
  });
  if (!conversations.length) {
    const empty = document.createElement('div');
    empty.className = 'conversations-empty';
    empty.textContent = 'No DMs or groups yet. Create a conversation to get started.';
    viewList.append(empty);
  }
}

renderBots();
renderConversations();

const conversationContextMenu = document.getElementById('conversationContextMenu');
const muteConversationOption = document.getElementById('muteConversationOption');
const deleteConversationOption = document.getElementById('deleteConversationOption');
let contextConversationId = '';
let longPressTimer;
let suppressConversationClick = false;
let pressStartPoint = null;

function closeConversationMenu() {
  conversationContextMenu.classList.add('hidden');
  contextConversationId = '';
}

function openConversationMenu(button, x, y) {
  const key = button.dataset.conversation;
  const conversation = conversations.find((item) => `${item.type}-${item.id}` === key);
  if (!conversation) return;
  contextConversationId = conversation.id;
  muteConversationOption.textContent = conversation.muted ? 'Unmute chat' : 'Mute chat';
  conversationContextMenu.classList.remove('hidden');
  const bounds = conversationContextMenu.getBoundingClientRect();
  conversationContextMenu.style.left = `${Math.max(8, Math.min(x, window.innerWidth - bounds.width - 8))}px`;
  conversationContextMenu.style.top = `${Math.max(8, Math.min(y, window.innerHeight - bounds.height - 8))}px`;
}

function findConversationButton(target) {
  const button = target.closest('[data-conversation]');
  return button && button.matches('.conversation-item, .conversations-view-item') ? button : null;
}

document.addEventListener('contextmenu', (event) => {
  const button = findConversationButton(event.target);
  if (!button) return;
  event.preventDefault();
  openConversationMenu(button, event.clientX, event.clientY);
});

document.addEventListener('pointerdown', (event) => {
  const button = findConversationButton(event.target);
  if (!button || event.button !== 0) return;
  pressStartPoint = { x: event.clientX, y: event.clientY };
  clearTimeout(longPressTimer);
  longPressTimer = setTimeout(() => {
    suppressConversationClick = true;
    openConversationMenu(button, event.clientX, event.clientY);
  }, 600);
});
['pointerup', 'pointercancel'].forEach((eventName) => {
  document.addEventListener(eventName, () => {
    clearTimeout(longPressTimer);
    pressStartPoint = null;
  });
});
document.addEventListener('pointermove', (event) => {
  if (!pressStartPoint) return;
  if (Math.hypot(event.clientX - pressStartPoint.x, event.clientY - pressStartPoint.y) > 12) {
    clearTimeout(longPressTimer);
    pressStartPoint = null;
  }
});
document.addEventListener('click', (event) => {
  const button = findConversationButton(event.target);
  if (suppressConversationClick && button) {
    event.preventDefault();
    event.stopImmediatePropagation();
    suppressConversationClick = false;
    return;
  }
  if (!conversationContextMenu.contains(event.target)) closeConversationMenu();
}, true);
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeConversationMenu();
});
window.addEventListener('resize', closeConversationMenu);
window.addEventListener('scroll', closeConversationMenu, true);

muteConversationOption.addEventListener('click', () => {
  const conversation = conversations.find((item) => item.id === contextConversationId);
  if (!conversation) return closeConversationMenu();
  conversation.muted = !conversation.muted;
  saveConversations();
  renderConversations();
  notify(conversation.muted ? `${conversation.name} muted.` : `${conversation.name} unmuted.`);
  closeConversationMenu();
});

deleteConversationOption.addEventListener('click', () => {
  const conversation = conversations.find((item) => item.id === contextConversationId);
  if (!conversation) return closeConversationMenu();
  const key = `${conversation.type}-${conversation.id}`;
  conversations = conversations.filter((item) => item.id !== conversation.id);
  delete chatHistory[key];
  saveConversations();
  saveHistory();
  renderConversations();
  closeConversationMenu();
  if (activeConversation === key) selectChannel('general');
  notify(`${conversation.name} deleted.`);
});

renderMessages(activeConversation);
updateRankShop();
if (readSpamState().banned) enforceLocalBan();

// Keep histories in sync between tabs using the same browser storage.
window.addEventListener('storage', (event) => {
  if (event.key !== historyKey || !event.newValue) return;
  try {
    const updatedHistory = JSON.parse(event.newValue);
    if (updatedHistory && typeof updatedHistory === 'object' && Array.isArray(updatedHistory[activeConversation])) {
      chatHistory = updatedHistory;
      renderMessages(activeConversation);
    }
  } catch {
    // Ignore malformed updates from another tab.
  }
});

document.getElementById('loginForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const email = form.elements.email.value.trim().toLowerCase();
  const password = form.elements.password.value;
  const requestedName = form.elements.username.value.trim();
  const serverName = form.elements.serverName.value.trim();
  if (!email || !password) return;

  let accounts;
  try {
    const storedAccounts = JSON.parse(localStorage.getItem(accountsKey) || '[]');
    accounts = Array.isArray(storedAccounts) ? storedAccounts : [];
  } catch {
    accounts = [];
  }

  let account = accounts.find((item) => item && item.email === email);
  let name;
  try {
    const passwordHash = await hashPassword(password);
    if (account) {
      if (account.passwordHash !== passwordHash) {
        notify('That email and password do not match this browser account.');
        return;
      }
      name = account.username;
    } else {
      if (!requestedName || !serverName) {
        notify('For a new account, enter a user name and server name too.');
        return;
      }
      name = requestedName;
      if (isBannedUser(name)) {
        notify('This username is banned from this browser.');
        return;
      }
      account = { email, username: name, serverName, passwordHash };
      accounts.push(account);
      localStorage.setItem(accountsKey, JSON.stringify(accounts));
    }
  } catch {
    notify('Account details could not be saved in this browser.');
    return;
  }

  if (isBannedUser(name)) {
    notify('This username is banned from this browser.');
    return;
  }
  document.getElementById('userName').textContent = name;
  document.querySelector('.user-avatar').textContent = name.charAt(0).toUpperCase();
  localStorage.setItem('codingCommunityDemoUser', name);
  localStorage.setItem(activeAccountEmailKey, email);
  form.reset();
  loginScreen.classList.add('hidden');
  appShell.classList.remove('hidden');
  updateOwnerControls();
  updateRankShop();
  if (readSpamState().banned) {
    enforceLocalBan();
    notify('This username is banned from messaging on this device.');
  }
});

async function hashPassword(password) {
  if (!window.crypto?.subtle) throw new Error('Secure hashing is unavailable');
  const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(password));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function openView(view) {
  const activeView = ['chat', 'shop', 'settings', 'conversations'].includes(view) ? view : 'chat';
  document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.view === activeView));
  document.getElementById('chatView').classList.toggle('hidden', activeView !== 'chat');
  document.getElementById('shopView').classList.toggle('hidden', activeView !== 'shop');
  document.getElementById('settingsView').classList.toggle('hidden', activeView !== 'settings');
  document.getElementById('conversationsView').classList.toggle('hidden', activeView !== 'conversations');
  document.getElementById('conversationChatView').classList.add('hidden');
  document.getElementById('topSection').textContent = activeView === 'shop' ? 'Rank shop' : activeView === 'settings' ? 'Settings' : activeView === 'conversations' ? 'Groups & DMs' : 'Community chat';
  updateOwnerControls();
  document.getElementById('topChannelSelect').value = activeChannel;
  document.querySelector('.channel-select-label').classList.toggle('hidden', activeView === 'conversations' || activeConversation !== activeChannel);
  document.querySelector('.breadcrumb-slash').classList.toggle('hidden', activeView === 'conversations' || activeConversation !== activeChannel);
  if (activeView === 'settings') loadAccountSettings();
}

document.querySelectorAll('.nav-item').forEach((button) => {
  button.addEventListener('click', () => openView(button.dataset.view));
});

document.getElementById('createConversationFromView').addEventListener('click', () => conversationDialog.showModal());
document.getElementById('backToConversations').addEventListener('click', () => openView('conversations'));
document.getElementById('voiceCallButton').addEventListener('click', () => notify('Voice calls are a demo feature and are not connected yet.'));
document.getElementById('videoCallButton').addEventListener('click', () => notify('Video calls are a demo feature and are not connected yet.'));

function selectChannel(channel) {
  const channelButton = document.querySelector(`.channel[data-channel="${channel}"]`);
  if (!channelButton) return;
  openView('chat');
  document.querySelectorAll('.channel').forEach((item) => item.classList.toggle('active-channel', item === channelButton));
  activeChannel = channel;
  activeConversation = channel;
  document.querySelectorAll('.conversation-item').forEach((item) => item.classList.remove('active-conversation'));
  document.getElementById('topChannelSelect').value = activeChannel;
  document.querySelector('.channel-select-label').classList.remove('hidden');
  document.querySelector('.breadcrumb-slash').classList.remove('hidden');
  const title = document.getElementById('channelTitle');
  title.replaceChildren(document.createTextNode('Welcome to '));
  const channelName = document.createElement('span');
  channelName.textContent = `#${activeChannel}`;
  title.append(channelName);
  document.getElementById('messageInput').placeholder = `Message #${activeChannel}`;
  renderMessages(activeConversation);
}

function selectConversation(conversation) {
  openView('conversations');
  activeConversation = `${conversation.type}-${conversation.id}`;
  document.querySelectorAll('.channel').forEach((item) => item.classList.remove('active-channel'));
  renderConversations();
  document.getElementById('conversationsView').classList.add('hidden');
  document.getElementById('conversationChatView').classList.remove('hidden');
  document.querySelector('.channel-select-label').classList.add('hidden');
  document.querySelector('.breadcrumb-slash').classList.add('hidden');
  document.getElementById('topSection').textContent = 'Groups & DMs';
  const title = document.getElementById('conversationTitle');
  title.textContent = `${conversation.type === 'group' ? 'Group · ' : 'DM · '}${conversation.name}`;
  conversationMessageInput.placeholder = `Message ${conversation.name}`;
  renderMessages(activeConversation);
}

document.querySelectorAll('.channel').forEach((button) => {
  button.addEventListener('click', () => selectChannel(button.dataset.channel));
});

document.getElementById('topChannelSelect').addEventListener('change', (event) => {
  selectChannel(event.currentTarget.value);
});

const conversationDialog = document.getElementById('conversationDialog');
const conversationType = document.getElementById('conversationType');
const conversationName = document.getElementById('conversationName');
const conversationNameLabel = document.getElementById('conversationNameLabel');
conversationType.addEventListener('change', () => {
  const isGroup = conversationType.value === 'group';
  conversationNameLabel.textContent = isGroup ? 'Group name' : 'Person’s name';
  conversationName.placeholder = isGroup ? 'Enter a group name' : 'Enter a person’s name';
});
document.getElementById('addConversationButton').addEventListener('click', () => conversationDialog.showModal());
document.getElementById('closeConversationDialog').addEventListener('click', () => conversationDialog.close());
conversationDialog.addEventListener('click', (event) => {
  if (event.target === conversationDialog) conversationDialog.close();
});
document.getElementById('conversationForm').addEventListener('submit', (event) => {
  event.preventDefault();
  const type = conversationType.value;
  const name = conversationName.value.trim();
  if (!name) return;
  if (conversations.some((item) => item.type === type && item.name.toLowerCase() === name.toLowerCase())) {
    return notify('That conversation already exists.');
  }
  const conversation = { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, type, name };
  conversations.push(conversation);
  chatHistory[`${type}-${conversation.id}`] = [];
  saveConversations();
  saveHistory();
  renderConversations();
  event.currentTarget.reset();
  conversationNameLabel.textContent = 'Person’s name';
  conversationName.placeholder = 'Enter a person’s name';
  conversationDialog.close();
  selectConversation(conversation);
});

function handleMessageSubmit(event) {
  event.preventDefault();
  const input = event.currentTarget.querySelector('input');
  const text = input.value.trim();
  if (!text) return;
  const spamState = readSpamState();
  if (spamState.banned) {
    enforceLocalBan();
    notify('You are banned from sending messages on this device.');
    return;
  }
  if (isSpamMessage(text)) {
    if (spamState.warnings > 0) {
      spamState.banned = true;
      writeSpamState(spamState);
      enforceLocalBan();
      notify('You have been banned from messaging on this device for repeated spam.');
    } else {
      spamState.warnings = 1;
      writeSpamState(spamState);
      notify('Warning: slow down and avoid repeated messages. Another spam violation will ban this username on this device.');
    }
    return;
  }
  const userName = document.getElementById('userName').textContent;
  const record = {
    name: userName,
    avatarText: userName.charAt(0).toUpperCase(),
    avatarClass: 'user-avatar',
    role: '',
    roleClass: '',
    time: new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' }).format(new Date()),
    text
  };
  if (!Array.isArray(chatHistory[activeConversation])) chatHistory[activeConversation] = [];
  chatHistory[activeConversation].push(record);
  saveHistory();
  renderMessages(activeConversation);
  input.value = '';
  const messageTarget = conversations.some((conversation) => `${conversation.type}-${conversation.id}` === activeConversation) ? conversationMessagesElement : messagesElement;
  messageTarget.lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

document.getElementById('messageForm').addEventListener('submit', handleMessageSubmit);
document.getElementById('conversationMessageForm').addEventListener('submit', handleMessageSubmit);

document.getElementById('conversationMessageForm').querySelector('.attach-button').addEventListener('click', () => notify('Attachments are not enabled in this demo.'));

const paymentDialog = document.getElementById('paymentDialog');
const paymentRankSummary = document.getElementById('paymentRankSummary');
let selectedRank = '';

document.querySelectorAll('.rank-button[data-rank]').forEach((button) => {
  button.addEventListener('click', () => {
    if (isOwner()) {
      notify('The owner account already has the Owner rank.');
      return;
    }
    selectedRank = button.dataset.rank;
    const price = button.closest('.rank-card').querySelector('.rank-price').textContent.trim().replace(/\\s+/g, ' ');
    paymentDialog.querySelector('#paymentDialogTitle').textContent = `Get the ${selectedRank} rank`;
    paymentRankSummary.textContent = `${selectedRank} · ${price}. Choose a payment method:`;
    document.getElementById('selectedRankName').textContent = selectedRank;
    paymentDialog.showModal();
  });
});

document.getElementById('closePaymentDialog').addEventListener('click', () => paymentDialog.close());
paymentDialog.addEventListener('click', (event) => {
  if (event.target === paymentDialog) paymentDialog.close();
});
paymentDialog.querySelectorAll('[data-payment]').forEach((button) => {
  button.addEventListener('click', () => {
    const accounts = readAccounts();
    const account = getActiveAccount(accounts);
    if (!account) {
      notify('Sign in again to save your rank.');
      paymentDialog.close();
      return;
    }
    account.rank = selectedRank;
    try {
      localStorage.setItem(accountsKey, JSON.stringify(accounts));
    } catch {
      notify('Your rank could not be saved in this browser.');
      return;
    }
    updateRankShop();
    notify(`Your rank is now ${selectedRank} in this demo. No payment was made.`);
    paymentDialog.close();
  });
});

const botDialog = document.getElementById('botDialog');
document.getElementById('botManagerButton').addEventListener('click', () => {
  if (!isOwner()) return notify('Only the owner can manage bots.');
  botDialog.showModal();
});
document.getElementById('closeBotDialog').addEventListener('click', () => botDialog.close());
document.getElementById('botForm').addEventListener('submit', (event) => {
  if (!isOwner()) {
    event.preventDefault();
    botDialog.close();
    notify('Only the owner can add bots.');
  }
});
botDialog.addEventListener('click', (event) => {
  if (event.target === botDialog) botDialog.close();
});
document.getElementById('botForm').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!isOwner()) return notify('Only the owner can add bots.');
  const form = event.currentTarget;
  const name = form.elements.botName.value.trim();
  const channel = form.elements.botChannel.value;
  const introduction = form.elements.botMessage.value.trim();
  if (!name) return;
  if (bots.some((bot) => bot.name.toLowerCase() === name.toLowerCase())) {
    notify('A bot with that name already exists.');
    return;
  }
  const bot = { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, name, channel };
  bots.push(bot);
  saveBots();
  renderBots();
  if (introduction) {
    chatHistory[channel].push({
      name,
      avatarText: name.charAt(0).toUpperCase(),
      avatarClass: 'avatar-blue',
      role: 'BOT',
      roleClass: 'role-vip',
      time: new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' }).format(new Date()),
      text: introduction
    });
    saveHistory();
    if (activeChannel === channel) renderMessages(activeChannel);
  }
  form.reset();
  notify(`${name} added to this browser.`);
});

function logOutCurrentUser() {
  localStorage.removeItem('codingCommunityDemoUser');
  localStorage.removeItem(activeAccountEmailKey);
  document.getElementById('loginForm').reset();
  appShell.classList.add('hidden');
  loginScreen.classList.remove('hidden');
  updateOwnerControls();
  document.getElementById('loginUserName').focus();
}

document.getElementById('logoutButton').addEventListener('click', logOutCurrentUser);

function readAccounts() {
  try {
    const stored = JSON.parse(localStorage.getItem(accountsKey) || '[]');
    return Array.isArray(stored) ? stored.filter((account) => account && typeof account.email === 'string') : [];
  } catch {
    return [];
  }
}

function getActiveAccount(accounts = readAccounts()) {
  const email = localStorage.getItem(activeAccountEmailKey);
  if (email) {
    const byEmail = accounts.find((account) => account.email.toLowerCase() === email.toLowerCase());
    if (byEmail) return byEmail;
  }
  const name = document.getElementById('userName').textContent.trim();
  return accounts.find((account) => account.username?.toLowerCase() === name.toLowerCase());
}

function loadAccountSettings() {
  const account = getActiveAccount();
  if (!account) {
    notify('Sign in again to edit account settings.');
    return;
  }
  const form = document.getElementById('settingsForm');
  form.elements.username.value = account.username || '';
  form.elements.email.value = account.email || '';
  form.elements.serverName.value = account.serverName || '';
  form.elements.bio.value = account.bio || '';
  form.elements.location.value = account.location || '';
  form.elements.pronouns.value = account.pronouns || '';
  form.elements.currentPassword.value = '';
  form.elements.newPassword.value = '';
  form.elements.confirmPassword.value = '';
}

document.getElementById('settingsForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const accounts = readAccounts();
  const account = getActiveAccount(accounts);
  if (!account) return notify('Sign in again to edit account settings.');

  const username = form.elements.username.value.trim();
  const email = form.elements.email.value.trim().toLowerCase();
  const currentPassword = form.elements.currentPassword.value;
  const newPassword = form.elements.newPassword.value;
  const confirmPassword = form.elements.confirmPassword.value;
  if (!username || !email) return notify('User name and email are required.');
  if (isBannedUser(username)) return notify('This username is banned from this browser.');
  if (accounts.some((item) => item !== account && item.email.toLowerCase() === email)) {
    return notify('An account with that email already exists in this browser.');
  }
  if (newPassword || confirmPassword) {
    if (!currentPassword) return notify('Enter your current password to change it.');
    if (newPassword.length < 6) return notify('Your new password must be at least 6 characters.');
    if (newPassword !== confirmPassword) return notify('The new passwords do not match.');
    try {
      if (await hashPassword(currentPassword) !== account.passwordHash) {
        return notify('Your current password is incorrect.');
      }
      account.passwordHash = await hashPassword(newPassword);
    } catch {
      return notify('Password changes are unavailable in this browser.');
    }
  }

  account.username = username;
  account.email = email;
  account.serverName = form.elements.serverName.value.trim();
  account.bio = form.elements.bio.value.trim();
  account.location = form.elements.location.value.trim();
  account.pronouns = form.elements.pronouns.value.trim();
  try {
    localStorage.setItem(accountsKey, JSON.stringify(accounts));
    localStorage.setItem(activeAccountEmailKey, email);
    localStorage.setItem('codingCommunityDemoUser', username);
  } catch {
    return notify('Account details could not be saved in this browser.');
  }
  document.getElementById('userName').textContent = username;
  document.querySelector('.user-avatar').textContent = username.charAt(0).toUpperCase();
  updateOwnerControls();
  form.elements.currentPassword.value = '';
  form.elements.newPassword.value = '';
  form.elements.confirmPassword.value = '';
  notify('Your account settings have been saved.');
});

const memberDialog = document.getElementById('memberDialog');
document.getElementById('memberManagerButton').addEventListener('click', () => {
  if (!isOwner()) return notify('Only the owner can manage members.');
  memberDialog.showModal();
});
document.getElementById('closeMemberDialog').addEventListener('click', () => memberDialog.close());
memberDialog.addEventListener('click', (event) => {
  if (event.target === memberDialog) memberDialog.close();
});
document.getElementById('memberForm').addEventListener('submit', (event) => {
  event.preventDefault();
  if (!isOwner()) return notify('Only the owner can manage members.');
  const form = event.currentTarget;
  const targetName = form.elements.username.value.trim();
  const action = event.submitter?.value;
  if (!targetName || !['kick', 'ban'].includes(action)) return;
  if (targetName.toLowerCase() === ownerUserName.toLowerCase()) {
    notify('The owner account cannot be kicked or banned.');
    return;
  }
  const currentName = document.getElementById('userName').textContent.trim();
  if (action === 'ban') {
    const bannedUsers = getBannedUsers();
    if (!bannedUsers.some((name) => name.toLowerCase() === targetName.toLowerCase())) {
      bannedUsers.push(targetName);
      localStorage.setItem(bannedUsersKey, JSON.stringify(bannedUsers));
    }
    memberDialog.close();
    form.reset();
    if (targetName.toLowerCase() === currentName.toLowerCase()) {
      logOutCurrentUser();
      notify(`${targetName} has been banned from this browser.`);
    } else {
      notify(`${targetName} is banned from signing in on this browser.`);
    }
    return;
  }
  memberDialog.close();
  form.reset();
  if (targetName.toLowerCase() === currentName.toLowerCase()) {
    logOutCurrentUser();
    notify(`${targetName} has been kicked from this browser.`);
  } else {
    notify('A kick can only end the currently signed-in session in this browser.');
  }
});

document.getElementById('themeButton').addEventListener('click', () => document.body.classList.toggle('light-theme'));

const inviteDialog = document.getElementById('inviteDialog');
const inviteLink = () => `${window.location.origin}${window.location.pathname}${window.location.search}`;
const inviteMessage = () => `Join me in the CodingCommunity! ${inviteLink()}`;

async function copyInviteLink() {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(inviteLink());
    } else {
      const temporaryInput = document.createElement('textarea');
      temporaryInput.value = inviteLink();
      temporaryInput.setAttribute('readonly', '');
      temporaryInput.style.position = 'fixed';
      temporaryInput.style.opacity = '0';
      document.body.append(temporaryInput);
      temporaryInput.select();
      const copied = document.execCommand('copy');
      temporaryInput.remove();
      if (!copied) throw new Error('Copy failed');
    }
    notify('Invite link copied. Share it with a friend!');
    return true;
  } catch {
    notify('Could not copy the invite link. Please copy the page address.');
    return false;
  }
}

document.getElementById('inviteButton').addEventListener('click', () => inviteDialog.showModal());
document.getElementById('topInviteButton').addEventListener('click', () => inviteDialog.showModal());
document.getElementById('closeInviteDialog').addEventListener('click', () => inviteDialog.close());
inviteDialog.addEventListener('click', (event) => {
  if (event.target === inviteDialog) inviteDialog.close();
});
document.getElementById('discordInvite').addEventListener('click', () => {
  window.open('https://discord.gg/CpufbQhT4', '_blank', 'noopener,noreferrer');
});
document.getElementById('whatsappInvite').addEventListener('click', () => {
  window.open(`https://wa.me/?text=${encodeURIComponent(inviteMessage())}`, '_blank', 'noopener,noreferrer');
});
document.getElementById('instagramInvite').addEventListener('click', async () => {
  const copied = await copyInviteLink();
  if (copied) window.open('https://www.instagram.com/', '_blank', 'noopener,noreferrer');
});
document.getElementById('copyInviteLink').addEventListener('click', copyInviteLink);
document.getElementById('profileButton').addEventListener('click', () => notify('Signed in to the CodingCommunity demo.'));
document.getElementById('helpLink').addEventListener('click', () => {
  document.querySelector('[data-view="chat"]').click();
  document.querySelector('[data-channel="help"]').click();
});
document.querySelector('.tiny-add').addEventListener('click', () => notify('Channel management can be connected to your server settings.'));
document.querySelector('.attach-button').addEventListener('click', () => notify('Attachments are not enabled in this demo.'));

// Pointer events cover both mouse clicks and touch taps.
document.addEventListener('pointerdown', (event) => {
  const target = event.target.closest('button, .user-profile, .payment-option, .invite-option');
  if (!target || target.disabled || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const bounds = target.getBoundingClientRect();
  const ripple = document.createElement('span');
  ripple.className = 'interaction-ripple';
  ripple.style.left = `${event.clientX - bounds.left}px`;
  ripple.style.top = `${event.clientY - bounds.top}px`;
  target.append(ripple);
  ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
});
