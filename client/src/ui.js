export const setup               = document.getElementById('setup');
export const join_campaign_btn   = document.getElementById('join-campaign');
export const create_campaign_btn = document.getElementById('create-campaign');
export const joining_campaign    = document.getElementById('joining-campaign');
export const creating_campaign   = document.getElementById('creating-campaign');
export const chatbox             = document.getElementById('chatbox');
export const msg_input           = document.getElementById('message-field');
export const activity            = document.querySelector('.activity');
export const message_form        = document.querySelector('.message-form');
export const messages            = document.getElementById('messages');

const setup_screens = [setup, joining_campaign, creating_campaign];

export function hide_setup_screens() {
    for (const s of setup_screens) {
        s.hidden = true;
    }
}

export function show_screen(screen) {
    hide_setup_screens();
    screen.hidden = false;
}

export function append_message(text) {
    activity.textContent = '';
    const msg = document.createElement('p');
    msg.textContent = text;
    messages.appendChild(msg);
}

let activity_timer;

export function show_activity() {
    activity.textContent = 'Someone is typing...';
    clearTimeout(activity_timer);
    activity_timer = setTimeout(() => {
        activity.textContent = '';
    }, 3000);
}
