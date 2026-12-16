const MAX_TAGS = 8;
const MAX_TAG_LENGTH = 20;

export function init_create_campaign({ on_back, on_submit, on_created }) {
    const form                 = document.getElementById('create-campaign-form');
    const name_input           = document.getElementById('campaign-name');
    const name_error           = document.getElementById('campaign-name-error');
    const tag_input            = document.getElementById('campaign-tags');
    const tag_list             = document.getElementById('campaign-tag-list');
    const tags_error           = document.getElementById('campaign-tags-error');
    const password_input       = document.getElementById('campaign-password');
    const password_toggle      = document.getElementById('toggle-campaign-password');
    const message              = document.getElementById('create-campaign-message');
    const back_btn             = document.getElementById('back-from-create-campaign');
    const submit_btn           = document.getElementById('create-campaign-submit');

    let tags = [];
    let submitting = false;

    function show_field_error(input, error_el, text) {
        error_el.textContent = text;
        error_el.hidden = false;
        input.closest('.field-shell')?.classList.add('invalid');
        input.setAttribute('aria-invalid', 'true');
    }

    function clear_field_error(input, error_el) {
        error_el.textContent = '';
        error_el.hidden = true;
        input.closest('.field-shell')?.classList.remove('invalid');
        input.removeAttribute('aria-invalid');
    }

    function show_message(text, type) {
        message.textContent = text;
        message.dataset.type = type;
        message.hidden = false;
    }

    function hide_message() {
        message.textContent = '';
        message.hidden = true;
        message.removeAttribute('data-type');
    }

    function render_tags() {
        tag_list.replaceChildren();

        for (const tag of tags) {
            const item = document.createElement('li');
            item.className = 'tag-chip';

            const label = document.createElement('span');
            label.textContent = tag;

            const remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'tag-remove';
            remove.setAttribute('aria-label', `Remove ${tag}`);
            remove.textContent = '×';
            remove.addEventListener('click', () => {
                tags = tags.filter(existing => existing !== tag);
                render_tags();
                clear_field_error(tag_input, tags_error);
                tag_input.focus();
            });

            item.append(label, remove);
            tag_list.appendChild(item);
        }
    }

    function add_tag(raw) {
        const tag = raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, MAX_TAG_LENGTH);
        if (!tag) return true;

        clear_field_error(tag_input, tags_error);

        if (tags.some(existing => existing.toLowerCase() === tag.toLowerCase())) {
            return true;
        }

        if (tags.length >= MAX_TAGS) {
            show_field_error(tag_input, tags_error, `You can add up to ${MAX_TAGS} tags.`);
            return false;
        }

        tags.push(tag);
        render_tags();
        return true;
    }

    function commit_tag_input() {
        if (!tag_input.value.trim()) {
            tag_input.value = '';
            return true;
        }

        if (!add_tag(tag_input.value)) return false;
        tag_input.value = '';
        return true;
    }

    function set_password_visible(visible) {
        password_input.type = visible ? 'text' : 'password';
        password_toggle.textContent = visible ? 'Hide' : 'Show';
        password_toggle.setAttribute('aria-label', visible ? 'Hide password' : 'Show password');
        password_toggle.setAttribute('aria-pressed', String(visible));
    }

    function set_submitting(value) {
        submitting = value;
        submit_btn.disabled = value;
        submit_btn.textContent = value ? 'Creating...' : 'Create Campaign';
        back_btn.disabled = value;
    }

    function reset({ keep_message = false } = {}) {
        form.reset();
        tags = [];
        render_tags();
        clear_field_error(name_input, name_error);
        clear_field_error(tag_input, tags_error);
        set_password_visible(false);
        set_submitting(false);
        if (!keep_message) hide_message();
    }

    function focus() {
        name_input.focus();
    }

    name_input.addEventListener('input', () => {
        clear_field_error(name_input, name_error);
        hide_message();
    });

    tag_input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            commit_tag_input();
        } else if (e.key === 'Backspace' && tag_input.value === '' && tags.length > 0) {
            tags.pop();
            render_tags();
            clear_field_error(tag_input, tags_error);
        }
    });

    tag_input.addEventListener('input', () => {
        hide_message();

        if (!tag_input.value.includes(',')) {
            clear_field_error(tag_input, tags_error);
            return;
        }

        const parts = tag_input.value.split(',');
        const remainder = parts.pop();

        for (const part of parts) {
            if (!add_tag(part)) {
                tag_input.value = '';
                return;
            }
        }

        tag_input.value = remainder;
    });

    tag_input.addEventListener('blur', () => {
        commit_tag_input();
    });

    password_input.addEventListener('input', hide_message);

    password_toggle.addEventListener('click', () => {
        set_password_visible(password_input.type === 'password');
    });

    back_btn.addEventListener('click', () => {
        if (submitting) return;
        if (on_back) on_back();
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        if (submitting) return;

        if (!commit_tag_input()) {
            tag_input.focus();
            hide_message();
            return;
        }

        const name = name_input.value.trim().replace(/\s+/g, ' ');
        if (!name) {
            show_field_error(name_input, name_error, 'Please enter a campaign name.');
            hide_message();
            name_input.focus();
            return;
        }

        clear_field_error(name_input, name_error);

        const campaign = {
            name,
            tags: [...tags],
            password: password_input.value || null,
        };

        if (!on_submit) {
            reset({ keep_message: true });
            show_message(`Campaign "${name}" created!`, 'success');
            return;
        }

        set_submitting(true);
        hide_message();

        Promise.resolve()
            .then(() => on_submit(campaign))
            .then((response) => {
                set_submitting(false);

                if (!response || !response.ok) {
                    show_message(response?.error || 'Could not create campaign.', 'error');
                    return;
                }

                reset();
                if (on_created) on_created(response.campaign);
            })
            .catch(() => {
                set_submitting(false);
                show_message('Could not create campaign. Please try again.', 'error');
            });
    });

    render_tags();

    return { focus, reset };
}
