import '@fontsource-variable/unbounded';
import { socket } from './socket.js';
import {
    join_campaign_btn,
    create_campaign_btn,
    joining_campaign,
    creating_campaign,
    msg_input,
    message_form,
    show_screen,
    append_message,
    show_activity,
} from './ui.js';

function send_message(e) {
    e.preventDefault();
    if (msg_input.value && socket.connected) {
        socket.emit('message', msg_input.value);
        msg_input.value = '';
    }
    msg_input.focus();
}

function play() {
    var audio = document.getElementById('click-audio');
    audio.play();
}

document.body.addEventListener('click', play);

join_campaign_btn.addEventListener('click', () => {
    show_screen(joining_campaign);
});

create_campaign_btn.addEventListener('click', () => {
    show_screen(creating_campaign);
});

message_form.addEventListener('submit', send_message);
msg_input.addEventListener('keydown', function (e) {
    if (e.code === 'Enter') send_message(e);
});

socket.on('message', append_message);

msg_input.addEventListener('keypress', () => {
    if (socket.connected) socket.emit('activity');
});

socket.on('activity', show_activity);
