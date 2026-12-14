const socket = new WebSocket('ws://localhost:3000');

function send_message(e) {
    e.preventDefault();
    const input = document.querySelector('input');
    if (input.value) {
        socket.send(input.value);
        input.value = "";
    }
    input.focus();
}

document.querySelector('form').addEventListener('submit', send_message);

socket.addEventListener('message', ({ data }) => {
    const msg = document.createElement('p');
    msg.textContent = data;
    document.getElementById('messages').appendChild(msg);
})