import { socket } from './socket.js';

export function init_joining_campaign({ on_back, on_joined }) {
    const section       = document.getElementById('joining-campaign');
    const list_el       = document.getElementById('campaign-list');
    const empty_el      = document.getElementById('campaign-list-empty');
    const message_el    = document.getElementById('join-campaign-message');
    const back_btn      = document.getElementById('back-from-join');
    const refresh_btn   = document.getElementById('refresh-campaigns');

    let campaigns = [];
    let open_password_id = null;
    let pending = false;
    let request_id = 0;
    let message_timer;

    function show_message(text, type = 'error') {
        message_el.textContent = text;
        message_el.dataset.type = type;
        message_el.hidden = false;

        clearTimeout(message_timer);
        message_timer = setTimeout(hide_message, 4500);
    }

    function hide_message() {
        clearTimeout(message_timer);
        message_el.textContent = '';
        message_el.hidden = true;
        message_el.removeAttribute('data-type');
    }

    function set_pending(value) {
        pending = value;
        refresh_btn.disabled = value;
        back_btn.disabled = value;

        for (const button of list_el.querySelectorAll('button')) {
            button.disabled = value;
        }
    }

    function reply_with_timeout(event, payload) {
        return new Promise((resolve) => {
            if (!socket.connected) {
                resolve({ ok: false, error: 'Not connected to the server.' });
                return;
            }

            socket.timeout(8000).emit(event, payload, (err, response) => {
                if (err) {
                    resolve({ ok: false, error: 'The server did not respond. Please try again.' });
                    return;
                }

                resolve(response || { ok: false, error: 'Unexpected server response.' });
            });
        });
    }

    function render_campaigns() {
        list_el.replaceChildren();
        empty_el.hidden = campaigns.length > 0;

        for (const campaign of campaigns) {
            const item = document.createElement('article');
            item.className = 'campaign-list-item';

            const info = document.createElement('div');
            info.className = 'campaign-list-info';

            const name = document.createElement('h2');
            name.className = 'campaign-list-name';
            name.textContent = campaign.name;
            info.appendChild(name);

            if (campaign.tags.length > 0) {
                const tags = document.createElement('div');
                tags.className = 'tag-list';

                for (const tag of campaign.tags) {
                    const chip = document.createElement('span');
                    chip.className = 'tag-chip';
                    chip.textContent = tag;
                    tags.appendChild(chip);
                }
                info.appendChild(tags);
            }

            if (campaign.rules) {
                const rules = document.createElement('p');
                rules.className = 'campaign-list-rules';
                rules.textContent = campaign.rules;
                info.appendChild(rules);
            }

            const side = document.createElement('div');
            side.className = 'campaign-list-side';

            const join_btn = document.createElement('button');
            join_btn.type = 'button';
            join_btn.className = 'pill-button campaign-join-btn';
            join_btn.textContent = 'Join';

            let password_form = null;
            let password_input = null;

            if (campaign.has_password) {
                password_form = document.createElement('form');
                password_form.className = 'campaign-password-form';
                password_form.hidden = open_password_id !== campaign.id;

                const shell = document.createElement('div');
                shell.className = 'pill-form field-shell';

                password_input = document.createElement('input');
                password_input.className = 'pill-input';
                password_input.type = 'password';
                password_input.placeholder = 'Password';
                password_input.maxLength = 64;
                password_input.autocomplete = 'off';
                shell.appendChild(password_input);

                const submit_btn = document.createElement('button');
                submit_btn.type = 'submit';
                submit_btn.className = 'pill-button';
                submit_btn.textContent = 'Join';

                password_form.append(shell, submit_btn);
                password_form.addEventListener('submit', (e) => {
                    e.preventDefault();
                    join_campaign(campaign.id, password_input.value);
                });

                join_btn.addEventListener('click', () => {
                    const showing = !password_form.hidden;
                    for (const other of list_el.querySelectorAll('.campaign-password-form')) {
                        other.hidden = true;
                    }

                    if (!showing) {
                        password_form.hidden = false;
                        open_password_id = campaign.id;
                        password_input.focus();
                    } else {
                        open_password_id = null;
                    }
                });
            } else {
                join_btn.addEventListener('click', () => join_campaign(campaign.id, null));
            }

            side.appendChild(join_btn);
            item.append(info, side);
            if (password_form) item.appendChild(password_form);
            list_el.appendChild(item);
        }
    }

    async function load_campaigns() {
        const this_request = ++request_id;
        const response = await reply_with_timeout('list-campaigns', {});

        if (this_request !== request_id) return;

        if (!response.ok) {
            campaigns = [];
            render_campaigns();
            show_message(response.error || 'Could not load campaigns.', 'error');
            return;
        }

        campaigns = response.campaigns || [];
        render_campaigns();
    }

    async function join_campaign(campaign_id, password) {
        if (pending) return;

        hide_message();
        set_pending(true);
        const response = await reply_with_timeout('join-campaign', {
            campaign_id,
            password: password || null,
        });
        set_pending(false);

        if (!response.ok) {
            show_message(response.error || 'Could not join campaign.', 'error');
            return;
        }

        open_password_id = null;
        if (on_joined) on_joined(response.campaign, response.role || 'player');
    }

    back_btn.addEventListener('click', () => {
        if (pending) return;
        if (on_back) on_back();
    });

    refresh_btn.addEventListener('click', () => {
        if (pending) return;
        hide_message();
        load_campaigns();
    });

    socket.on('campaigns-changed', () => {
        if (section.hidden || pending) return;
        if (open_password_id) return;
        load_campaigns();
    });

    socket.on('connect', () => {
        if (section.hidden) return;
        load_campaigns();
    });

    function open() {
        hide_message();
        open_password_id = null;
        load_campaigns();
    }

    return { open };
}
