// app.js
const socket = io();
let username = localStorage.getItem('chat_username') || null;
if (!username) {
  const name = prompt('Enter your display name (leave blank for Anonymous):');
  username = name && name.trim() ? name.trim() : 'Anonymous';
  localStorage.setItem('chat_username', username);
}

const messagesEl = document.getElementById('messages');
const form = document.getElementById('sendForm');
const input = document.getElementById('inputMsg');

function timeFromTimestamp(ts) {
  const d = new Date(ts);
  // format like 12:31 PM
  return d.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
}

function addMessageToDOM(msg) {
  const me = (msg.username === username);
  const wrapper = document.createElement('div');
  wrapper.classList.add('msg', me ? 'right' : 'left');

  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  avatar.textContent = (msg.username && msg.username[0]) ? msg.username[0].toUpperCase() : 'A';

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.innerHTML = `<strong style="font-size:13px">${msg.username}</strong><div style="margin-top:6px">${escapeHtml(msg.message)}</div><div class="meta">${timeFromTimestamp(msg.timestamp)}</div>`;

  wrapper.appendChild(avatar);
  wrapper.appendChild(bubble);
  messagesEl.appendChild(wrapper);
  // scroll to bottom
  messagesEl.parentElement.scrollTop = messagesEl.parentElement.scrollHeight;
}

// basic HTML escape
function escapeHtml(s) {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
    ;
}

// load existing messages
async function loadMessages() {
  try {
    const res = await fetch('/api/messages');
    const msgs = await res.json();
    messagesEl.innerHTML = '';
    msgs.forEach(addMessageToDOM);
    // scroll to bottom
    messagesEl.parentElement.scrollTop = messagesEl.parentElement.scrollHeight;
  } catch (err) {
    console.error('Failed to load messages', err);
  }
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  // send via socket
  socket.emit('send_message', {
    username,
    message: text
  });
  input.value = '';
});

// receive new messages pushed from server
socket.on('new_message', (msg) => {
  addMessageToDOM(msg);
});

// initial load
loadMessages();
