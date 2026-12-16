import '@fontsource-variable/unbounded';
import { socket } from './socket.js';
import { init_create_campaign } from './create-campaign.js';
import { init_joining_campaign } from './joining-campaign.js';
import { init_campaign_page } from './campaign-page.js';
import {
    setup,
    join_campaign_btn,
    create_campaign_btn,
    joining_campaign,
    creating_campaign,
    msg_input,
    message_form,
    hide_setup_screens,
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

const campaign_page = init_campaign_page({
    on_close: () => {
        show_screen(setup);
        create_campaign_btn.focus();
    },
});

const joining_campaign_page = init_joining_campaign({
    on_back: () => {
        show_screen(setup);
        join_campaign_btn.focus();
    },
    on_joined: (campaign, role) => {
        hide_setup_screens();
        campaign_page.open(campaign, { role });
    },
});

join_campaign_btn.addEventListener('click', () => {
    show_screen(joining_campaign);
    joining_campaign_page.open();
});

const create_campaign = init_create_campaign({
    on_back: () => {
        show_screen(setup);
        create_campaign_btn.focus();
    },
    on_submit: (campaign) => new Promise((resolve) => {
        if (!socket.connected) {
            resolve({ ok: false, error: 'Not connected to the server.' });
            return;
        }

        socket.timeout(8000).emit('create-campaign', campaign, (err, response) => {
            resolve(err
                ? { ok: false, error: 'The server did not respond. Please try again.' }
                : response);
        });
    }),
    on_created: (campaign) => {
        hide_setup_screens();
        campaign_page.open(campaign, { role: 'owner' });
    },
});

create_campaign_btn.addEventListener('click', () => {
    show_screen(creating_campaign);
    create_campaign.focus();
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
