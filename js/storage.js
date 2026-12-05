// Utilitários e armazenamento local
const $ = s => document.querySelector(s);
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const Store = {
    get: function(key, fallback = []) {
        try {
            const v = JSON.parse(localStorage.getItem(key));
            return v ?? fallback;
        } catch { return fallback; }
    },
    set: function(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* quota cheia: ignora sem quebrar o app */ }
    },
    init: function() {
        if (!localStorage.getItem('history')) this.set('history', []);
        if (!localStorage.getItem('saved')) this.set('saved', []);
        if (!localStorage.getItem('playlists')) this.set('playlists', []);
    },
    isSaved: function(x) {
        return !!x && this.get('saved').some(y => y.id === x.id && y.type === x.type);
    },
    toggleSaved: function(x) {
        if (!x) return;
        const s = this.get('saved');
        this.set('saved', this.isSaved(x) ? s.filter(y => !(y.id === x.id && y.type === x.type)) : [x, ...s]);
    },
    addHistory: function(x) {
        if (!x?.id) return;
        this.set('history', [x, ...this.get('history').filter(y => y.id !== x.id)].slice(0, 300));
    },
    saveQueue: function(q, i) { this.set('queue', { q: (q || []).slice(0, 100), i: i || 0 }); },
    getQueue: function() { return this.get('queue', null); },

    // ---- Playlists criadas pelo usuário (estilo Spotify) ----
    getPlaylists: function() { return this.get('playlists'); },
    createPlaylist: function(name) {
        name = (name || '').trim() || 'Minha playlist';
        const p = { type: 'myplaylist', id: 'pl_' + Date.now().toString(36), title: name, sub: 'Playlist • você', img: '', songs: [], createdAt: Date.now() };
        this.set('playlists', [p, ...this.getPlaylists()]);
        return p;
    },
    getPlaylist: function(id) { return this.getPlaylists().find(p => p.id === id); },
    updatePlaylist: function(p) {
        this.set('playlists', this.getPlaylists().map(x => x.id === p.id ? p : x));
    },
    deletePlaylist: function(id) {
        this.set('playlists', this.getPlaylists().filter(p => p.id !== id));
    },
    addToPlaylist: function(id, song) {
        const p = this.getPlaylist(id); if (!p || !song?.id) return false;
        if (p.songs.some(s => s.id === song.id)) return false;
        p.songs.push(song);
        if (!p.img && song.img) p.img = song.img;
        p.sub = `Playlist • ${p.songs.length} ${p.songs.length === 1 ? 'música' : 'músicas'}`;
        this.updatePlaylist(p); return true;
    },
    removeFromPlaylist: function(id, songId) {
        const p = this.getPlaylist(id); if (!p) return;
        p.songs = p.songs.filter(s => s.id !== songId);
        p.sub = `Playlist • ${p.songs.length} ${p.songs.length === 1 ? 'música' : 'músicas'}`;
        this.updatePlaylist(p);
    },
    likedSongs: function() { return this.get('saved').filter(x => x.type === 'song'); }
};

Store.init();
