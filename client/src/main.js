import { io } from 'socket.io-client';

const STORAGE_KEY = 'astrum:username';

const login_screen   = document.getElementById('login');
const login_form     = document.querySelector('.login-form');
const username_input = document.getElementById('username');
const chatbox        = document.getElementById('chatbox');
const msg_input      = document.getElementById('message-field');

const socket = io('ws://localhost:3000', { autoConnect: false });

let username = '';

socket.on('connect', () => {
    socket.emit('login', username);
});

function enter_app(name) {
    username = name;
    localStorage.setItem(STORAGE_KEY, name);

    login_screen.hidden = true;
    chatbox.hidden = false;

    if (socket.connected) {
        socket.emit('login', name);
    } else {
        socket.connect();
    }

    msg_input.focus();
}

function send_message(e) {
    e.preventDefault();
    if (msg_input.value && socket.connected) {
        socket.emit('message', msg_input.value);
        msg_input.value = "";
    }
    msg_input.focus();
}

login_form.addEventListener('submit', (e) => {
    e.preventDefault();

    const name = username_input.value.trim().replace(/\s+/g, ' ');
    if (!name) {
        username_input.setCustomValidity('Please enter a name.');
        username_input.reportValidity();
        return;
    }

    enter_app(name);
});

username_input.addEventListener('input', () => {
    username_input.setCustomValidity('');
});

document.querySelector('.message-form').addEventListener('submit', send_message);
msg_input.addEventListener('keydown', function (e) {
    if (e.code === "Enter") send_message(e);
});

socket.on('message', (data) => {
    const msg = document.createElement('p');
    msg.textContent = data;
    document.getElementById('messages').appendChild(msg);
})

msg_input.addEventListener('keypress', () => {
    if (socket.connected) socket.emit('activity', username);
});

const saved_username = (localStorage.getItem(STORAGE_KEY) || '').trim();
if (saved_username) enter_app(saved_username);
