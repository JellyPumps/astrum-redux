import { socket } from './socket.js';

export function init_campaign_page({ on_close }) {
    let page = null;
    let refs = {};
    let active_campaign = null;
    let active_role = 'owner';
    let pending = false;
    let message_timer;

    function show_message(text, type = 'success') {
        if (!refs.message) return;

        refs.message.textContent = text;
        refs.message.dataset.type = type;
        refs.message.hidden = false;

        clearTimeout(message_timer);
        message_timer = setTimeout(() => {
            if (!refs.message) return;
            refs.message.hidden = true;
            refs.message.textContent = '';
        }, 4500);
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

    function set_pending(value) {
        pending = value;

        for (const button of [
            refs.make_map_btn,
            refs.toggle_open_btn,
            refs.edit_rules_btn,
            refs.copy_btn,
            refs.delete_btn,
            refs.leave_btn,
            refs.save_rules_btn,
            refs.cancel_rules_btn,
        ]) {
            if (button) button.disabled = value;
        }
    }

    function render_maps(campaign) {
        refs.map_list.replaceChildren();

        const count = campaign.maps.length;
        refs.maps_count.textContent = `${count} ${count === 1 ? 'map' : 'maps'}`;
        refs.map_list.hidden = count === 0;
        refs.maps_empty.hidden = count > 0;

        for (const map of campaign.maps) {
            const item = document.createElement('li');
            item.className = 'campaign-map-item';

            const name = document.createElement('span');
            name.className = 'campaign-map-name';
            name.textContent = map.name;

            item.appendChild(name);
            refs.map_list.appendChild(item);
        }
    }

    function render_campaign(campaign) {
        active_campaign = campaign;

        refs.title.textContent = campaign.name;

        refs.tags.replaceChildren();
        for (const tag of campaign.tags) {
            const chip = document.createElement('span');
            chip.className = 'tag-chip';
            chip.textContent = tag;
            refs.tags.appendChild(chip);
        }
        refs.tags.hidden = campaign.tags.length === 0;

        refs.status.textContent = campaign.is_open ? 'Open to players' : 'Closed to players';
        refs.status.dataset.open = String(campaign.is_open);

        refs.rules_value.textContent = campaign.rules || 'Not specified.';
        refs.invite_code.textContent = campaign.id;
        refs.invite_code.title = campaign.id;
        refs.toggle_open_btn.textContent = campaign.is_open ? 'Close to Players' : 'Open to Players';

        render_maps(campaign);
    }

    function apply_role() {
        const is_owner = active_role === 'owner';

        refs.invite_meta.hidden = !is_owner;
        refs.actions.hidden = !is_owner;
        refs.rules_form.hidden = true;
        refs.delete_btn.hidden = !is_owner;
        refs.leave_btn.hidden = is_owner;
    }

    async function run_action(event, payload, on_success) {
        if (!active_campaign || pending) return;

        const campaign_id = active_campaign.id;
        set_pending(true);
        const response = await reply_with_timeout(event, { campaign_id, ...payload });
        set_pending(false);

        if (!page || !active_campaign || active_campaign.id !== campaign_id) return;

        if (!response.ok) {
            show_message(response.error || 'Something went wrong.', 'error');
            return;
        }

        if (response.campaign) render_campaign(response.campaign);
        if (on_success) on_success(response);
    }

    function build_page() {
        const el = document.createElement('div');
        el.id = 'campaign-page';
        el.innerHTML = `
            <div class="campaign-page-card">
                <header class="campaign-page-header">
                    <div class="campaign-page-heading">
                        <div class="campaign-page-title-row">
                            <h1 class="campaign-page-title"></h1>
                            <span class="campaign-status"></span>
                        </div>
                        <div class="tag-list campaign-page-tags"></div>
                    </div>
                </header>
                <div class="campaign-meta-grid">
                    <div class="campaign-meta-item">
                        <span class="campaign-meta-label">Campaign Rules</span>
                        <p class="campaign-rules-value"></p>
                    </div>
                    <div class="campaign-meta-item campaign-invite-meta">
                        <span class="campaign-meta-label">Invite Code</span>
                        <div class="campaign-invite-row">
                            <code class="campaign-invite-code"></code>
                            <button class="pill-button pill-button-small" id="copy-invite-btn" type="button">Copy</button>
                        </div>
                    </div>
                </div>
                <div class="campaign-actions">
                    <button class="pill-button" id="make-map-btn" type="button">Make Map</button>
                    <button class="pill-button" id="toggle-open-btn" type="button">Open to Players</button>
                    <button class="pill-button pill-button-secondary" id="edit-rules-btn" type="button">Campaign Rules</button>
                </div>
                <form class="campaign-rules-form" id="campaign-rules-form" hidden>
                    <label for="campaign-rules-input">Campaign Rules</label>
                    <div class="pill-form field-shell">
                        <input class="pill-input" id="campaign-rules-input" type="text" maxlength="200" placeholder="Rules" autocomplete="off">
                    </div>
                    <div class="form-actions">
                        <button class="pill-button pill-button-secondary" id="cancel-rules-btn" type="button">Cancel</button>
                        <button class="pill-button" id="save-rules-btn" type="submit">Save Rules</button>
                    </div>
                </form>
                <p class="form-message" id="campaign-page-message" role="status" aria-live="polite" hidden></p>
                <section class="campaign-maps">
                    <div class="campaign-section-heading">
                        <h2>Maps</h2>
                        <span class="campaign-maps-count"></span>
                    </div>
                    <ul class="campaign-map-list" id="campaign-map-list"></ul>
                    <p class="campaign-empty-state" id="campaign-maps-empty">No maps yet.</p>
                </section>
                <div class="campaign-danger-zone">
                    <button class="pill-button pill-button-secondary" id="leave-campaign-btn" type="button" hidden>Leave Campaign</button>
                    <button class="pill-button pill-button-danger" id="delete-campaign-btn" type="button">Delete Campaign</button>
                </div>
            </div>
        `;

        refs = {
            title: el.querySelector('.campaign-page-title'),
            status: el.querySelector('.campaign-status'),
            tags: el.querySelector('.campaign-page-tags'),
            rules_value: el.querySelector('.campaign-rules-value'),
            invite_meta: el.querySelector('.campaign-invite-meta'),
            invite_code: el.querySelector('.campaign-invite-code'),
            copy_btn: el.querySelector('#copy-invite-btn'),
            actions: el.querySelector('.campaign-actions'),
            make_map_btn: el.querySelector('#make-map-btn'),
            toggle_open_btn: el.querySelector('#toggle-open-btn'),
            edit_rules_btn: el.querySelector('#edit-rules-btn'),
            rules_form: el.querySelector('#campaign-rules-form'),
            rules_input: el.querySelector('#campaign-rules-input'),
            cancel_rules_btn: el.querySelector('#cancel-rules-btn'),
            save_rules_btn: el.querySelector('#save-rules-btn'),
            message: el.querySelector('#campaign-page-message'),
            map_list: el.querySelector('#campaign-map-list'),
            maps_count: el.querySelector('.campaign-maps-count'),
            maps_empty: el.querySelector('#campaign-maps-empty'),
            delete_btn: el.querySelector('#delete-campaign-btn'),
            leave_btn: el.querySelector('#leave-campaign-btn'),
        };

        refs.make_map_btn.addEventListener('click', () => {
            run_action('create-map', {}, (response) => {
                show_message(`${response.map?.name || 'Map'} created.`, 'success');
            });
        });

        refs.toggle_open_btn.addEventListener('click', () => {
            if (!active_campaign) return;
            const open = !active_campaign.is_open;

            run_action('set-campaign-open', { open }, () => {
                show_message(
                    open ? 'Campaign is now open to players.' : 'Campaign is now closed to players.',
                    'success'
                );
            });
        });

        refs.edit_rules_btn.addEventListener('click', () => {
            if (!active_campaign) return;

            const opening = refs.rules_form.hidden;
            refs.rules_form.hidden = !opening;
            refs.rules_input.value = active_campaign.rules || '';

            if (opening) refs.rules_input.focus();
        });

        refs.cancel_rules_btn.addEventListener('click', () => {
            refs.rules_form.hidden = true;
            refs.rules_input.value = active_campaign?.rules || '';
        });

        refs.rules_form.addEventListener('submit', (e) => {
            e.preventDefault();
            if (!active_campaign) return;

            const rules = refs.rules_input.value.trim();
            run_action('update-campaign-rules', { rules }, () => {
                refs.rules_form.hidden = true;
                show_message('Campaign rules saved.', 'success');
            });
        });

        refs.copy_btn.addEventListener('click', async () => {
            if (!active_campaign) return;

            try {
                await navigator.clipboard.writeText(active_campaign.id);
                show_message('Invite code copied.', 'success');
            } catch {
                show_message(`Invite code: ${active_campaign.id}`, 'info');
            }
        });

        refs.leave_btn.addEventListener('click', async () => {
            if (!active_campaign || pending) return;

            const campaign_id = active_campaign.id;
            set_pending(true);
            const response = await reply_with_timeout('leave-campaign', { campaign_id });
            set_pending(false);

            if (!response.ok) {
                show_message(response.error || 'Could not leave campaign.', 'error');
                return;
            }

            close();
            if (on_close) on_close();
        });

        refs.delete_btn.addEventListener('click', async () => {
            if (!active_campaign || pending) return;

            const name = active_campaign.name;
            const campaign_id = active_campaign.id;

            if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;

            set_pending(true);
            const response = await reply_with_timeout('delete-campaign', { campaign_id });
            set_pending(false);

            if (!response.ok) {
                show_message(response.error || 'Could not delete campaign.', 'error');
                return;
            }

            close();
            if (on_close) on_close();
        });

        document.getElementById('app').appendChild(el);
        return el;
    }

    function open(campaign, { role = 'owner' } = {}) {
        close();
        active_role = role;
        page = build_page();
        apply_role();
        render_campaign(campaign);
    }

    function close() {
        clearTimeout(message_timer);
        if (page) page.remove();
        page = null;
        refs = {};
        active_campaign = null;
        active_role = 'owner';
        pending = false;
    }

    socket.on('campaign-removed', () => {
        if (!page) return;
        close();
        if (on_close) on_close();
    });

    return { open, close };
}
