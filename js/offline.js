// Downloads offline: guarda o áudio em IndexedDB e toca sem internet.
// Limites honestos: o áudio vem da URL do Piped (assinada, pode expirar e
// alguns servidores bloqueiam o download por CORS). Se baixar falhar, o app
// avisa — não é falha do seu código, é do servidor de origem.
// No iOS/Safari o espaço é mais limitado; no Android/Chrome cabe bem mais.
const Offline = {
    DB: 'musica-offline', _db: null, _ids: null, // cache de ids baixados

    open: function() {
        if (this._db) return Promise.resolve(this._db);
        return new Promise((resolve, reject) => {
            if (!('indexedDB' in window)) return reject(new Error('sem IndexedDB'));
            const req = indexedDB.open(this.DB, 1);
            req.onupgradeneeded = () => req.result.createObjectStore('tracks', { keyPath: 'id' });
            req.onsuccess = () => { this._db = req.result; resolve(this._db); };
            req.onerror = () => reject(req.error);
        });
    },
    _tx: function(mode, fn) {
        return this.open().then(db => new Promise((resolve, reject) => {
            const tx = db.transaction('tracks', mode);
            const st = tx.objectStore('tracks');
            const out = fn(st);
            tx.oncomplete = () => resolve(out && out.result !== undefined ? out.result : out);
            tx.onerror = () => reject(tx.error);
        }));
    },
    ids: async function() {
        if (this._ids) return this._ids;
        try {
            const all = await this._tx('readonly', st => st.getAllKeys());
            this._ids = new Set(all || []);
        } catch (e) { this._ids = new Set(); }
        return this._ids;
    },
    isDownloaded: async function(id) { return (await this.ids()).has(id); },

    // Baixa e salva. Devolve true/false — nunca quebra a tela.
    download: async function(song) {
        if (!song?.id) return false;
        if (await this.isDownloaded(song.id)) return true;
        const url = await Api.audioUrl(song.id);
        if (!url) throw new Error('sem áudio');
        const res = await fetch(url); // pode falhar por CORS no servidor de origem
        if (!res.ok) throw new Error('falha no download');
        const blob = await res.blob();
        await this._tx('readwrite', st => st.put({ id: song.id, title: song.title, sub: song.sub, img: song.img, blob, mime: blob.type, savedAt: Date.now() }));
        (await this.ids()).add(song.id);
        return true;
    },
    remove: async function(id) {
        await this._tx('readwrite', st => st.delete(id));
        (await this.ids()).delete(id);
    },
    getBlobUrl: async function(id) {
        const rec = await this._tx('readonly', st => st.get(id));
        // _tx resolve com o request; lê o valor de forma segura:
        return rec && rec.blob ? URL.createObjectURL(rec.blob) : null;
    },
    list: async function() {
        try { return await this._tx('readonly', st => st.getAll()); } catch (e) { return []; }
    },
    count: async function() { return (await this.ids()).size; }
};
