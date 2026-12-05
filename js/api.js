// Acesso à API Piped + fallback Invidious (testado 04-05/12/2026)
// Piped /streams/ falha em todas as instâncias (YouTube bot block:
// SignInConfirmNotBotException / LOGIN_REQUIRED). A busca ainda funciona.
// Invidious yt.chocolatemoo53.com devolve áudio de verdade (206, audio/mp4).
// No celular do usuário, o <audio> ainda deu erro ao carregar o googlevideo
// (erro de mídia no WebView do Spck) — por isso agora o player tenta, em
// ordem: Piped mp4, Invidious mp4, Invidious opus, e por último o player
// oficial do YouTube (embed). Cada tentativa é registrada em Api.lastSource.
const Api = {
    // Cola aqui a URL do seu servidor yt-dlp quando ele estiver no ar,
    // ex.: server: 'https://musica-servidor.onrender.com'
    // Vazio = usa Piped + Invidious como antes. Com servidor, ele vira a
    // 1ª tentativa (busca e áudio) e os outros viram reserva.
    server: 'https://musica-servidor.onrender.com',
    instances: [
        'https://api.piped.private.coffee',
        'https://pipedapi.reallyaweso.me',
        'https://pipedapi.kavin.rocks',
        'https://pipedapi.drgns.space'
    ],
    invidious: ['https://yt.chocolatemoo53.com'],
    _invBases: null,
    lastSource: '',
    featured: ['topnejo', 'resenha pagode', 'sertanejo universitário', 'funk'],
    newQuery: 'lançamentos 2026',
    idx: +localStorage.getItem('instance') || 0,
    _audioCache: new Map(),

    call: async function(path) {
        for (let n = 0; n < this.instances.length; n++) {
            const i = (this.idx + n) % this.instances.length;
            try {
                const r = await fetch(this.instances[i] + path, { signal: AbortSignal.timeout(6000) });
                if (!r.ok) continue;
                this.idx = i;
                localStorage.setItem('instance', i);
                return await r.json();
            } catch (e) {}
        }
        return null;
    },

    normalize: function(i, type) {
        const u = i.url || '';
        if (i.type === 'channel') return { type: 'artist', id: decodeURIComponent(u.split('/').filter(Boolean).pop() || ''), title: i.name, sub: 'Artista', img: i.thumbnail };
        if (i.type === 'playlist') return { type: type || 'playlist', id: (u.match(/list=([^&]+)/) || [])[1], title: i.name, sub: i.uploaderName || '', img: i.thumbnail };
        const id = (u.match(/[?&]v=([^&]+)/) || [])[1];
        return id ? { type: 'song', id, title: i.title, sub: (i.uploaderName || '').replace(/ - Topic$/, ''), img: i.thumbnail } : null;
    },

    search: async function(q, filter, type) {
        if (!q?.trim()) return [];
        if (this.server) {
            try {
                const r = await fetch(this.server + '/search?q=' + encodeURIComponent(q.trim()) + '&limit=20', { signal: AbortSignal.timeout(20000) });
                if (r.ok) {
                    const j = await r.json();
                    return (j.items || []).map(i => ({ type: 'song', id: i.id, title: i.title, sub: i.artist || '', img: i.img }));
                }
            } catch (e) {}
        }
        const r = await this.call(`/search?q=${encodeURIComponent(q.trim())}&filter=${filter}`);
        return (r?.items || []).map(i => this.normalize(i, type)).filter(x => x && x.id);
    },

    browse: async function(x) {
        const path = x.type === 'artist'
            ? '/channel/' + encodeURIComponent(x.id)
            : '/playlists/' + encodeURIComponent(x.id);
        const r = await this.call(path);
        if (!r) return null;
        const raw = r.relatedStreams || r.items || [];
        return {
            title: r.name || x.title,
            img: r.thumbnailUrl || r.avatarUrl || x.img,
            items: raw.map(i => this.normalize({ ...i, type: 'stream' })).filter(Boolean)
        };
    },

    getInvidiousBases: async function() {
        if (this._invBases) return this._invBases;
        try {
            const r = await fetch('https://api.invidious.io/instances.json', { signal: AbortSignal.timeout(6000) });
            const list = await r.json();
            const bases = list.filter(x => x[1]?.api && x[1]?.type === 'https').map(x => 'https://' + x[0]);
            this._invBases = [...new Set([...this.invidious, ...bases])];
        } catch (e) { this._invBases = this.invidious; }
        return this._invBases;
    },

    // Todas as URLs de áudio, em ordem de preferência, com a fonte de cada uma
    invidiousAudioUrls: async function(id) {
        const out = [];
        for (const base of await this.getInvidiousBases()) {
            try {
                const r = await fetch(base + '/api/v1/videos/' + id, { signal: AbortSignal.timeout(8000) });
                if (!r.ok) continue;
                const j = await r.json();
                const aud = (j.adaptiveFormats || []).filter(f => /audio\//.test(f.type || ''));
                const mp4 = aud.filter(f => /audio\/mp4/.test(f.type)).sort((a, b) => (+b.bitrate || 0) - (+a.bitrate || 0));
                const opus = aud.filter(f => /opus/.test(f.type)).sort((a, b) => (+b.bitrate || 0) - (+a.bitrate || 0));
                [...mp4, ...opus].forEach(f => { if (f.url) out.push({ url: f.url, source: 'Invidious ' + f.type }); });
                if (out.length) return out;
            } catch (e) {}
        }
        return out;
    },

    audioUrls: async function(id) {
        if (this._audioCache.has(id)) return this._audioCache.get(id);
        const out = [];
        if (this.server) out.push({ url: this.server + '/stream?id=' + encodeURIComponent(id), source: 'Servidor yt-dlp' });
        const d = await this.call('/streams/' + id);
        const list = d?.audioStreams || [];
        const a = list.filter(x => /mp4|m4a/.test(x.mimeType || '')).sort((x, y) => y.bitrate - x.bitrate)[0] || list[0];
        if (a?.url) out.push({ url: a.url, source: 'Piped ' + (a.mimeType || '') });
        out.push(...await this.invidiousAudioUrls(id));
        if (out.length) this._audioCache.set(id, out);
        return out;
    },

    audioUrl: async function(id) {
        const urls = await this.audioUrls(id);
        return urls[0]?.url || null;
    }
};
