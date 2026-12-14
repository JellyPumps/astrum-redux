import { io } from 'socket.io-client';

const socket    = io('ws://localhost:3000');
const activity  = document.querySelector('.activity');
const msg_input = document.getElementById('message-field');

function send_message(e) {
    e.preventDefault();
    if (msg_input.value) {
        socket.emit('message', msg_input.value);
        msg_input.value = "";
    }
    msg_input.focus();
}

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
    socket.emit('activity', socket.id.substring(0, 5))
});