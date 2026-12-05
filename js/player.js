// Player + mini player + player em tela cheia
// Tentativas de áudio, em ordem: offline > Piped > Invidious mp4 > Invidious
// opus > player oficial do YouTube (embed). Se o <audio> falhar numa URL,
// tenta a próxima em vez de pular a música. O motivo da falha aparece em
// #fpdebug (código do erro + fonte) pra poder diagnosticar pelo print.
const Player = {
    A: null, Q: [], I: 0, unlocked: false, shuffle: false, repeat: 0,
    SILENT: 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=',
    _token: 0, _urls: [], _urlIdx: 0, _loadTimer: null, _ytMode: false, _ytPlaying: false, _yt: null, _ytReady: false, _ytTimer: null, _ytId: null,
    ICON_PLAY: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    ICON_PAUSE: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',

    fmt: t => { if (!isFinite(t) || t == null) return '0:00'; const m = Math.floor(t / 60), s = Math.floor(t % 60); return m + ':' + String(s).padStart(2, '0'); },
    debug: function(msg) { const el = $('#fpdebug'); if (el) el.textContent = msg; },
    setPlayIcon: function() {
        const paused = this._ytMode ? !this._ytPlaying : this.A.paused;
        const html = paused ? this.ICON_PLAY : this.ICON_PAUSE;
        const pp = $('#pp'); if (pp) pp.innerHTML = html;
        const fpp = $('#fpp'); if (fpp) fpp.innerHTML = html;
    },

    init: function() {
        const A = this.A = $('#a');
        A.volume = 1;
        A.onended = () => { if (A.src === this.SILENT) return; if (A.currentTime > 1 && A.duration && A.currentTime >= A.duration - 1) this.step(1, true); else this.tryNextUrl(); }; // 'ended' com 0s tocados = fonte vazia, tenta outra fonte em vez de pular a música
        A.onplay = A.onpause = () => this.setPlayIcon();
        A.ontimeupdate = () => {
            if (A.currentTime > 0) clearTimeout(this._loadTimer);
            if (this._ytMode) return;
            const v = A.duration ? A.currentTime / A.duration * 1000 : 0;
            const fsk = $('#fsk'); if (fsk) fsk.value = v;
            const bar = $('#mpbar'); if (bar) bar.style.width = (A.duration ? A.currentTime / A.duration * 100 : 0) + '%';
            const fct = $('#fct'); if (fct) fct.textContent = this.fmt(A.currentTime);
            const ftt = $('#ftt'); if (ftt) ftt.textContent = this.fmt(A.duration);
        };
        A.onloadedmetadata = () => { clearTimeout(this._loadTimer); const ftt = $('#ftt'); if (ftt) ftt.textContent = this.fmt(A.duration); };
        A.onerror = () => {
            if (!A.src || A.src === this.SILENT || A.src.startsWith('blob:')) return;
            const code = A.error ? A.error.code : '?';
            const src = this._urls[this._urlIdx]?.source || 'desconhecida';
            this.debug(`Erro ${code} na fonte ${src} — tentando outra…`);
            this.tryNextUrl();
        };
        const fsk = $('#fsk'); if (fsk) fsk.oninput = e => this.seek(e.target.value / 1000);
        const toggle = () => this.togglePlay();
        const pp = $('#pp'); if (pp) pp.onclick = toggle;
        const fpp = $('#fpp'); if (fpp) fpp.onclick = toggle;
        const pv = $('#fpv'); if (pv) pv.onclick = () => this.prev();
        const nx = $('#fnx'); if (nx) nx.onclick = () => this.step(1);
        const toggleHeart = () => { Store.toggleSaved(this.Q[this.I]); this.heart(); UI.toast(Store.isSaved(this.Q[this.I]) ? 'Adicionada às curtidas' : 'Removida das curtidas'); };
        const hr = $('#hr'); if (hr) hr.onclick = toggleHeart;
        const fhr = $('#fhr'); if (fhr) fhr.onclick = toggleHeart;
        const fsh = $('#fsh'); if (fsh) fsh.onclick = () => {
            this.shuffle = !this.shuffle; fsh.classList.toggle('on', this.shuffle);
            UI.toast(this.shuffle ? 'Aleatório ligado' : 'Aleatório desligado');
        };
        const frp = $('#frp'); if (frp) frp.onclick = () => {
            this.repeat = (this.repeat + 1) % 3; frp.classList.toggle('on', this.repeat > 0);
            frp.querySelector('small').textContent = this.repeat === 2 ? '1' : '';
            UI.toast(this.repeat === 0 ? 'Repetição desligada' : this.repeat === 1 ? 'Repetir tudo' : 'Repetir uma');
        };
        const mp = $('#mp'); if (mp) mp.onclick = e => { if (!e.target.closest('button')) this.openFull(); };
        const close = $('#fpclose'); if (close) close.onclick = () => this.closeFull();
        const fdl = $('#fdl'); if (fdl) fdl.onclick = () => { const s = this.Q[this.I]; if (s) UI.toggleDownload(s, fdl); };
        const fq = $('#fq'); if (fq) fq.onclick = () => UI.renderQueue();
        if (navigator.mediaSession) {
            const m = navigator.mediaSession;
            m.setActionHandler('play', () => this.togglePlay());
            m.setActionHandler('pause', () => this.togglePlay());
            m.setActionHandler('previoustrack', () => this.prev());
            m.setActionHandler('nexttrack', () => this.step(1));
            try { m.setActionHandler('seekto', d => { if (d.seekTime != null) this.seekToTime(d.seekTime); }); } catch (e) {}
        }
        this.setPlayIcon();
        this.restore();
    },

    togglePlay: function() {
        if (this._ytMode) { if (!this._yt) return; this._ytPlaying ? this._yt.pauseVideo() : this._yt.playVideo(); return; }
        this.A.paused ? this.A.play().catch(() => UI.toast('Toque em play de novo para liberar o áudio')) : this.A.pause();
    },
    seek: function(frac) {
        if (this._ytMode && this._yt) { const d = this._yt.getDuration(); if (d) this._yt.seekTo(frac * d, true); return; }
        if (this.A.duration) this.A.currentTime = frac * this.A.duration;
    },
    seekToTime: function(t) {
        if (this._ytMode && this._yt) this._yt.seekTo(t, true);
        else if (this.A.duration) this.A.currentTime = t;
    },

    heart: function() {
        const on = Store.isSaved(this.Q[this.I]);
        const hr = $('#hr'); if (hr) { hr.textContent = on ? '♥' : '♡'; hr.classList.toggle('on', on); }
        const fhr = $('#fhr'); if (fhr) { fhr.textContent = on ? '♥' : '♡'; fhr.classList.toggle('on', on); }
    },

    openFull: function() {
        if (!this.Q.length) return;
        const fp = $('#fp'); if (!fp) return;
        fp.hidden = false; this.syncFull(); UI.renderQueue();
    },
    closeFull: function() { const fp = $('#fp'); if (fp) fp.hidden = true; },
    syncFull: function() {
        const s = this.Q[this.I]; if (!s) return;
        const img = $('#fpi'); if (img) img.src = s.img || '';
        const t = $('#fpt'); if (t) t.textContent = s.title;
        const a = $('#fps'); if (a) a.textContent = s.sub;
        this.heart();
    },

    restore: function() {
        const saved = Store.getQueue();
        if (!saved?.q?.length) return;
        this.Q = saved.q; this.I = Math.min(saved.i || 0, this.Q.length - 1);
        const s = this.Q[this.I]; if (!s) return;
        $('#mp').hidden = false;
        $('#mt').textContent = s.title; $('#ms').textContent = s.sub; $('#mi').src = s.img || '';
        this.heart(); this.syncFull();
    },

    armLoadTimer: function() {
        clearTimeout(this._loadTimer);
        this._loadTimer = setTimeout(() => {
            if (this._ytMode) return;
            if (this.A.readyState < 1) {
                this.debug('Fonte demorou demais — tentando outra…');
                this.tryNextUrl();
            }
        }, 6000);
    },

    stopYT: function() {
        clearTimeout(this._loadTimer);
        clearInterval(this._ytTimer); this._ytTimer = null;
        this._ytMode = false; this._ytPlaying = false;
        try { if (this._yt) this._yt.stopVideo(); } catch (e) {}
    },

    // ---- Fallback YouTube oficial (embed) ----
    playViaYouTube: function(id) {
        this.stopYT();
        this._ytMode = true; this._ytId = id;
        this.debug('Tocando pelo player do YouTube…');
        const start = () => {
            if (!window.YT || !window.YT.Player) return;
            try {
                if (!this._yt) {
                    this._yt = new YT.Player('ytplayer', {
                        width: '1', height: '1',
                        playerVars: { autoplay: 1, controls: 0, playsinline: 1, rel: 0 },
                        events: {
                            onReady: e => { this._ytReady = true; e.target.playVideo(); },
                            onStateChange: e => {
                                const YTState = window.YT.PlayerState;
                                if (e.data === YTState.PLAYING) {
                                    this._ytPlaying = true; this.setPlayIcon(); this.debug('Tocando pelo YouTube');
                                    clearInterval(this._ytTimer);
                                    this._ytTimer = setInterval(() => {
                                        if (!this._yt) return;
                                        const cur = this._yt.getCurrentTime(), dur = this._yt.getDuration();
                                        const fsk = $('#fsk'); if (fsk && dur) fsk.value = cur / dur * 1000;
                                        const bar = $('#mpbar'); if (bar && dur) bar.style.width = cur / dur * 100 + '%';
                                        const fct = $('#fct'); if (fct) fct.textContent = this.fmt(cur);
                                        const ftt = $('#ftt'); if (ftt) ftt.textContent = this.fmt(dur);
                                    }, 500);
                                } else if (e.data === YTState.PAUSED) { this._ytPlaying = false; this.setPlayIcon(); }
                                else if (e.data === YTState.ENDED) this.step(1, true);
                            },
                            onError: () => { this.debug('O YouTube não deixou tocar essa música aqui'); this.stopYT(); this.setPlayIcon(); UI.toast('O YouTube bloqueou essa música — tente a próxima'); }
                        }
                    });
                } else {
                    this._yt.loadVideoById(id);
                }
            } catch (e) { this.debug('YouTube indisponível'); this.stopYT(); this.setPlayIcon(); UI.toast('O YouTube não deixou tocar essa música'); }
        };
        if (window.YT && window.YT.Player) { start(); return; }
        if (!document.querySelector('script[src*="iframe_api"]')) {
            const tag = document.createElement('script');
            tag.src = 'https://www.youtube.com/iframe_api';
            document.head.appendChild(tag);
        }
        const prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => { if (prev) prev(); start(); };
        setTimeout(() => { if (!this._ytReady && this._ytMode) this.debug('YouTube demorando pra carregar…'); }, 5000);
    },

    tryNextUrl: function() {
        this._urlIdx++;
        if (this._urlIdx < this._urls.length) {
            const u = this._urls[this._urlIdx];
            Api.lastSource = u.source;
            this.debug('Tentando: ' + u.source);
            try { this.A.currentTime = 0; } catch (e) {}
            this.A.src = u.url;
            this.armLoadTimer();
            this.A.play().catch(() => {});
            return;
        }
        // Último recurso: player oficial do YouTube
        const s = this.Q[this.I];
        if (s?.id) { this.playViaYouTube(s.id); return; }
        UI.toast('Não deu pra tocar essa faixa');
        this.step(1);
    },

    play: async function(q, i) {
        const A = this.A;
        if (!q?.length || !q[i]) return;
        this.stopYT();
        if (!this.unlocked) { this.unlocked = true; A.src = this.SILENT; A.play().catch(() => {}); }
        const token = ++this._token;
        this.Q = q; this.I = i;
        const s = q[i];
        Store.addHistory(s);
        Store.saveQueue(q, i);
        $('#mp').hidden = false;
        $('#mt').textContent = s.title; $('#ms').textContent = s.sub; $('#mi').src = s.img || '';
        const pp = $('#pp'); if (pp) pp.innerHTML = '…';
        const fpp = $('#fpp'); if (fpp) fpp.innerHTML = '…';
        this.debug('');
        this.heart(); this.syncFull();
        const fp = $('#fp'); if (fp && !fp.hidden) UI.renderQueue();
        if (navigator.mediaSession)
            navigator.mediaSession.metadata = new MediaMetadata({ title: s.title, artist: s.sub, artwork: s.img ? [{ src: s.img }] : [] });
        const offline = await Offline.isDownloaded(s.id).catch(() => false);
        if (!navigator.onLine && !offline) { $('#ms').textContent = 'Sem internet — baixe a música pra ouvir offline'; this.setPlayIcon(); UI.toast('Você está offline e essa música não foi baixada'); return; }
        // Zera o cronômetro da faixa anterior (não pode herdar 0:41 da música de antes)
        try { A.pause(); } catch (e) {}
        A.removeAttribute('src'); A.load();
        const ct = $('#ct'), ftt = $('#ftt'); if (ct) ct.textContent = '0:00'; if (ftt) ftt.textContent = '0:00';
        // Lista de tentativas: offline primeiro, depois servidor — SEM esperar
        // Piped/Invidious (a lista deles leva até ~40s). Começa a tocar agora;
        // as outras fontes chegam em segundo plano e viram reserva.
        this._urls = [];
        try { const blob = await Offline.getBlobUrl(s.id); if (blob) this._urls.push({ url: blob, source: 'Offline' }); } catch (e) {}
        if (Api.server) this._urls.push({ url: Api.server + '/stream?id=' + encodeURIComponent(s.id), source: 'Servidor yt-dlp' });
        if (!this._urls.length) { $('#ms').textContent = 'Não deu pra tocar essa faixa'; this.setPlayIcon(); this.playViaYouTube(s.id); return; }
        this._urlIdx = 0;
        Api.lastSource = this._urls[0].source;
        this.debug('Tentando: ' + this._urls[0].source);
        A.src = this._urls[0].url;
        this.armLoadTimer();
        try { await A.play(); } catch (e) { /* onerror / tryNextUrl cuida */ }
        // Completa a lista de reservas em segundo plano, sem atrapalhar a tentativa atual
        Api.audioUrls(s.id).then(list => {
            if (token !== this._token || this.Q[this.I] !== s) return;
            const seen = new Set(this._urls.map(u => u.url));
            list.forEach(u => { if (!seen.has(u.url)) this._urls.push(u); });
        }).catch(() => {});
        const nxt = this.Q[this.I + 1] || (this.repeat === 1 ? this.Q[0] : null);
        if (nxt && navigator.onLine) Api.audioUrls(nxt.id);
    },

    prev: function() {
        if (this._ytMode) { this._yt.seekTo(0, true); return; }
        if (this.A.currentTime > 3) { this.A.currentTime = 0; return; }
        this.step(-1);
    },

    step: function(d, ended = false) {
        if (!this.Q.length) return;
        this.stopYT();
        if (ended && this.repeat === 2) { this.play(this.Q, this.I); return; }
        let n = this.I + d;
        if (this.shuffle && d > 0 && this.Q.length > 1) {
            do { n = Math.floor(Math.random() * this.Q.length); } while (n === this.I);
        } else if (n < 0) n = this.repeat === 1 ? this.Q.length - 1 : 0;
        else if (n >= this.Q.length) {
            if (this.repeat === 1) n = 0;
            else { this.A.pause(); return; }
        }
        this.play(this.Q, n);
    }
};
