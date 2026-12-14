import { io } from 'socket.io-client';

const socket = io('ws://localhost:3000');

function send_message(e) {
    e.preventDefault();
    const input = document.querySelector('input');
    if (input.value) {
        socket.emit('message', input.value);
        input.value = "";
    }
    input.focus();
}

document.querySelector('form').addEventListener('submit', send_message);

socket.on('message', (data) => {
    const msg = document.createElement('p');
    msg.textContent = data;
    document.getElementById('messages').appendChild(msg);
})