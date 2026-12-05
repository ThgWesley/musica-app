// Telas: Início, Pesquisar, Biblioteca e detalhe — estilo Spotify
const UI = {
    L: [], sub: 'song', hs: 0, cur: null, items: [], pickerSong: null,
    _searchSeq: 0, _toastTimer: null,
    categories: [['Sertanejo', 'sertanejo universitário'], ['Funk', 'funk'], ['Pagode', 'pagode'], ['Pop', 'pop 2026'], ['Rock', 'rock nacional'], ['MPB', 'mpb'], ['Gospel', 'gospel'], ['Eletrônica', 'eletrônica'], ['Forró', 'forró'], ['Rap', 'rap nacional']],

    toast: function(msg) {
        const t = $('#toast'); if (!t) return;
        t.textContent = msg; t.hidden = false;
        clearTimeout(this._toastTimer);
        this._toastTimer = setTimeout(() => t.hidden = true, 2800);
    },
    resetLists: function() { this.L = []; },
    greeting: function() {
        const h = new Date().getHours();
        return h < 6 ? 'Boa madrugada' : h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
    },

    row: function(x, l, i) {
        const acts = x.type === 'song'
            ? `<button class="act" data-act="dl" data-l="${l}" data-i="${i}" aria-label="Baixar">⬇</button><button class="act" data-act="add" data-l="${l}" data-i="${i}" aria-label="Adicionar à playlist">＋</button>`
            : '';
        const cls = x.type === 'artist' ? 'artist' : '';
        return `<div class="row ${cls}" data-l="${l}" data-i="${i}" role="button" tabindex="0"><img src="${esc(x.img)}" loading="lazy" alt=""><div><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></div>${acts}</div>`;
    },
    rows: function(items) {
        items = items || [];
        this.L.push(items);
        const l = this.L.length - 1;
        return items.map((x, i) => this.row(x, l, i)).join('') || '<small>Nada por aqui ainda.</small>';
    },
    shelf: function(title, items) {
        if (!items?.length) return '';
        this.L.push(items);
        const l = this.L.length - 1;
        return `<h2>${esc(title)}</h2><div class="sh">${items.map((x, i) => `<div class="tile" data-l="${l}" data-i="${i}" role="button" tabindex="0"><img src="${esc(x.img)}" loading="lazy" alt=""><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></div>`).join('')}</div>`;
    },
    // Atalhos estilo Spotify: cartões grandes com as 6 últimas / curtidas / downloads
    shortcuts: function() {
        const liked = Store.likedSongs().slice(0, 1);
        const hist = Store.get('history').slice(0, 5);
        const items = [...liked.map(s => ({ ...s, _label: 'Músicas curtidas' })), ...hist];
        if (!items.length) return '';
        return `<h2>${esc(this.greeting())}</h2><div class="grid">${items.slice(0, 6).map(x => {
            this.L.push([x]); const l = this.L.length - 1;
            return `<div class="card" data-l="${l}" data-i="0"><img src="${esc(x.img)}" alt=""><b>${esc(x._label || x.title)}</b></div>`;
        }).join('')}</div>`;
    },

    tab: async function(n) {
        document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.t === n));
        const v = $('#v');
        if (n === 'home') {
            this.resetLists();
            v.innerHTML = this.shortcuts() + '<small>Carregando…</small>';
            const [nw, ...ft] = await Promise.all([
                Api.search(Api.newQuery, 'music_songs'),
                ...Api.featured.map(q => Api.search(q, 'music_playlists'))
            ]);
            this.resetLists();
            const recent = Store.get('history').slice(0, 10);
            v.innerHTML = this.shortcuts()
                + (recent.length ? this.shelf('Tocadas recentemente', recent) : '')
                + this.shelf('Novos lançamentos', nw)
                + ft.map((i, k) => this.shelf(Api.featured[k], i)).join('')
                || '<small>Não deu pra carregar. Confira a internet ou troque as instâncias em js/api.js.</small>';
        } else if (n === 'search') {
            this.resetLists();
            v.innerHTML = `<h2>Buscar</h2><input type="search" id="q" placeholder="O que você quer ouvir?" autocomplete="off">
                <h2>Navegar por categorias</h2><div class="cats">${this.categories.map(([n, q]) => `<button class="cat" data-cat="${esc(q)}">${esc(n)}</button>`).join('')}</div><div id="rs"></div>`;
            let timer = null;
            $('#q').addEventListener('input', e => {
                clearTimeout(timer);
                const q = e.target.value.trim();
                if (q.length < 2) { $('#rs').innerHTML = ''; return; }
                timer = setTimeout(() => this.doSearch(q), 400);
            });
            $('#q').focus();
        } else this.lib();
    },

    doSearch: async function(q) {
        const seq = ++this._searchSeq;
        const rs = $('#rs'); if (!rs) return;
        rs.innerHTML = '<small>Buscando…</small>';
        const [s, al, ar, pl] = await Promise.all([
            Api.search(q, 'music_songs'), Api.search(q, 'music_albums', 'album'),
            Api.search(q, 'music_artists'), Api.search(q, 'music_playlists')
        ]);
        if (seq !== this._searchSeq) return;
        this.resetLists();
        rs.innerHTML = [['Músicas', s], ['Álbuns', al], ['Artistas', ar], ['Playlists', pl]]
            .map(([t, i]) => i.length ? `<h2>${t}</h2>` + this.rows(i.slice(0, 8)) : '').join('') || '<small>Nada encontrado.</small>';
    },

    lib: async function() {
        this.resetLists();
        const pls = Store.getPlaylists();
        const liked = Store.likedSongs();
        const dlCount = await Offline.count().catch(() => 0);
        const tabs = [['song', 'Músicas'], ['album', 'Álbuns'], ['artist', 'Artistas'], ['playlist', 'Playlists']];
        const items = this.sub === 'song' && this.hs ? Store.get('history') : Store.get('saved').filter(x => x.type === this.sub);
        const pinned = [
            { type: 'liked', id: 'liked', title: 'Músicas curtidas', sub: `${liked.length} ${liked.length === 1 ? 'música' : 'músicas'}`, img: '' },
            { type: 'downloads', id: 'downloads', title: 'Downloads', sub: `${dlCount} offline`, img: '' }
        ];
        this.L.push(pinned); const pl = this.L.length - 1;
        this.L.push(pls); const pli = this.L.length - 1;
        $('#v').innerHTML = `<h2>Sua Biblioteca</h2>
            <div class="chips"><button id="np">＋ Criar playlist</button></div>
            ${pinned.map((x, i) => `<div class="row pin" data-l="${pl}" data-i="${i}"><span class="pinimg">${x.type === 'liked' ? '♥' : '⬇'}</span><div><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></div></div>`).join('')}
            ${pls.length ? '<h2>Suas playlists</h2>' + pls.map((x, i) => `<div class="row" data-l="${pli}" data-i="${i}"><img src="${esc(x.img)}" alt=""><div><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></div></div>`).join('') : ''}
            <div class="chips">${tabs.map(([k, n]) => `<button data-sub="${k}" class="${this.sub === k ? 'on' : ''}">${n}</button>`).join('')}</div>`
            + (this.sub === 'song' ? `<div class="chips"><button data-hs="0" class="${this.hs ? '' : 'on'}">Salvas</button><button data-hs="1" class="${this.hs ? 'on' : ''}">Histórico</button></div>` : '')
            + this.rows(items);
    },

    // ---- Detalhe: álbum / artista / playlist / curtidas / downloads / sua playlist ----
    open: async function(x) {
        const d = $('#dt');
        this.cur = x;
        d.hidden = false; d.scrollTop = 0;
        // Virtuais: não precisam de API
        if (x.type === 'myplaylist') {
            this.items = x.songs || [];
            this.resetLists();
            d.innerHTML = `<button id="bk" aria-label="Voltar">←</button><img class="cv" src="${esc(x.img)}" alt=""><h2>${esc(x.title)}</h2>
                <div class="chips"><button id="pa">▶ Tocar</button><button id="dlall">⬇ Baixar tudo</button><button id="delpl">Excluir</button></div>`
                + (this.items.length ? this.rows(this.items) : '<small>Playlist vazia. Adicione músicas com o botão ＋ nas faixas.</small>');
            return;
        }
        if (x.type === 'liked' || x.type === 'downloads') {
            const items = x.type === 'liked' ? Store.likedSongs() : (await Offline.list()).map(r => ({ type: 'song', id: r.id, title: r.title, sub: r.sub, img: r.img }));
            this.items = items;
            this.resetLists();
            d.innerHTML = `<button id="bk" aria-label="Voltar">←</button><h2>${esc(x.title)}</h2><small>${items.length} músicas • ${x.type === 'downloads' ? 'disponíveis offline' : 'suas curtidas'}</small>
                <div class="chips"><button id="pa">▶ Tocar</button></div>` + this.rows(items);
            return;
        }
        d.innerHTML = '<button id="bk" aria-label="Voltar">←</button><small>Carregando…</small>';
        const r = await Api.browse(x);
        if (!r) { d.innerHTML = '<button id="bk" aria-label="Voltar">←</button><small>Não deu pra carregar. Tente de novo.</small>'; return; }
        this.items = r.items;
        this.resetLists();
        const isArtist = x.type === 'artist';
        d.innerHTML = `<button id="bk" aria-label="Voltar">←</button><img class="cv ${isArtist ? 'round' : ''}" src="${esc(r.img)}" alt=""><h2>${esc(r.title)}</h2>
            <small style="text-align:center">${isArtist ? 'Artista' : esc(x.sub || '')}</small>
            <div class="chips"><button id="pa">▶ Tocar</button><button id="sa">${Store.isSaved(x) ? (isArtist ? 'Seguindo ✓' : 'Salvo ✓') : (isArtist ? 'Seguir' : 'Salvar')}</button><button id="dlall">⬇ Baixar tudo</button></div>`
            + (this.items.length ? this.rows(this.items) : '<small>Essa lista está vazia ou não liberou as faixas.</small>');
    },

    // Fila dentro do player em tela cheia (não abre outra tela por cima)
    renderQueue: function() {
        const q = $('#fqueue'); if (!q) return;
        if (!Player.Q.length) { q.innerHTML = ''; return; }
        this.items = Player.Q;
        // Não zera L aqui: a fila usa sua própria lista, registrada no fim
        this.L.push(Player.Q);
        const l = this.L.length - 1;
        q.innerHTML = `<h3>A seguir</h3>` + Player.Q.map((s, i) =>
            `<div class="row ${i === Player.I ? 'now' : ''}" data-l="${l}" data-i="${i}"><img src="${esc(s.img)}" loading="lazy" alt=""><div><b>${esc(s.title)}</b><small>${esc(s.sub)}</small></div></div>`
        ).join('');
    },
    openQueue: function() { Player.openFull(); },

    // ---- Adicionar à playlist (seletor) ----
    openPicker: function(song) {
        this.pickerSong = song;
        const pk = $('#pk');
        const pls = Store.getPlaylists();
        pk.innerHTML = `<div class="pkbox"><h2>Adicionar à playlist</h2>
            ${pls.map(p => `<button class="pkrow" data-pl="${p.id}">${esc(p.title)} <small>• ${p.songs.length} músicas</small></button>`).join('') || '<small>Você ainda não tem playlists.</small>'}
            <button class="pkrow" data-pl="__new__">＋ Nova playlist</button>
            <button class="pkrow" id="pkclose">Cancelar</button></div>`;
        pk.hidden = false;
    },
    closePicker: function() { const pk = $('#pk'); if (pk) pk.hidden = true; },

    toggleDownload: async function(song, btn) {
        if (!song?.id) return;
        if (btn) btn.textContent = '…';
        try {
            if (await Offline.isDownloaded(song.id)) { await Offline.remove(song.id); this.toast('Download removido'); if (btn) btn.textContent = '⬇'; }
            else { this.toast('Baixando…'); await Offline.download(song); this.toast('Baixada — disponível offline'); if (btn) btn.textContent = '✓'; }
        } catch (e) { this.toast('Não deu pra baixar essa música (o servidor bloqueou o download)'); if (btn) btn.textContent = '⬇'; }
    },

    init: function() {
        document.addEventListener('click', async e => {
            const t = e.target, id = t.id;
            const act = t.closest('[data-act]');
            if (act) {
                e.stopPropagation();
                const items = this.L[act.dataset.l], x = items?.[act.dataset.i];
                if (!x) return;
                if (act.dataset.act === 'dl') this.toggleDownload(x, act);
                else this.openPicker(x);
                return;
            }
            const pkrow = t.closest('[data-pl]');
            if (pkrow && !t.closest('#pkclose')) {
                if (pkrow.dataset.pl === '__new__') {
                    const name = prompt('Nome da playlist:');
                    if (name) { const p = Store.createPlaylist(name); Store.addToPlaylist(p.id, this.pickerSong); this.toast(`Criada e adicionada a “${p.title}”`); }
                } else if (Store.addToPlaylist(pkrow.dataset.pl, this.pickerSong)) this.toast('Adicionada à playlist');
                else this.toast('Já está nessa playlist');
                this.closePicker(); return;
            }
            if (id === 'pkclose') { this.closePicker(); return; }
            if (id === 'np') {
                const name = prompt('Nome da playlist:');
                if (name) { Store.createPlaylist(name); this.lib(); }
                return;
            }
            if (id === 'delpl') {
                if (confirm(`Excluir a playlist “${this.cur.title}”?`)) { Store.deletePlaylist(this.cur.id); $('#dt').hidden = true; this.lib(); }
                return;
            }
            if (id === 'dlall') {
                const songs = (this.items || []).filter(s => s.type === 'song');
                if (!songs.length) return;
                this.toast(`Baixando ${songs.length} músicas… (pode demorar)`);
                let ok = 0;
                for (const s of songs) { try { if (await Offline.download(s)) ok++; } catch (e) {} }
                this.toast(ok ? `${ok} de ${songs.length} baixadas` : 'Nenhuma pôde ser baixada — o servidor bloqueou');
                return;
            }
            const cat = t.closest('[data-cat]');
            if (cat) { const q = $('#q'); if (q) q.value = cat.dataset.cat; this.doSearch(cat.dataset.cat); return; }
            const r = t.closest('[data-l]');
            if (r) {
                const items = this.L[r.dataset.l], x = items?.[r.dataset.i];
                if (!x) return;
                if (x.type === 'song') { const q = items.filter(s => s.type === 'song'); Player.play(q, q.indexOf(x)); }
                else if (x.type === 'queue') Player.play(Player.Q, x._q ?? 0);
                else this.open(x);
            } else if (t.closest('[data-t]')) this.tab(t.closest('[data-t]').dataset.t);
            else if (t.dataset.sub) { this.sub = t.dataset.sub; this.lib(); }
            else if (t.dataset.hs) { this.hs = +t.dataset.hs; this.lib(); }
            else if (id === 'bk') $('#dt').hidden = true;
            else if (id === 'pa') { const q = this.items.filter(s => s.type === 'song'); if (q.length) Player.play(q, 0); else this.toast('Nada pra tocar aqui'); }
            else if (id === 'sa') { Store.toggleSaved(this.cur); t.textContent = Store.isSaved(this.cur) ? 'Salvo ✓' : 'Salvar'; }
        });
        document.addEventListener('keydown', e => {
            if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-l]')) { e.preventDefault(); e.target.closest('[data-l]').click(); }
        });
        // Fecha o seletor tocando fora dele
        const pk = $('#pk'); if (pk) pk.addEventListener('click', e => { if (e.target === pk) this.closePicker(); });
        this.tab('home');
    }
};
