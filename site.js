// Páginas: #/ (o Oasis) · #/membros · #/medalhas · #/minecraft · #/memorias · #/m/<medalha> · #/u/<membro> · #/eu (perfil de quem entrou)
(() => {
  const RAR = { comum: 'Comum', rara: 'Rara', lendaria: 'Lendária', reliquia: 'Relíquia' };
  const PLURAL = { comum: 'Comuns', rara: 'Raras', lendaria: 'Lendárias', reliquia: 'Relíquias' };
  const D = window.DADOS || { medalhas: [], membros: [] };
  const S = D.servidor || {};
  const TEXTOS = window.TEXTOS || {};
  const tela = document.getElementById('tela');

  const abc = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR', { sensitivity: 'base', numeric: true });
  const limpo = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const qtd = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

  // do ano mais novo para o mais antigo e, dentro do ano, em ordem alfabética (como no bot)
  const medalhas = [...D.medalhas].sort((a, b) => (b.ano || 0) - (a.ano || 0) || abc(a, b));
  const membros = [...D.membros].sort((a, b) => b.medalhas.length - a.medalhas.length || abc(a, b));
  const donos = (id) => membros.filter((p) => p.medalhas.includes(id)).sort(abc);

  /** Cria um elemento. Textos entram sempre como texto, nunca como HTML. */
  function el(tag, attrs = {}, ...filhos) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
    e.append(...filhos.flat().filter((f) => f != null));
    return e;
  }

  // ---- Login com o Discord ----
  // Roda só no navegador: pede apenas quem é a pessoa (identify), lê o ID e descarta o acesso. Fica guardado aqui só ID, nome e avatar.
  const CHAVE = 'oasis:eu';
  const ENDERECO = location.origin + location.pathname.replace(/index\.html$/, ''); // precisa estar em Redirects no portal do Discord
  let aviso = null;
  const eu = () => { try { return JSON.parse(localStorage.getItem(CHAVE)); } catch { return null; } };

  function entrar() {
    if (!location.protocol.startsWith('http') || !D.app) {
      aviso = 'O login só funciona com o site no ar.';
      return mostrar();
    }
    const state = crypto.randomUUID();
    sessionStorage.setItem('oasis:state', state);
    location.href = `https://discord.com/oauth2/authorize?${new URLSearchParams({ client_id: D.app, response_type: 'token', redirect_uri: ENDERECO, scope: 'identify', state, prompt: 'none' })}`;
  }

  function sair() {
    localStorage.removeItem(CHAVE);
    if (location.hash === '#/eu') location.hash = '#/';
    else mostrar();
  }

  /** Volta do Discord: o acesso chega no próprio endereço (#access_token=...). */
  async function voltaDoDiscord() {
    const r = new URLSearchParams(location.hash.slice(1));
    const erro = r.get('error') || new URLSearchParams(location.search).get('error');
    if (!r.has('access_token') && !erro) return;
    history.replaceState(null, '', `${location.pathname}#/`); // tira o acesso do endereço e do histórico
    const state = sessionStorage.getItem('oasis:state');
    sessionStorage.removeItem('oasis:state');
    if (erro) {
      if (erro !== 'access_denied') aviso = 'O Discord não concluiu o login. Tente de novo.';
      return;
    }
    if (!state || r.get('state') !== state) {
      aviso = 'Esse login expirou. Tente de novo.';
      return;
    }
    try {
      const res = await fetch('https://discord.com/api/v10/users/@me', { headers: { Authorization: `Bearer ${r.get('access_token')}` } });
      if (!res.ok) throw new Error(res.status);
      const u = await res.json();
      const imagem = u.avatar ? `avatars/${u.id}/${u.avatar}.png?size=128` : 'embed/avatars/0.png';
      localStorage.setItem(CHAVE, JSON.stringify({ id: u.id, nome: u.global_name || u.username, avatar: `https://cdn.discordapp.com/${imagem}` }));
      history.replaceState(null, '', '#/eu');
    } catch {
      aviso = 'O Discord não respondeu. Tente de novo.';
    }
  }

  const LOGO = '<svg viewBox="0 0 127 97" aria-hidden="true"><path d="M107.700 8.070A105.150 105.150 0 0 0 81.470 0a72.060 72.060 0 0 0-3.360 6.830 97.680 97.680 0 0 0-29.110 0A72.370 72.370 0 0 0 45.640 0a105.890 105.890 0 0 0-26.250 8.090C2.790 32.650-1.710 56.600.540 80.210a105.730 105.730 0 0 0 32.170 16.150 77.700 77.700 0 0 0 6.890-11.110 68.420 68.420 0 0 1-10.850-5.180c.910-.660 1.800-1.340 2.660-2a75.570 75.570 0 0 0 64.320 0c.870.710 1.760 1.390 2.660 2a68.680 68.680 0 0 1-10.870 5.190 77 77 0 0 0 6.890 11.100 105.250 105.250 0 0 0 32.190-16.140c2.640-27.380-4.510-51.110-18.900-72.150ZM42.450 65.690C36.180 65.690 31 60 31 53s5-12.740 11.430-12.740S54 46 53.890 53s-5.050 12.690-11.440 12.690Zm42.240 0C78.410 65.690 73.250 60 73.250 53s5-12.740 11.440-12.740S96.230 46 96.120 53s-5.040 12.690-11.430 12.690Z"/></svg>';
  function botaoEntrar(texto, classe = '') {
    const b = el('button', { class: `botao ${classe}`, type: 'button' });
    b.innerHTML = LOGO;
    b.append(texto);
    b.onclick = entrar;
    return b;
  }

  // ---- O céu: cada pessoa tem um lugar fixo (espiral); quem tem mais medalhas fica perto do meio ----
  const PONTOS = new Map([...membros].sort((a, b) => b.medalhas.length - a.medalhas.length || (a.id < b.id ? -1 : 1)).map((p, i) => {
    const r = 9 + Math.sqrt((i + .5) / membros.length) * 37, a = i * 2.39996;
    return [p.id, { x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a) }];
  }));
  const CORES = { comum: '#c3c6d6', rara: '#8fb0ff', lendaria: '#e8c272', reliquia: '#ff94b4' };

  /** Liga cada ponto ao mais próximo já ligado: o menor desenho possível. */
  function ligar(ids) {
    const fora = ids.map((id) => PONTOS.get(id)).filter(Boolean), dentro = fora.splice(0, 1), r = [];
    while (fora.length) {
      let m = null;
      for (const a of dentro) fora.forEach((b, i) => { const d = Math.hypot(a.x - b.x, a.y - b.y); if (!m || d < m.d) m = { a, b, i, d }; });
      r.push(m);
      dentro.push(...fora.splice(m.i, 1));
    }
    return r;
  }

  const SVG = 'http://www.w3.org/2000/svg';
  const forma = (tag, attrs) => { const e = document.createElementNS(SVG, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e; };

  /** A medalha é a constelação de quem estava lá. */
  function selo(m) {
    const svg = forma('svg', { viewBox: '0 0 100 100' });
    svg.append(forma('circle', { cx: 50, cy: 50, r: 49, class: 'disco' }), forma('circle', { cx: 50, cy: 50, r: 45.5, class: 'aro' }));
    if (m.icone) svg.append(forma('image', { href: `icones/${m.id}.png`, x: 18, y: 18, width: 64, height: 64 }));
    else {
      const ids = donos(m.id).map((p) => p.id), perto = (v) => 50 + (v - 50) * .86;
      for (const [id, q] of PONTOS) if (!ids.includes(id)) svg.append(forma('circle', { cx: perto(q.x), cy: perto(q.y), r: .7, class: 'longe' }));
      for (const { a, b } of ligar(ids)) svg.append(forma('line', { x1: perto(a.x), y1: perto(a.y), x2: perto(b.x), y2: perto(b.y) }));
      for (const id of ids) { const q = PONTOS.get(id); if (q) svg.append(forma('circle', { cx: perto(q.x), cy: perto(q.y), r: 2.6, class: 'estela' })); }
    }
    return el('span', { class: `selo ${m.raridade}`, 'aria-hidden': 'true' }, svg);
  }

  function avatar(p) {
    const letra = () => el('span', { class: 'avatar', 'aria-hidden': 'true' }, [...p.nome][0].toUpperCase());
    const img = el('img', { class: 'avatar', src: p.avatar, alt: '', loading: 'lazy' });
    img.onerror = () => img.replaceWith(letra()); // a pessoa trocou de avatar e o site ainda não atualizou
    return img;
  }

  const mesAno = (data) => { const [a, m] = data.split('-').map(Number); return new Date(a, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); };
  const porData = () => [...medalhas].sort((a, b) => (a.ano || 9999) - (b.ano || 9999) || abc(a, b)); // da mais antiga para a mais nova

  // ---- Carteirinha: frente e verso desenhados em canvas, girando em 3D ----
  // Cada face é desenhada duas vezes: a impressão e, em branco, só o que leva holografia.
  const PESO = { reliquia: 3, lendaria: 2, rara: 1, comum: 0 };
  const FUNDO = '#100e22', PAPEL = '#ece8df', CINZA = '#9b97b3', FIO = 'rgba(236,232,223,.16)', QUENTE = '#f4a273';

  const imagem = (src) => new Promise((ok) => {
    const i = new Image();
    i.crossOrigin = 'anonymous'; // sem isso o navegador não deixa baixar o desenho
    i.onload = () => ok(i);
    i.onerror = () => ok(null);
    i.src = src;
  });

  const serifa = (g, tam) => { g.font = `400 ${tam}px Fraunces, Georgia, serif`; };
  const letra = (g, tam, peso = 400) => { g.font = `${peso} ${tam}px Archivo, system-ui, sans-serif`; };
  const disco = (g, x, y, r, cor) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = cor; g.fill(); };
  const aro = (g, x, y, r, cor, l = 2) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.strokeStyle = cor; g.lineWidth = l; g.stroke(); };
  const risco = (g, x1, y1, x2, y2, cor, l = 2) => { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = cor; g.lineWidth = l; g.stroke(); };

  /** Uma medalha no canvas. Se a pessoa não tem, fica só o contorno. */
  function moeda(g, m, x, y, r, tem, icone, foil) {
    const cor = foil ? '#fff' : CORES[m.raridade];
    if (!foil) disco(g, x, y, r, tem ? '#191634' : 'transparent');
    if (!tem) { if (!foil) aro(g, x, y, r - 2, FIO, 2); return; }
    aro(g, x, y, r - 2, cor, Math.max(2, r * .035));
    aro(g, x, y, r * .88, cor, 1);
    if (icone) { if (!foil) g.drawImage(icone, x - r * .6, y - r * .6, r * 1.2, r * 1.2); return; }
    const ids = donos(m.id).map((p) => p.id), k = r / 56;
    const px = (v) => x + (v - 50) * k * 1.02, py = (v) => y + (v - 50) * k * 1.02;
    for (const { a, b } of ligar(ids)) risco(g, px(a.x), py(a.y), px(b.x), py(b.y), cor, Math.max(1.5, r * .022));
    for (const id of ids) { const q = PONTOS.get(id); if (q) disco(g, px(q.x), py(q.y), Math.max(2.5, r * .05), foil ? '#fff' : PAPEL); }
  }

  /** O céu em volta da pessoa: todo mundo é um ponto; as linhas vão para quem mais esteve junto. */
  function ceuDe(g, p, foto, x, y, raio, foil) {
    const cor = foil ? '#fff' : FIO;
    for (const f of [1, .72, .44]) aro(g, x, y, raio * f, cor, f === 1 ? 3 : 1.5);
    for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36, d = i % 6 ? 8 : 18; risco(g, x + Math.cos(a) * raio, y + Math.sin(a) * raio, x + Math.cos(a) * (raio + d), y + Math.sin(a) * (raio + d), cor, 1.5); }
    const juntos = new Map(membros.filter((o) => o.id !== p.id).map((o) => [o.id, o.medalhas.filter((i) => p.medalhas.includes(i)).length]));
    const perto = [...juntos].filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([id]) => id);
    const em = (id) => { const q = PONTOS.get(id), dx = q.x - 50, dy = q.y - 50, d = Math.hypot(dx, dy) || 1, f = raio * (.4 + .54 * (d / 46)); return [x + dx / d * f, y + dy / d * f]; };
    for (const id of perto) risco(g, x, y, ...em(id), foil ? '#fff' : 'rgba(244,162,115,.75)', 2);
    for (const o of membros) if (o.id !== p.id) disco(g, ...em(o.id), perto.includes(o.id) ? 9 : juntos.get(o.id) ? 5 : 3, foil ? '#fff' : perto.includes(o.id) ? PAPEL : CINZA);
    const r = raio * .3;
    if (!foil) {
      g.save();
      disco(g, x, y, r, '#221e42');
      g.clip();
      if (foto) g.drawImage(foto, x - r, y - r, r * 2, r * 2);
      else { g.fillStyle = PAPEL; g.textAlign = 'center'; g.textBaseline = 'middle'; serifa(g, r); g.fillText([...p.nome][0].toUpperCase(), x, y); }
      g.restore();
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    }
    if (foil) { g.save(); g.globalCompositeOperation = 'destination-out'; disco(g, x, y, r + 7, '#000'); g.restore(); }
    aro(g, x, y, r + 9, foil ? '#fff' : PAPEL, 4);
  }

  /** Escreve encolhendo a letra até caber. */
  function caber(g, texto, x, y, maximo, tam) {
    do { serifa(g, tam); tam -= 4; } while (g.measureText(texto).width > maximo && tam > 48);
    g.fillText(texto, x, y, maximo);
  }

  /** "5 de 10 medalhas" e uma estrela para cada uma (ou uma régua, se forem muitas). */
  function contagem(g, n, total, x, y, largura, foil) {
    if (!foil) {
      g.fillStyle = PAPEL; serifa(g, 92); g.fillText(String(n), x, y);
      const w = g.measureText(String(n)).width;
      g.fillStyle = CINZA; letra(g, 36); g.fillText(`de ${total} medalhas`, x + w + 18, y);
    }
    if (total <= 24) {
      const passo = Math.min(36, largura / Math.max(1, total));
      for (let i = 0; i < total; i++) i < n ? disco(g, x + 9 + i * passo, y + 42, 8, foil ? '#fff' : QUENTE) : (!foil && aro(g, x + 9 + i * passo, y + 42, 7, CINZA, 1.5));
    } else {
      if (!foil) risco(g, x, y + 42, x + largura, y + 42, FIO, 4);
      risco(g, x, y + 42, x + largura * (n / total), y + 42, foil ? '#fff' : QUENTE, 4);
    }
  }

  function limpar(g, foil) {
    const { width: L, height: A } = g.canvas;
    g.clearRect(0, 0, L, A);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    if (!foil) { g.fillStyle = FUNDO; g.fillRect(0, 0, L, A); }
    g.strokeStyle = foil ? '#fff' : FIO; g.lineWidth = 3;
    g.beginPath(); g.roundRect(30, 30, L - 60, A - 60, 26); g.stroke();
  }

  function frente(g, p, em, foto, icones, foil, semVitrine) {
    const { width: L } = g.canvas;
    const minhas = medalhas.filter((m) => p.medalhas.includes(m.id));
    // na frente vão no máximo 4: as favoritas e, depois, as mais raras
    const vitrine = semVitrine ? [] : [...new Set([...p.destaques.map((id) => minhas.find((m) => m.id === id)).filter(Boolean), ...[...minhas].sort((a, b) => PESO[b.raridade] - PESO[a.raridade])])].slice(0, 4);
    const desde = p.entrou ? `No Oasis desde ${mesAno(p.entrou)}` : 'Do Oasis';
    limpar(g, foil);
    g.fillStyle = foil ? '#fff' : PAPEL;
    serifa(g, 72); g.fillText('Oasis', 88, 144);
    if (!em) {
      ceuDe(g, p, foto, 1180, 430, 320, foil);
      g.fillStyle = foil ? '#fff' : PAPEL; caber(g, p.nome, 88, 470, 700, 150);
      if (!foil) { g.fillStyle = CINZA; letra(g, 36); g.fillText(desde, 92, 540); }
      contagem(g, minhas.length, medalhas.length, 88, 820, 700, foil);
      vitrine.forEach((m, i) => moeda(g, m, L - 170 - (vitrine.length - 1 - i) * 170, 850, 76, true, icones.get(m.id), foil));
    } else {
      ceuDe(g, p, foto, L / 2, 520, 300, foil);
      g.fillStyle = foil ? '#fff' : PAPEL; g.textAlign = 'center'; caber(g, p.nome, L / 2, 955, L - 150, 110);
      if (!foil) { g.fillStyle = CINZA; letra(g, 34); g.fillText(desde, L / 2, 1015); }
      g.textAlign = 'left';
      contagem(g, minhas.length, medalhas.length, 88, 1125, L - 176, foil);
      vitrine.forEach((m, i) => moeda(g, m, L / 2 + (i - (vitrine.length - 1) / 2) * 180, 1270, 78, true, icones.get(m.id), foil));
    }
  }

  function verso(g, p, em, icones, foil) {
    const { width: L, height: A } = g.canvas;
    const MAX = 60; // acima disso, o verso mostra só as que a pessoa tem
    const todas = porData();
    const minhas = todas.filter((m) => p.medalhas.includes(m.id));
    let lista = todas.length <= MAX ? todas : minhas;
    const sobra = Math.max(0, lista.length - MAX);
    if (sobra) lista = lista.slice(-(MAX - 1));
    limpar(g, foil);
    g.fillStyle = foil ? '#fff' : PAPEL; serifa(g, 64); g.fillText('Medalhas', 88, 144);
    if (!foil) { g.fillStyle = CINZA; letra(g, 34); g.textAlign = 'right'; g.fillText(p.nome, L - 88, 138, L / 2 - 110); g.textAlign = 'left'; }
    const x0 = 70, y0 = 200, W = L - 140, H = A - y0 - 70;
    const casas = lista.length + (sobra ? 1 : 0);
    let col = 1, lado = 0;
    for (let c = 1; c <= casas; c++) {
      const s = Math.min(W / c, H / Math.ceil(casas / c));
      if (s > lado) { lado = s; col = c; }
    }
    lado = Math.min(lado, 320);
    const linhas = Math.ceil(casas / col);
    const centro = (i) => {
      const naLinha = Math.min(col, casas - Math.floor(i / col) * col);
      return [x0 + (W - naLinha * lado) / 2 + (i % col + .5) * lado, y0 + (H - linhas * lado) / 2 + (Math.floor(i / col) + .5) * lado];
    };
    const comNome = lado >= 190;
    lista.forEach((m, i) => {
      const [x, y] = centro(i), tem = p.medalhas.includes(m.id);
      moeda(g, m, x, y - (comNome ? lado * .09 : 0), lado * (comNome ? .36 : .45), tem, icones.get(m.id), foil);
      if (comNome && !foil) { g.fillStyle = tem ? PAPEL : CINZA; letra(g, 24, tem ? 600 : 400); g.textAlign = 'center'; g.fillText(m.nome, x, y + lado * .39, lado * .92); g.textAlign = 'left'; }
    });
    if (sobra && !foil) {
      g.fillStyle = CINZA; serifa(g, lado * .3); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(`+${minhas.length - lista.length}`, ...centro(lista.length));
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    }
  }

  /** A imagem baixada: uma carteirinha só, com quem a pessoa é em cima e as medalhas embaixo. */
  function inteira(p, foto, icones) {
    const todas = porData();
    const lista = todas.length <= 60 ? todas : todas.filter((m) => p.medalhas.includes(m.id));
    const L = 1600, colunas = lista.length > 20 ? 8 : 5, casa = (L - 140) / colunas, y0 = 1010;
    const A = y0 + Math.ceil(lista.length / colunas) * casa + 60;
    const [impressa, foil] = [false, true].map((brilho) => {
      const c = el('canvas', { width: L, height: A }), g = c.getContext('2d');
      frente(g, p, false, foto, icones, brilho, true);
      risco(g, 88, 900, L - 88, 900, brilho ? '#fff' : FIO, 2);
      lista.forEach((m, i) => {
        const x = 70 + (i % colunas + .5) * casa, y = y0 + Math.floor(i / colunas) * casa, tem = p.medalhas.includes(m.id);
        moeda(g, m, x, y + casa * .4, casa * .33, tem, icones.get(m.id), brilho);
        if (!brilho) { g.fillStyle = tem ? PAPEL : CINZA; letra(g, casa > 250 ? 28 : 20, tem ? 600 : 400); g.textAlign = 'center'; g.fillText(m.nome, x, y + casa * .87, casa * .9); g.textAlign = 'left'; }
      });
      return c;
    });
    impressa.getContext('2d').drawImage(irisado(foil), 0, 0);
    return impressa;
  }

  /** Pinta o arco-íris só onde há holografia, para a imagem baixada também brilhar. */
  function irisado(foil) {
    const c = el('canvas', { width: foil.width, height: foil.height }), g = c.getContext('2d');
    g.drawImage(foil, 0, 0);
    g.globalCompositeOperation = 'source-in';
    const cor = g.createLinearGradient(0, 0, c.width, c.height);
    ['#ff9ad5', '#ffd79a', '#9affd0', '#9ac8ff', '#cfa8ff', '#ff9ad5', '#ffd79a', '#9affd0'].forEach((h, i, a) => cor.addColorStop(i / (a.length - 1), h));
    g.fillStyle = cor;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  /** A carteirinha no perfil: mexe com o ponteiro, gira ao arrastar e vira ao clicar. */
  function carteirinha(p) {
    const em = matchMedia('(max-width: 760px)').matches; // no celular ela é em pé, para ficar grande
    const [L, A] = em ? [900, 1400] : [1600, 1000];
    const quadro = (nome) => el('canvas', { width: L, height: A, role: 'img', 'aria-label': nome });
    const a = quadro(`Frente da carteirinha de ${p.nome}`), b = quadro(`Verso: medalhas de ${p.nome}`);
    const laminas = [el('span', { class: 'lamina' }), el('span', { class: 'lamina' })];
    const foils = [el('canvas', { width: L, height: A }), el('canvas', { width: L, height: A })];
    const faces = [el('div', { class: 'face' }, a, laminas[0], el('span', { class: 'holo' })), el('div', { class: 'face verso', 'aria-hidden': 'true' }, b, laminas[1], el('span', { class: 'holo' }))];
    const corpo = el('div', { class: 'cartao3d' }, [-4, -2, 0, 2, 4].map((z) => el('span', { class: 'miolo', style: `--z:${z}px` })), faces);
    const palco = el('div', { class: `palco${em ? ' em-pe' : ''}` }, corpo);

    let prontos = [null, new Map()]; // foto e ícones, para a imagem baixada
    const desenhar = (foto, icones) => {
      prontos = [foto, icones];
      frente(a.getContext('2d'), p, em, foto, icones);
      verso(b.getContext('2d'), p, em, icones);
      frente(foils[0].getContext('2d'), p, em, foto, icones, true);
      verso(foils[1].getContext('2d'), p, em, icones, true);
      foils.forEach((f, i) => { const u = `url(${f.toDataURL()})`; laminas[i].style.maskImage = u; laminas[i].style.webkitMaskImage = u; });
    };
    desenhar(null, new Map());
    const comIcone = medalhas.filter((m) => m.icone);
    Promise.all([imagem(`${p.avatar}&cartao`), Promise.all(comIcone.map((m) => imagem(`icones/${m.id}.png`))), document.fonts.load('400 40px Fraunces').catch(() => null), document.fonts.load('600 24px Archivo').catch(() => null)])
      .then(([foto, imgs]) => desenhar(foto, new Map(comIcone.map((m, i) => [m.id, imgs[i]]))));

    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lado = 0, inicio = null, arrastou = false;
    const girar = (x = 0, y = 0) => {
      corpo.style.transform = `rotateX(${x}deg) rotateY(${lado + y}deg)`;
      const costas = Math.abs(Math.round((lado + y) / 180)) % 2 === 1;
      faces[0].setAttribute('aria-hidden', costas);
      faces[1].setAttribute('aria-hidden', !costas);
    };
    const virar = (quanto = 180) => { lado += quanto; girar(); };
    palco.onpointerdown = (e) => { inicio = e.clientX; arrastou = false; palco.setPointerCapture(e.pointerId); };
    palco.onpointermove = (e) => {
      const r = palco.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      palco.style.setProperty('--gx', `${px * 100}%`);
      palco.style.setProperty('--gy', `${py * 100}%`);
      if (inicio != null) {
        const dx = e.clientX - inicio;
        if (Math.abs(dx) > 6) arrastou = true;
        if (arrastou) { palco.classList.add('pegando'); girar(0, dx * .45); }
      } else if (!calmo && e.pointerType === 'mouse') girar((.5 - py) * 16, (px - .5) * 22);
    };
    const soltar = (e) => {
      if (inicio == null) return;
      const dx = e.clientX - inicio;
      inicio = null;
      palco.classList.remove('pegando');
      if (e.type === 'pointercancel') girar();
      else virar(arrastou ? Math.round(dx * .45 / 180) * 180 : 180);
    };
    palco.onpointerup = soltar;
    palco.onpointercancel = soltar;
    palco.onpointerleave = () => { if (inicio == null) girar(); };
    if (!calmo) { corpo.style.transform = 'rotateX(8deg) rotateY(-40deg)'; requestAnimationFrame(() => requestAnimationFrame(() => girar())); } // chega girando: mostra que se mexe

    const botaoVirar = el('button', { class: 'botao', type: 'button' }, 'Virar carteirinha');
    botaoVirar.onclick = () => virar();
    const botaoBaixar = el('button', { class: 'botao claro', type: 'button' }, 'Baixar imagem');
    botaoBaixar.onclick = () => {
      const junto = inteira(p, ...prontos);
      junto.toBlob((png) => {
        if (!png) { botaoBaixar.textContent = 'Não consegui baixar'; return; }
        const link = el('a', { href: URL.createObjectURL(png), download: `oasis-${limpo(p.nome).replace(/[^a-z0-9]+/g, '-') || p.id}.png` });
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      });
    };
    return { palco, botoes: [botaoVirar, botaoBaixar] };
  }

  const anosDe = (lista) => {
    const anos = new Map();
    for (const m of lista) anos.set(m.ano, [...(anos.get(m.ano) || []), m]);
    return [...anos];
  };
  const usadas = Object.keys(RAR).reverse().filter((r) => medalhas.some((m) => m.raridade === r)); // da mais rara para a mais comum
  /** Posição no ranking: empate divide a mesma. */
  const posicao = (p) => membros.findIndex((x) => x.medalhas.length === p.medalhas.length) + 1;

  const topo = (titulo, texto, ...mais) => el('header', { class: 'abre' }, el('h1', {}, titulo), texto ? el('p', { class: 'sub' }, texto) : null, ...mais);
  const secao = (titulo, ...conteudo) => el('section', { class: 'secao' }, el('h2', {}, titulo), ...conteudo);
  const grade = (lista, legenda, falta) => el('ul', { class: 'grade' }, lista.map((m) => el('li', {}, el('a', { class: `medalha${falta ? ' falta' : ''}`, href: `#/m/${m.id}` },
    selo(m), el('strong', {}, m.nome), el('small', {}, legenda(m))))));
  /** Gente em linhas, com uma estrela por medalha na cor da raridade. */
  const estrelinhas = (p) => {
    const l = medalhas.filter((m) => p.medalhas.includes(m.id)).sort((a, b) => PESO[b.raridade] - PESO[a.raridade]);
    return el('span', { class: 'pontos', 'aria-hidden': 'true' }, l.slice(0, 20).map((m) => el('i', { class: m.raridade })), l.length > 20 ? el('b', {}, `+${l.length - 20}`) : null);
  };
  const mural = (lista) => el('ul', { class: 'mural' }, lista.map((p) => el('li', {}, el('a', { href: `#/u/${p.id}` },
    avatar(p), el('span', { class: 'quem' }, el('strong', {}, p.nome), el('small', {}, `${posicao(p)}º, ${qtd(p.medalhas.length, 'medalha', 'medalhas')}`)), estrelinhas(p)))));
  const porAno = (ms, legenda) => anosDe(ms).map(([ano, l]) => el('section', { class: 'ano' }, el('h2', {}, ano ? String(ano) : 'Sem ano'), grade(l, legenda)));

  /** O início: o céu do Oasis. Escolher um momento acende e liga quem estava lá. */
  let olhando = null; // o momento escolhido continua ao voltar para o início
  function telaInicio() {
    const ano = (S.criado || '2020-09-16').slice(0, 4);
    const momentos = medalhas.filter((m) => m.ano).sort((a, b) => a.ano - b.ano || abc(a, b));
    const topoCeu = Math.max(1, membros[0]?.medalhas.length || 1);
    const escala = Math.min(1, Math.sqrt(32 / Math.max(1, membros.length)));
    // três órbitas em volta do sol (quem tem mais medalhas fica na de dentro), cada uma no seu ritmo
    const ORBITAS = [{ r: 18, volta: 70 }, { r: 32, volta: -110 }, { r: 45, volta: 160 }]; // volta = segundos por giro
    const soma = ORBITAS.reduce((t, o) => t + o.r, 0);
    const orbita = new Map();
    let inicio = 0;
    ORBITAS.forEach((o, k) => {
      const fim = k === ORBITAS.length - 1 ? membros.length : inicio + Math.round(membros.length * o.r / soma);
      const gente = membros.slice(inicio, fim);
      gente.forEach((p, i) => orbita.set(p.id, { ...o, a: (i / gente.length) * 2 * Math.PI + k }));
      inicio = fim;
    });
    const onde = (id, t) => {
      const o = orbita.get(id), a = o.a + (t / o.volta) * 2 * Math.PI;
      return { x: 50 + o.r * Math.cos(a), y: 50 + o.r * Math.sin(a) };
    };
    let tempo = 0;
    const estrelas = new Map(membros.map((p) => [p.id, el('a', { class: 'estrela', href: `#/u/${p.id}`, 'aria-label': p.nome, style: `width:${(4.6 + 4 * p.medalhas.length / topoCeu) * escala}%` }, avatar(p), el('span', {}, p.nome))]));
    const linhas = forma('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });
    const carta = forma('g', { class: 'carta' }), tracos = forma('g', {});
    for (const r of [18, 32, 45, 49]) carta.append(forma('circle', { cx: 50, cy: 50, r }));
    for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36, d = i % 6 ? .7 : 1.6; carta.append(forma('line', { x1: 50 + Math.cos(a) * 49, y1: 50 + Math.sin(a) * 49, x2: 50 + Math.cos(a) * (49 + d), y2: 50 + Math.sin(a) * (49 + d) })); }
    linhas.append(carta, tracos);
    const ceu = el('div', { class: 'ceu' }, linhas, el('img', { class: 'astro', src: 'sol.svg', alt: '' }), [...estrelas.values()]);

    const moeda = el('span', { class: 'moeda' }), raridade = el('small', {}), nome = el('h2', {}), texto = el('p', {}), conta = el('span', { class: 'ligacao' });
    const destaque = el('a', { class: 'agora' }, moeda, el('span', { class: 'dados' }, raridade, nome, texto, conta));
    const botoes = new Map();
    let atualM = 0, ligacoes = [], proxima = 0, largura = 0;
    const posicionar = () => {
      for (const [id, e] of estrelas) { const q = onde(id, tempo); e.style.transform = `translate3d(${q.x * largura / 100}px, ${q.y * largura / 100}px, 0)`; }
      for (const { l, de, para } of ligacoes) {
        const a = onde(de, tempo), b = onde(para, tempo);
        l.setAttribute('x1', a.x); l.setAttribute('y1', a.y); l.setAttribute('x2', b.x); l.setAttribute('y2', b.y);
      }
    };
    /** O menor desenho que liga quem estava lá, pelas posições de agora. */
    const desenhar = (ids) => {
      const fora = ids.map((id) => ({ id, ...onde(id, tempo) })), dentro = fora.splice(0, 1), r = [];
      while (fora.length) {
        let m = null;
        for (const a of dentro) fora.forEach((b, i) => { const d = Math.hypot(a.x - b.x, a.y - b.y); if (!m || d < m.d) m = { a, b, i, d }; });
        r.push(m);
        dentro.push(...fora.splice(m.i, 1));
      }
      return r;
    };
    const mostrarMomento = (i) => {
      atualM = i;
      const m = momentos[i], ids = donos(m.id).map((p) => p.id);
      for (const [id, e] of estrelas) e.classList.toggle('acesa', ids.includes(id));
      ligacoes = desenhar(ids).map(({ a, b }, k) => {
        const l = forma('line', {});
        l.style.animationDelay = `${k * 50}ms`;
        return { l, de: a.id, para: b.id };
      });
      tracos.replaceChildren(...ligacoes.map((x) => x.l));
      posicionar();
      destaque.className = `agora ${m.raridade}`;
      destaque.href = `#/m/${m.id}`;
      moeda.replaceChildren(selo(m));
      raridade.textContent = `${RAR[m.raridade]}, ${m.ano}`;
      nome.textContent = m.nome;
      texto.textContent = TEXTOS[m.id] || m.descricao || '';
      conta.textContent = qtd(ids.length, 'pessoa estava lá', 'pessoas estavam lá');
      for (const [j, b] of botoes) b.setAttribute('aria-pressed', j === i);
    };
    const indice = el('div', { class: 'indice' }, anosDe(momentos).map(([a, ms]) => el('div', { class: 'grupo' }, el('h3', {}, String(a)), el('div', {}, ms.map((m) => {
      const i = momentos.indexOf(m), b = el('button', { type: 'button' }, m.nome);
      b.onclick = () => { olhando = m.id; proxima = 15; mostrarMomento(i); }; // quem escolhe ganha mais tempo antes da troca
      botoes.set(i, b);
      return b;
    })))));
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (momentos.length) {
      const guardadoM = momentos.findIndex((m) => m.id === olhando);
      mostrarMomento(guardadoM >= 0 ? guardadoM : momentos.length - 1);
      proxima = 6;
    }
    new ResizeObserver(() => { largura = ceu.clientWidth; posicionar(); }).observe(ceu);
    if (!calmo) {
      let antes = 0, apareceu = false;
      const passo = (agora) => {
        if (ceu.isConnected) apareceu = true;
        else if (apareceu) return; // a página trocou
        const dt = Math.min(.5, (agora - (antes || agora)) / 1000);
        antes = agora;
        // a órbita para quando alguém mira numa foto, para dar para clicar
        if (!ceu.querySelector('.estrela:hover, .estrela:focus-visible')) {
          tempo += dt;
          posicionar();
          // a troca espera enquanto a pessoa está lendo o cartão ou escolhendo na lista
          if (momentos.length && !destaque.matches(':hover, :focus-visible') && !indice.matches(':focus-visible, :has(:focus-visible)')) {
            proxima -= dt;
            if (proxima <= 0) { proxima = 6; mostrarMomento((atualM + 1) % momentos.length); }
          }
        }
        requestAnimationFrame(passo);
      };
      requestAnimationFrame(passo);
    }
    return ['Oasis', 'inicio', el('section', { class: 'observatorio' },
      el('div', { class: 'lado' }, el('h1', {}, 'Oasis'),
        el('p', { class: 'intro' }, `Somos um grupo de amigos no Discord desde ${ano}. Escolha um momento para ver quem estava lá.`),
        destaque),
      ceu, indice)];
  }

  /** Filtros de raridade + busca. `listar(passa)` recebe a função que diz se a medalha entra. */
  const guardado = { raridade: '', medalha: '', membro: '' };
  function filtros(listar) {
    let raridade = guardado.raridade;
    const busca = el('input', { type: 'search', placeholder: 'Buscar medalha', 'aria-label': 'Buscar medalha' });
    busca.value = guardado.medalha;
    const aplicar = () => {
      const q = limpo(busca.value.trim());
      Object.assign(guardado, { raridade, medalha: busca.value });
      for (const b of botoes) b.setAttribute('aria-pressed', b.value === raridade);
      listar((m) => (!raridade || m.raridade === raridade) && limpo(`${m.nome} ${m.descricao}`).includes(q));
    };
    const botoes = ['', ...usadas].map((r) => {
      const b = el('button', { class: 'filtro', type: 'button', value: r }, r ? PLURAL[r] : 'Todas');
      b.onclick = () => { raridade = r; aplicar(); };
      return b;
    });
    busca.oninput = aplicar;
    aplicar();
    return el('div', { class: 'barra' }, el('div', { role: 'group', 'aria-label': 'Raridade' }, botoes), busca);
  }

  function telaMedalhas() {
    const saida = el('div', { 'aria-live': 'polite' });
    const barra = filtros((passa) => {
      const l = porAno(medalhas.filter(passa), (m) => `${RAR[m.raridade]}, ${qtd(donos(m.id).length, 'pessoa', 'pessoas')}`);
      saida.replaceChildren(...(l.length ? l : [el('p', { class: 'vazio' }, 'Nenhuma medalha encontrada. Tente outro nome ou outra raridade.')]));
    });
    return ['Medalhas', 'medalhas', topo('Medalhas', 'Cada medalha é o desenho de quem estava lá: os pontos acesos são as pessoas que participaram.'), barra, saida];
  }

  function telaMembros() {
    const busca = el('input', { type: 'search', placeholder: 'Buscar membro', 'aria-label': 'Buscar membro' });
    busca.value = guardado.membro;
    const saida = el('div', { class: 'secao', 'aria-live': 'polite' });
    const listar = () => {
      guardado.membro = busca.value;
      const l = membros.filter((p) => limpo(p.nome).includes(limpo(busca.value.trim())));
      saida.replaceChildren(l.length ? mural(l, (p) => `${posicao(p)}º, ${qtd(p.medalhas.length, 'medalha', 'medalhas')}`) : el('p', { class: 'vazio' }, 'Ninguém encontrado com esse nome.'));
    };
    busca.oninput = listar;
    listar();
    return ['Membros', 'membros', topo('Membros', 'Quem mais participou vem primeiro. Cada ponto é uma medalha.'), el('div', { class: 'barra' }, busca), saida];
  }

  function telaMedalha(m) {
    const quem = donos(m.id);
    return [m.nome, 'medalhas',
      el('header', { class: 'ficha' }, selo(m), el('div', {}, el('p', { class: `raridade ${m.raridade}` }, m.ano ? `${RAR[m.raridade]}, ${m.ano}` : RAR[m.raridade]), el('h1', {}, m.nome), m.descricao ? el('p', { class: 'sub' }, m.descricao) : null)),
      secao(quem.length ? quem.length === 1 ? 'Uma pessoa tem esta medalha' : `${quem.length} pessoas têm esta medalha` : 'Ninguém tem esta medalha ainda', mural(quem))];
  }

  function telaMembro(p) {
    const minhas = medalhas.filter((m) => p.medalhas.includes(m.id));
    const faltam = medalhas.filter((m) => !minhas.includes(m));
    const destaques = p.destaques.map((id) => minhas.find((m) => m.id === id)).filter(Boolean);
    const meu = eu()?.id === p.id;
    const cartao = carteirinha(p);
    const legenda = (m) => (m.ano ? `${RAR[m.raridade]}, ${m.ano}` : RAR[m.raridade]);
    return [p.nome, meu ? 'eu' : 'membros',
      el('section', { class: 'pessoa' }, el('header', {}, el('h1', {}, p.nome),
        el('p', { class: 'sub' }, `${minhas.length === medalhas.length ? `Tem todas as ${medalhas.length} medalhas` : `Tem ${minhas.length} das ${medalhas.length} medalhas`} e está em ${posicao(p)}º lugar no Oasis.`)),
        cartao.palco, el('p', { class: 'dica' }, 'Arraste para girar ou clique para virar.'),
        el('div', { class: 'acoes' }, cartao.botoes, meu ? [botaoCopiar(p), botaoSair()] : null)),
      destaques.length ? secao('Favoritas', grade(destaques, legenda)) : null,
      secao(destaques.length ? 'Todas as medalhas' : 'Medalhas', grade(minhas, legenda)),
      faltam.length ? secao('Ainda faltam', grade(faltam, legenda, true)) : null];
  }

  function botaoSair() {
    const b = el('button', { class: 'botao claro', type: 'button' }, 'Sair');
    b.onclick = sair;
    return b;
  }

  function botaoCopiar(p) {
    const b = el('button', { class: 'botao claro', type: 'button' }, 'Copiar link do perfil');
    b.onclick = async () => {
      const ok = await navigator.clipboard.writeText(`${ENDERECO}#/u/${p.id}`).then(() => true, () => false);
      b.textContent = ok ? 'Link copiado' : 'Não consegui copiar';
      setTimeout(() => { b.textContent = 'Copiar link do perfil'; }, 2000);
    };
    return b;
  }

  function telaEu() {
    const conta = eu();
    if (!conta) {
      return ['Meu perfil', 'eu', topo('Meu perfil', 'Entre com o Discord para ver as suas medalhas e o seu lugar no Oasis.', el('div', { class: 'acoes' }, botaoEntrar('Entrar com o Discord')))];
    }
    const p = membros.find((x) => x.id === conta.id);
    if (p) return telaMembro(p);
    return [conta.nome, 'eu', el('header', { class: 'ficha' }, avatar(conta), el('div', {}, el('h1', {}, conta.nome),
      el('p', { class: 'sub' }, 'Você ainda não tem medalhas. Participe do próximo evento e a primeira aparece aqui.'), el('div', { class: 'acoes' }, el('a', { class: 'botao', href: '#/medalhas' }, 'Ver as medalhas'), botaoSair())))];
  }

  /** Canto do topo: botão de entrar, ou a pessoa que entrou. */
  function mostrarConta(aba) {
    const conta = eu();
    const p = conta && (membros.find((x) => x.id === conta.id) || conta);
    document.getElementById('conta').replaceChildren(p ? el('a', { class: 'eu', href: '#/eu', 'aria-current': aba === 'eu' ? 'page' : null }, avatar(p), el('span', {}, 'Meu perfil')) : botaoEntrar('Entrar', 'claro'));
  }

  function telaMemorias() {
    const lista = D.memorias ?? [];
    const data = (em) => new Date(em).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' });
    const mural = lista.length
      ? el('ul', { class: 'mural' }, lista.map((m) => el('li', {},
          m.foto ? el('a', { href: `memorias/${m.foto}`, target: '_blank', rel: 'noopener' }, el('img', { src: `memorias/${m.foto}`, alt: m.texto, loading: 'lazy' })) : null,
          el('blockquote', {}, m.texto),
          el('p', {}, el('strong', {}, m.nick), m.perto.length ? ` com ${m.perto.join(', ')}` : ''),
          el('small', {}, `${data(m.em)} · ${m.mundo}`))))
      : el('p', { class: 'vazio' }, 'Nenhuma memória ainda. No Minecraft, escreva /memoria e conte o que aconteceu.');
    return ['Memórias', 'memorias', topo('Memórias', 'Momentos do Oasis Survival, guardados por quem estava lá.'), mural];
  }

  function rota() {
    const [, tipo, id] = location.hash.split('/');
    if (tipo === 'membros') return telaMembros();
    if (tipo === 'medalhas') return telaMedalhas();
    if (tipo === 'eu') return telaEu();
    if (tipo === 'memorias') return telaMemorias();
    if (tipo === 'minecraft') return window.telaMinecraft({ el, topo });
    const m = tipo === 'm' && medalhas.find((x) => x.id === decodeURIComponent(id || ''));
    if (m) return telaMedalha(m);
    const p = tipo === 'u' && membros.find((x) => x.id === id);
    if (p) return telaMembro(p);
    if (tipo) return ['Não encontrado', '', topo('Não encontrado', 'Este link não leva a ninguém: a pessoa pode ter saído do Oasis, ou a medalha não existe mais.', el('div', { class: 'acoes' }, el('a', { class: 'botao', href: '#/' }, 'Ir para o início')))];
    return telaInicio();
  }

  const alturas = {}; // ao voltar, a lista continua de onde estava
  let atual = null;
  function mostrar() {
    if (atual != null) alturas[atual] = alturaAntes;
    const [titulo, aba, ...partes] = rota();
    document.title = titulo === 'Oasis' ? titulo : `${titulo} · Oasis`;
    for (const a of document.querySelectorAll('nav a')) a.dataset.aba === aba ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
    document.body.dataset.aba = aba;
    mostrarConta(aba);
    tela.replaceChildren(...[aviso && el('p', { class: 'aviso', role: 'alert' }, aviso), ...partes].filter(Boolean));
    aviso = null;
    if (atual != null) tela.focus({ preventScroll: true });
    atual = location.hash;
    const lista = !/^#\/[mu]\//.test(atual);
    scrollTo(0, (lista && alturas[atual]) || 0);
  }
  let alturaAntes = 0;
  addEventListener('click', () => { alturaAntes = scrollY; }, true);
  addEventListener('hashchange', mostrar);
  voltaDoDiscord().finally(mostrar);
})();
