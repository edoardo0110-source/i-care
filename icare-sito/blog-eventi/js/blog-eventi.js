/* blog-eventi.js — blog ed eventi senza PHP e senza database.
   Legge data/articoli.json e data/eventi.json e costruisce le pagine nel browser.
   Funziona su qualsiasi hosting statico (Vercel, Netlify, GitHub Pages…). */
(function () {
  'use strict';

  var MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
  var PER_PAGINA = 8;
  var DEFAULT_ASIDE_ART = 'Scrivi a [info@associazioneicare.com](mailto:info@associazioneicare.com) o visita [Eventi](eventi.html) per le prossime iniziative.';
  var DEFAULT_ASIDE_EV = '**Hai bisogno di aiuto?**\n\nContattaci per sapere quale serata è più comoda per te, oppure visita la pagina [Eventi](eventi.html) per altre iniziative solidali.';

  /* ---------- utilità ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function oggi() { return new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' }); }   // AAAA-MM-GG
  function dataIt(ymd, zero) {
    var p = String(ymd || '').split('-').map(Number);
    if (p.length !== 3 || !p[0]) return '';
    return (zero ? String(p[2]).padStart(2, '0') : String(p[2])) + ' ' + MESI[p[1] - 1] + ' ' + p[0];
  }
  function imgUrl(p) {
    p = String(p || '').trim();
    if (!p) return '';
    return /^https?:\/\//i.test(p) ? p : '../' + p.replace(/^\/+/, '');
  }
  function param(nome) { return new URLSearchParams(window.location.search).get(nome) || ''; }

  function carica(nome) {
    return fetch('data/' + nome + '.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('Impossibile leggere ' + nome + '.json (' + r.status + ')');
      return r.json();
    });
  }

  /* ---------- testo → HTML (formato semplice e sicuro) ----------
     riga vuota = nuovo paragrafo · "## Titolo" = sottotitolo · **grassetto** · [testo](indirizzo) */
  function inline(t) {
    var h = esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    return h.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, testo, url) {
      url = url.replace(/&amp;/g, '&');
      var ok = /^(https?|mailto):/i.test(url) || !/^[a-z][a-z0-9+.-]*:/i.test(url);
      if (!ok) return testo;
      var ext = /^https?:\/\//i.test(url) ? ' target="_blank" rel="noopener"' : '';
      return '<a href="' + esc(url) + '"' + ext + ' style="color:var(--blu);">' + testo + '</a>';
    });
  }
  function corpo(t) {
    t = String(t || '').replace(/\r/g, '').trim();
    if (!t) return '';
    return t.split(/\n{2,}/).map(function (b) {
      b = b.trim();
      if (!b) return '';
      if (b.indexOf('## ') === 0) return '<h2>' + esc(b.slice(3)) + '</h2>\n';
      return '<p>' + inline(b).replace(/\n/g, '<br>') + '</p>\n';
    }).join('');
  }

  /* ---------- componenti ---------- */
  function card(c) {
    var src = imgUrl(c.img);
    return '<a href="' + esc(c.href) + '" class="blog-article-card"' + (c.first ? ' style="margin-top:1.25rem;"' : '') + '>' +
      '<div class="blog-card-img">' + (src ? '<img src="' + esc(src) + '" alt="' + esc(c.alt) + '" loading="lazy">' : '') + '</div>' +
      '<div class="blog-card-body"><div>' +
        '<div class="blog-card-meta"><span class="blog-cat-tag">' + esc(c.cat) + '</span><span class="blog-date-s">' + esc(c.data) + '</span></div>' +
        '<h2>' + esc(c.titolo) + '</h2><p>' + esc(c.testo) + '</p></div>' +
        '<div class="blog-read-more">' + esc(c.cta) + '<svg viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"/></svg></div>' +
      '</div></a>\n';
  }
  function galleria(paths, alt) {
    paths = (paths || []).filter(Boolean);
    if (!paths.length) return '';
    return '<div class="article-gallery fade-up visible" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:12px;margin:2rem 0;">' +
      paths.map(function (p, i) {
        var u = esc(imgUrl(p));
        return '<a href="' + u + '" target="_blank" rel="noopener" style="display:block;overflow:hidden;border-radius:8px;">' +
          '<img src="' + u + '" alt="' + esc(alt + ' — foto ' + (i + 1)) + '" loading="lazy" style="width:100%;aspect-ratio:4/3;object-fit:cover;display:block;"></a>';
      }).join('') + '</div>\n';
  }
  function copertina(src, alt) {
    return src ? '<img class="article-cover fade-up visible" src="' + esc(imgUrl(src)) + '" alt="' + esc(alt) +
      '" style="width:100%;max-height:420px;object-fit:cover;border-radius:10px;margin:0 0 2rem;">\n' : '';
  }

  /* ---------- logica dati ---------- */
  function articoliPubblici(lista) {
    var o = oggi();
    return lista.filter(function (a) { return a.pubblicato && (a.data || '9999') <= o; })
      .sort(function (a, b) { return String(b.data).localeCompare(String(a.data)); });
  }
  function dateEvento(ev) { return (ev.date || []).slice().sort(function (a, b) { return String(a.data).localeCompare(String(b.data)); }); }
  function prossima(ev) { var o = oggi(); var d = dateEvento(ev).filter(function (x) { return x.data >= o; })[0]; return d ? d.data : null; }
  function eventiPubblici(lista) {
    var pro = [], pas = [];
    lista.filter(function (e) { return e.pubblicato; }).forEach(function (e) { (prossima(e) ? pro : pas).push(e); });
    pro.sort(function (a, b) { return prossima(a).localeCompare(prossima(b)); });
    var ultima = function (e) { var d = dateEvento(e); return d.length ? d[d.length - 1].data : ''; };
    pas.sort(function (a, b) { return ultima(b).localeCompare(ultima(a)); });
    return { prossimi: pro, passati: pas };
  }
  function dateTesto(ev, decrescente) {
    var d = dateEvento(ev).map(function (x) { return dataIt(x.data); });
    return (decrescente ? d.reverse() : d).join(' / ');
  }
  function trova(lista, slug) { return lista.filter(function (x) { return x.slug === slug; })[0] || null; }

  /* ---------- pagina ---------- */
  var main = document.getElementById('main-content');
  function set(id, testo) { var e = document.getElementById(id); if (e) e.textContent = testo; }
  function titolo(t, suffisso) {
    document.title = t + (suffisso === undefined ? ' — Associazione I CARE' : suffisso);
  }
  function descrizione(t) { var m = document.querySelector('meta[name="description"]'); if (m && t) m.setAttribute('content', t); }
  function intestazione(o) {
    set('h-tag', o.tag); set('h-h1', o.h1); set('h-lead', o.lead);
    var back = document.getElementById('h-back');
    if (back) { back.setAttribute('href', o.backUrl); back.lastChild.textContent = ' ' + o.backLabel; }
  }
  function nonTrovato(back) {
    document.title = 'Pagina non trovata — Associazione I CARE';
    intestazione({ tag: 'Errore 404', h1: 'Contenuto non trovato', lead: 'La pagina che cerchi non esiste o non è più disponibile.', backUrl: back, backLabel: 'Blog & Eventi' });
    main.innerHTML = '<div class="page-section"><a href="blog.html" class="btn-nl">Torna al blog</a></div>';
  }

  function paginaBlog(art, evs) {
    var tutti = articoliPubblici(art);
    var pagine = Math.max(1, Math.ceil(tutti.length / PER_PAGINA));
    var p = Math.min(pagine, Math.max(1, parseInt(param('p'), 10) || 1));
    var ev = eventiPubblici(evs);
    var eventi = ev.prossimi.concat(ev.passati).slice(0, 3);

    var h = '<div class="page-section fade-up visible"><div class="section-label">In evidenza</div><h2>Ultimi articoli</h2>\n';
    tutti.slice((p - 1) * PER_PAGINA, p * PER_PAGINA).forEach(function (a, i) {
      h += card({ href: a.link ? '../' + a.link.replace(/^\/+/, '') : 'articolo.html?s=' + encodeURIComponent(a.slug), img: a.immagine,
        alt: a.titolo_breve || a.titolo, cat: a.categoria, data: dataIt(a.data, true), titolo: a.titolo_breve || a.titolo,
        testo: a.riassunto, cta: 'Leggi di più', first: i === 0 });
    });
    if (pagine > 1) {
      h += '<p style="margin-top:1.5rem;display:flex;gap:1rem;align-items:center;">' +
        (p > 1 ? '<a href="?p=' + (p - 1) + '">← Più recenti</a>' : '') +
        '<span class="blog-date-s">Pagina ' + p + ' di ' + pagine + '</span>' +
        (p < pagine ? '<a href="?p=' + (p + 1) + '">Meno recenti →</a>' : '') + '</p>';
    }
    h += '</div>\n<div class="page-divider"></div>\n' +
      '<div class="page-section fade-up visible"><div class="section-label">Eventi</div><h2>Prossimi appuntamenti</h2>\n';
    eventi.forEach(function (e, i) {
      h += card({ href: 'evento.html?s=' + encodeURIComponent(e.slug), img: e.immagine, alt: e.titolo, cat: e.categoria || 'Evento',
        data: dateTesto(e), titolo: e.titolo, testo: e.riassunto, cta: 'Dettagli', first: i === 0 });
    });
    h += '<div style="margin-top:1rem;"><a href="eventi.html" class="btn-nl">Vedi tutti gli eventi</a></div></div>\n' +
      '<div class="page-divider"></div>\n' +
      '<div class="page-section fade-up visible"><div class="section-label">Newsletter</div><h2>Resta aggiornato</h2>' +
      '<p>Iscriviti alla newsletter per ricevere aggiornamenti su eventi, incontri e novità dell\'associazione direttamente nella tua casella di posta.</p>' +
      '<div style="margin-top:1rem;"><a href="../newsletter.html" class="btn-nl">Iscriviti alla Newsletter</a></div></div>';
    main.innerHTML = h;
  }

  function paginaEventi(evs) {
    var ev = eventiPubblici(evs);
    var h = '<div class="page-section fade-up visible"><div class="section-label">In evidenza</div><h2>Eventi di solidarietà</h2>\n';
    ev.prossimi.concat(ev.passati).forEach(function (e, i) {
      h += card({ href: 'evento.html?s=' + encodeURIComponent(e.slug), img: e.immagine, alt: e.titolo, cat: e.categoria || 'Evento',
        data: dateTesto(e, true), titolo: e.titolo, testo: e.riassunto_eventi || e.riassunto, cta: 'Dettagli', first: i === 0 });
    });
    main.innerHTML = h + '</div>';
  }

  function paginaArticolo(art) {
    var a = trova(articoliPubblici(art), param('s'));
    if (!a) return nonTrovato('blog.html');
    if (a.link) return window.location.replace('../' + a.link.replace(/^\/+/, ''));
    var tag = a.tag || a.categoria, lead = a.lead || a.riassunto;
    titolo(a.titolo, ''); descrizione(a.descrizione || a.riassunto);
    intestazione({ tag: tag, h1: a.titolo, lead: dataIt(a.data, true) + ' · ' + lead, backUrl: 'blog.html', backLabel: 'Blog & Eventi' });
    main.innerHTML =
      '<div class="article-meta fade-up visible"><span class="blog-cat-tag">' + esc(tag) + '</span><span class="blog-date-s">' + esc(dataIt(a.data, true)) + '</span></div>\n' +
      (a.mostra_img ? copertina(a.immagine, a.titolo) : '') +
      '<div class="article-content fade-up visible">\n' + corpo(a.corpo) + '</div>\n' +
      galleria(a.galleria, a.titolo) +
      '<div class="article-aside fade-up visible"><strong>Per informazioni:</strong>' +
      '<p style="margin-top:0.4rem; font-size:14px; color:var(--grigio);">' + inline(a.aside || DEFAULT_ASIDE_ART) + '</p></div>';
  }

  function paginaEvento(evs) {
    var ev = trova(evs.filter(function (e) { return e.pubblicato; }), param('s'));
    if (!ev) return nonTrovato('eventi.html');
    titolo(ev.titolo, ' — I CARE'); descrizione(ev.descrizione || ev.riassunto);
    intestazione({ tag: ev.categoria || 'Evento', h1: ev.titolo, lead: ev.lead || ev.riassunto, backUrl: 'eventi.html', backLabel: 'Eventi' });
    var o = oggi();
    var date = dateEvento(ev).reverse().map(function (d) {
      var passato = d.data < o, cls = passato ? 'past' : 'upcoming';
      return '<div class="page-section event-item ' + cls + '" style="margin-bottom:2rem;"><h3>' + esc(dataIt(d.data)) + (d.luogo ? ' — ' + esc(d.luogo) : '') +
        ' <span class="event-status ' + cls + '">' + (passato ? 'Passato' : 'In arrivo prossimamente') + '</span></h3>' +
        (d.sede ? '<p><strong>Luogo:</strong> ' + esc(d.sede) + '</p>' : '') +
        (d.orario ? '<p><strong>Orario:</strong> ' + esc(d.orario) + '</p>' : '') +
        (d.quota ? '<p><strong>Quota di partecipazione:</strong> ' + esc(d.quota) + '</p>' : '') +
        (d.dettaglio ? '<p>' + esc(d.dettaglio) + '</p>' : '') + '</div>';
    }).join('\n');
    var aside = String(ev.aside || DEFAULT_ASIDE_EV).trim().split(/\n{2,}/);
    main.innerHTML =
      '<div class="article-meta fade-up visible"><span class="blog-cat-tag">' + esc(ev.categoria || 'Evento') + '</span><span class="blog-date-s">' + esc(dateTesto(ev, true)) + '</span></div>\n' +
      copertina(ev.immagine, ev.titolo) +
      '<div class="article-content fade-up visible">\n' + corpo(ev.introduzione) + '<h2>Calendario delle serate</h2>\n<div class="event-list">\n' + date + '\n</div>\n' + corpo(ev.dopo) + '</div>\n' +
      galleria(ev.galleria, ev.titolo) +
      '<div class="article-aside fade-up visible"><strong>' + esc(aside[0].replace(/\*/g, '')) + '</strong>' +
      '<p style="margin-top:0.4rem; font-size:14px; color:var(--grigio);">' + inline(aside.slice(1).join('\n\n')) + '</p></div>';
  }

  window.BlogEventi = { corpo: corpo, inline: inline, dataIt: dataIt };   // usato dal pannello admin

  /* ---------- avvio ---------- */
  var pagina = document.body.getAttribute('data-pagina');
  var richieste = {
    blog:     ['articoli', 'eventi'],
    eventi:   ['eventi'],
    articolo: ['articoli'],
    evento:   ['eventi']
  }[pagina];
  if (!main || !richieste) return;

  Promise.all(richieste.map(carica)).then(function (d) {
    if (pagina === 'blog') paginaBlog(d[0], d[1]);
    else if (pagina === 'eventi') paginaEventi(d[0]);
    else if (pagina === 'articolo') paginaArticolo(d[0]);
    else paginaEvento(d[0]);
  }).catch(function (err) {
    if (window.console) console.error('[blog-eventi]', err);
    var locale = window.location.protocol === 'file:';
    main.innerHTML = '<div class="page-section"><p>Non è stato possibile caricare i contenuti.' +
      (locale ? ' Stai aprendo il file direttamente dal computer: avvia un server locale (XAMPP oppure «npx serve») e apri la pagina da http://localhost.' : ' Riprova più tardi.') +
      '</p><p style="font-size:13px;opacity:.7">Dettaglio tecnico: ' + esc(err && err.message) + '</p></div>';
  });

})();
