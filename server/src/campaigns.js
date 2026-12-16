import { randomUUID, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const MAX_NAME_LENGTH = 60;
const MAX_TAG_LENGTH = 20;
const MAX_TAGS = 8;
const MAX_RULES_LENGTH = 200;
const MAX_PASSWORD_LENGTH = 64;
const MAX_MAPS = 50;

const campaigns = new Map();

function normalize_name(value) {
    return String(value ?? '').trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH);
}

function normalize_tags(value) {
    if (!Array.isArray(value)) return [];

    const seen = new Set();
    const tags = [];

    for (const raw of value) {
        if (tags.length >= MAX_TAGS) break;

        const tag = String(raw ?? '').trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, MAX_TAG_LENGTH);
        if (!tag) continue;

        const key = tag.toLowerCase();
        if (seen.has(key)) continue;

        seen.add(key);
        tags.push(tag);
    }

    return tags;
}

function normalize_rules(value) {
    return typeof value === 'string' ? value.trim().slice(0, MAX_RULES_LENGTH) : '';
}

function hash_password(password) {
    const salt = randomBytes(16).toString('hex');
    const hash = scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${hash}`;
}

function verify_password(password, stored) {
    const [salt, hash] = String(stored).split(':');
    if (!salt || !hash) return false;

    const candidate = scryptSync(String(password ?? ''), salt, 64);
    const expected = Buffer.from(hash, 'hex');

    return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

function public_campaign(campaign) {
    return {
        id: campaign.id,
        name: campaign.name,
        tags: [...campaign.tags],
        rules: campaign.rules,
        is_open: campaign.is_open,
        has_password: Boolean(campaign.password_hash),
        maps: campaign.maps.map(map => ({ ...map })),
        created_at: campaign.created_at,
    };
}

function public_campaign_summary(campaign) {
    return {
        id: campaign.id,
        name: campaign.name,
        tags: [...campaign.tags],
        rules: campaign.rules,
        has_password: Boolean(campaign.password_hash),
        created_at: campaign.created_at,
    };
}

function reply(ack, payload) {
    if (typeof ack === 'function') ack(payload);
}

function notify_campaign_list(io) {
    if (io) io.emit('campaigns-changed');
}

function get_owned_campaign(socket, campaign_id) {
    if (typeof campaign_id !== 'string') return null;

    const campaign = campaigns.get(campaign_id);
    if (!campaign) return null;
    if (campaign.owner_id !== socket.id) return null;
    if (socket.data.campaign_id !== campaign.id) return null;

    return campaign;
}

function remove_campaign(io, campaign) {
    campaigns.delete(campaign.id);

    for (const player_socket of campaign.players.values()) {
        if (player_socket.data.joined_campaign_id === campaign.id) {
            player_socket.data.joined_campaign_id = null;
        }
        player_socket.emit('campaign-removed');
    }
    campaign.players.clear();

    notify_campaign_list(io);
}

export function register_campaign_handlers(io, socket) {
    socket.on('list-campaigns', (payload, ack) => {
        if (typeof payload === 'function') {
            ack = payload;
            payload = {};
        }

        const list = [...campaigns.values()]
            .filter(campaign => campaign.is_open)
            .sort((a, b) => b.created_at - a.created_at)
            .map(public_campaign_summary);

        reply(ack, { ok: true, campaigns: list });
    });

    socket.on('create-campaign', (payload, ack) => {
        if (socket.data.campaign_id) {
            reply(ack, { ok: false, error: 'You already have an active campaign.' });
            return;
        }

        if (!payload || typeof payload !== 'object') {
            reply(ack, { ok: false, error: 'Invalid campaign details.' });
            return;
        }

        const name = normalize_name(payload.name);
        if (!name) {
            reply(ack, { ok: false, error: 'Please enter a campaign name.' });
            return;
        }

        const password = payload.password == null
            ? ''
            : String(payload.password).slice(0, MAX_PASSWORD_LENGTH);

        const campaign = {
            id: randomUUID(),
            owner_id: socket.id,
            name,
            tags: normalize_tags(payload.tags),
            rules: normalize_rules(payload.rules),
            password_hash: password ? hash_password(password) : null,
            is_open: false,
            maps: [],
            players: new Map(),
            created_at: Date.now(),
        };

        campaigns.set(campaign.id, campaign);
        socket.data.campaign_id = campaign.id;

        console.log(`Campaign "${campaign.name}" (${campaign.id}) created by ${socket.id}`);
        reply(ack, { ok: true, campaign: public_campaign(campaign) });
    });

    socket.on('join-campaign', (payload, ack) => {
        if (!payload || typeof payload !== 'object') {
            reply(ack, { ok: false, error: 'Invalid campaign details.' });
            return;
        }

        const campaign = campaigns.get(payload.campaign_id);
        if (!campaign) {
            reply(ack, { ok: false, error: 'Campaign not found.' });
            return;
        }

        if (!campaign.is_open) {
            reply(ack, { ok: false, error: 'This campaign is closed to players.' });
            return;
        }

        if (campaign.owner_id === socket.id) {
            reply(ack, { ok: false, error: 'You already manage this campaign.' });
            return;
        }

        if (campaign.password_hash && !verify_password(payload.password, campaign.password_hash)) {
            reply(ack, { ok: false, error: 'Incorrect password.' });
            return;
        }

        if (socket.data.joined_campaign_id && socket.data.joined_campaign_id !== campaign.id) {
            reply(ack, { ok: false, error: 'You are already in another campaign.' });
            return;
        }

        if (!campaign.players.has(socket.id)) {
            campaign.players.set(socket.id, socket);
            socket.data.joined_campaign_id = campaign.id;
            notify_campaign_list(io);
        }

        reply(ack, { ok: true, campaign: public_campaign(campaign), role: 'player' });
    });

    socket.on('leave-campaign', (payload, ack) => {
        const campaign_id = payload?.campaign_id;
        if (typeof campaign_id !== 'string') {
            reply(ack, { ok: false, error: 'Invalid campaign.' });
            return;
        }

        const campaign = campaigns.get(campaign_id);
        if (campaign) {
            campaign.players.delete(socket.id);
            notify_campaign_list(io);
        }

        if (socket.data.joined_campaign_id === campaign_id) {
            socket.data.joined_campaign_id = null;
        }

        reply(ack, { ok: true });
    });

    socket.on('create-map', (payload, ack) => {
        const campaign = get_owned_campaign(socket, payload?.campaign_id);
        if (!campaign) {
            reply(ack, { ok: false, error: 'Campaign not found or access denied.' });
            return;
        }

        if (campaign.maps.length >= MAX_MAPS) {
            reply(ack, { ok: false, error: 'This campaign has reached the map limit.' });
            return;
        }

        const map = {
            id: randomUUID(),
            name: `Map ${campaign.maps.length + 1}`,
            created_at: Date.now(),
        };

        campaign.maps.push(map);
        reply(ack, { ok: true, campaign: public_campaign(campaign), map: { ...map } });
    });

    socket.on('set-campaign-open', (payload, ack) => {
        const campaign = get_owned_campaign(socket, payload?.campaign_id);
        if (!campaign) {
            reply(ack, { ok: false, error: 'Campaign not found or access denied.' });
            return;
        }

        if (typeof payload.open !== 'boolean') {
            reply(ack, { ok: false, error: 'Invalid campaign visibility.' });
            return;
        }

        campaign.is_open = payload.open;
        notify_campaign_list(io);
        reply(ack, { ok: true, campaign: public_campaign(campaign) });
    });

    socket.on('update-campaign-rules', (payload, ack) => {
        const campaign = get_owned_campaign(socket, payload?.campaign_id);
        if (!campaign) {
            reply(ack, { ok: false, error: 'Campaign not found or access denied.' });
            return;
        }

        if (typeof payload.rules !== 'string') {
            reply(ack, { ok: false, error: 'Invalid campaign rules.' });
            return;
        }

        campaign.rules = normalize_rules(payload.rules);
        if (campaign.is_open) notify_campaign_list(io);
        reply(ack, { ok: true, campaign: public_campaign(campaign) });
    });

    socket.on('delete-campaign', (payload, ack) => {
        const campaign = get_owned_campaign(socket, payload?.campaign_id);
        if (!campaign) {
            reply(ack, { ok: false, error: 'Campaign not found or access denied.' });
            return;
        }

        socket.data.campaign_id = null;
        remove_campaign(io, campaign);

        console.log(`Campaign "${campaign.name}" (${campaign.id}) deleted by ${socket.id}`);
        reply(ack, { ok: true });
    });

    socket.on('disconnect', () => {
        const joined_campaign_id = socket.data.joined_campaign_id;
        if (joined_campaign_id) {
            const joined_campaign = campaigns.get(joined_campaign_id);
            if (joined_campaign?.players.delete(socket.id)) {
                notify_campaign_list(io);
            }
        }

        const campaign_id = socket.data.campaign_id;
        if (!campaign_id) return;

        const campaign = campaigns.get(campaign_id);
        if (campaign?.owner_id === socket.id) {
            remove_campaign(io, campaign);
        }
    });
}
