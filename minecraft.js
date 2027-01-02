// Página #/minecraft: quem está jogando, horas de cada pessoa e a skin em 3D de quem vinculou a conta.
// Os dados vêm do ramo mc-dados do repositório, que o bot atualiza.
(() => {
  // a API do GitHub mostra a mudança em até 1 minuto; o endereço "raw" (reserva) demora uns 5
  const FONTES = window.MC_FONTE
    ? [[window.MC_FONTE]]
    : [
        ['https://api.github.com/repos/meuoasis/oasis/contents/minecraft.json?ref=mc-dados', { headers: { Accept: 'application/vnd.github.raw+json' } }],
        ['https://raw.githubusercontent.com/meuoasis/oasis/mc-dados/minecraft.json'],
      ];
  async function ler() {
    for (const [url, opcoes] of FONTES) {
      const r = await fetch(url, opcoes).catch(() => null);
      if (r?.ok) return r.json();
    }
    throw new Error('sem dados');
  }
  const VELHO = 20 * 60_000; // sem notícias há mais que isso: servidor desligado
  const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  const horas = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60).toLocaleString('pt-BR')} h ${String(min % 60).padStart(2, '0')} min`);

  // ---- o boneco: seis caixas, cada face recortada da textura da skin ----
  // [u, v, largura, altura, fundo] na textura, e o centro da caixa em relação ao meio do boneco
  function partes(fino, antiga) {
    const b = fino ? 3 : 4, braco = 4 + b / 2;
    return [
      { uv: [0, 0], d: [8, 8, 8], em: [0, -12], capa: [32, 0] },
      { uv: [16, 16], d: [8, 12, 4], em: [0, -2], capa: antiga ? null : [16, 32] },
      { uv: [40, 16], d: [b, 12, 4], em: [-braco, -2], capa: antiga ? null : [40, 32] },
      { uv: antiga ? [40, 16] : [32, 48], d: [b, 12, 4], em: [braco, -2], capa: antiga ? null : [48, 48], espelho: antiga },
      { uv: [0, 16], d: [4, 12, 4], em: [-2, 10], capa: antiga ? null : [0, 32] },
      { uv: antiga ? [0, 16] : [16, 48], d: [4, 12, 4], em: [2, 10], capa: antiga ? null : [0, 48], espelho: antiga },
    ];
  }

  // sem skin: um boneco liso, com as cores do site
  const LISO = ['#c9b8a6', '#f4a273', '#f4a273', '#f4a273', '#4a4570', '#4a4570'];

  function caixa(el, [u, v], [w, h, d], em, S, skin, alturaTextura, cor, folga, espelho) {
    const cx = el('span', { class: 'mc-caixa' });
    cx.style.transform = `translate3d(${em[0] * S}px, ${em[1] * S}px, 0) scale3d(${(w + folga) / w}, ${(h + folga) / h}, ${(d + folga) / d})`;
    const faces = [
      // nome, x, y, largura, altura, giro, distância, sombra
      ['frente', u + d, v + d, w, h, '', d / 2, 1],
      ['costas', u + 2 * d + w, v + d, w, h, 'rotateY(180deg)', d / 2, 0.8],
      ['direita', u, v + d, d, h, 'rotateY(-90deg)', w / 2, 0.85],
      ['esquerda', u + d + w, v + d, d, h, 'rotateY(90deg)', w / 2, 0.85],
      ['topo', u + d, v, w, d, 'rotateX(90deg)', h / 2, 1.08],
      ['base', u + d + w, v, w, d, 'rotateX(-90deg)', h / 2, 0.65],
    ];
    for (const [nome, x, y, fw, fh, giro, z, luz] of faces) {
      const f = el('span', { class: `mc-face ${nome}` });
      Object.assign(f.style, {
        width: `${fw * S}px`,
        height: `${fh * S}px`,
        margin: `${(-fh * S) / 2}px 0 0 ${(-fw * S) / 2}px`,
        transform: `${giro} translateZ(${z * S}px)${espelho ? ' scaleX(-1)' : ''}`,
        filter: `brightness(${luz})`,
      });
      if (skin) Object.assign(f.style, { backgroundImage: `url("${skin}")`, backgroundSize: `${64 * S}px ${alturaTextura * S}px`, backgroundPosition: `${-x * S}px ${-y * S}px` });
      else f.style.backgroundColor = cor;
      cx.append(f);
    }
    return cx;
  }

  function boneco(el, p, S = 5) {
    const corpo = el('span', { class: `mc-corpo${calmo() ? ' parado' : ''}` });
    const montar = (skin, altura) => {
      corpo.replaceChildren();
      partes(skin && p.fino, altura === 32).forEach((q, i) => {
        corpo.append(caixa(el, q.uv, q.d, q.em, S, skin, altura, LISO[i], 0, q.espelho));
        // a segunda camada (cabelo, casaco) é um pouco maior que a caixa de baixo
        if (skin && q.capa) corpo.append(caixa(el, q.capa, q.d, q.em, S, skin, altura, null, i ? 0.5 : 1, false));
      });
    };
    montar(null, 64);
    if (p.skin) {
      const img = new Image();
      img.onload = () => montar(p.skin, img.naturalHeight === img.naturalWidth / 2 ? 32 : 64);
      img.src = p.skin;
    }
    const palco = el('div', { class: 'mc-palco', role: 'img', 'aria-label': `Personagem de ${p.nick} em 3D. Arraste para girar.` }, corpo);
    // arrastar para girar
    let de = null, angulo = -25;
    palco.onpointerdown = (e) => {
      de = e.clientX;
      corpo.classList.add('parado');
      palco.setPointerCapture(e.pointerId);
      corpo.style.transform = `rotateX(-8deg) rotateY(${angulo}deg)`;
    };
    palco.onpointermove = (e) => {
      if (de == null) return;
      angulo += (e.clientX - de) * 0.8;
      de = e.clientX;
      corpo.style.transform = `rotateX(-8deg) rotateY(${angulo}deg)`;
    };
    palco.onpointerup = palco.onpointercancel = () => (de = null);
    return palco;
  }

  // ícones do próprio jogo: nem todo item tem textura com o mesmo nome, então tenta algumas
  const TEXTURAS = 'https://assets.mcasset.cloud/26.4.1/assets/minecraft/textures';
  // o que o jogo desenha em 3D não tem textura de item: é montado com pedaços das texturas dele
  // (a mesma receita do cartão de conquista do bot). [textura, x, y, largura, altura, destinoX, destinoY, cor?]
  const pano = (padrao, cor) => [`entity/banner/${padrao}`, 1, 1, 20, 40, 0, 0, cor];
  const CINZA_CLARO = '#9d9d97', CINZA = '#474f52', PRETO = '#1d1d21';
  const MONTADOS = {
    crossbow: [['item/crossbow_standby', 0, 0, 16, 16, 0, 0]],
    chest: [['entity/chest/normal', 42, 33, 14, 10, 0, 5], ['entity/chest/normal', 42, 14, 14, 5, 0, 0], ['entity/chest/normal', 1, 1, 2, 4, 6, 3]],
    wither_skeleton_skull: [['entity/skeleton/wither_skeleton', 8, 8, 8, 8, 0, 0]],
    dragon_head: [['entity/enderdragon/dragon', 128, 46, 16, 16, 0, 0]],
    shield: [['entity/shield/shield_base_nopattern', 1, 1, 12, 22, 0, 0]],
    decorated_pot: [['entity/decorated_pot/decorated_pot_side', 4, 0, 8, 4, 3, 0], ['entity/decorated_pot/decorated_pot_side', 1, 0, 14, 16, 0, 4]],
    red_bed: [['block/red_bed_head_up', 0, 0, 16, 16, 0, 0], ['block/red_bed_foot_up', 0, 0, 16, 16, 0, 16]],
    dried_ghast: [['block/dried_ghast_hydration_0_north', 0, 0, 16, 16, 0, 0]],
    respawn_anchor: [['block/respawn_anchor_top', 0, 0, 16, 16, 0, 0]],
    white_banner: [
      ['entity/banner/banner_base', 1, 1, 20, 40, 0, 0], pano('base', '#f9fffe'), pano('rhombus', '#169c9c'), pano('stripe_bottom', CINZA_CLARO),
      pano('stripe_center', CINZA), pano('border', CINZA_CLARO), pano('stripe_middle', PRETO), pano('half_horizontal', CINZA_CLARO),
      pano('circle', CINZA_CLARO), pano('border', PRETO),
    ],
  };
  const carregar = (p) => new Promise((ok, erro) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = erro;
    img.src = `${TEXTURAS}/${p}.png`;
  });
  function montar(caixinha, pecas) {
    Promise.all(pecas.map((p) => carregar(p[0]))).then((imagens) => {
      const tela = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
      const pronta = tela(Math.max(...pecas.map((p) => p[5] + p[3])), Math.max(...pecas.map((p) => p[6] + p[4])));
      const g = pronta.getContext('2d');
      pecas.forEach(([, x, y, w, h, dx, dy, cor], i) => {
        const peca = tela(w, h);
        const q = peca.getContext('2d');
        q.drawImage(imagens[i], x, y, w, h, 0, 0, w, h);
        if (cor) {
          q.globalCompositeOperation = 'multiply';
          q.fillStyle = cor;
          q.fillRect(0, 0, w, h);
          q.globalCompositeOperation = 'destination-in';
          q.drawImage(imagens[i], x, y, w, h, 0, 0, w, h);
        }
        g.drawImage(peca, dx, dy);
      });
      caixinha.replaceChildren(pronta);
    }, () => {}); // sem a textura, fica a estrela
  }
  function icone(el, nome) {
    if (Object.hasOwn(MONTADOS, nome ?? '')) {
      const montada = el('span', { class: 'mc-icone', 'aria-hidden': 'true' }, '★');
      montar(montada, MONTADOS[nome]);
      return montada;
    }
    const caminhos = nome ? [`item/${nome}`, `block/${nome}`, `block/${nome}_front`, `block/${nome}_side`, `block/${nome}_top`, `item/${nome}_00`] : [];
    const caixinha = el('span', { class: 'mc-icone', 'aria-hidden': 'true' }, '★');
    const img = el('img', { alt: '', loading: 'lazy' });
    let i = 0;
    img.onload = () => caixinha.replaceChildren(img);
    img.onerror = () => ++i < caminhos.length && (img.src = `${TEXTURAS}/${caminhos[i]}.png`);
    if (caminhos.length) {
      img.loading = 'eager';
      img.src = `${TEXTURAS}/${caminhos[0]}.png`;
    }
    return caixinha;
  }
  const conquistas = (el, p) =>
    p.conquistas?.length
      ? el('ul', { class: 'mc-conquistas', 'aria-label': 'Últimas conquistas' }, p.conquistas.map((c) => el('li', { class: c.quadro, title: c.descricao }, icone(el, c.icone), el('span', {}, c.titulo))))
      : null;

  const n = (v) => v.toLocaleString('pt-BR');
  const distancia = (m) => (m < 1000 ? `${m} m` : `${(m / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`);
  // [chave, nome, ícone do jogo, como escrever]
  const TOPS = [
    ['minutos', 'Horas jogadas', 'clock_00', horas],
    ['blocos', 'Blocos minerados', 'iron_pickaxe', n],
    ['diamantes', 'Diamantes minerados', 'diamond', n],
    ['mobs', 'Mobs derrotados', 'iron_sword', n],
    ['distancia', 'Distância percorrida', 'leather_boots', distancia],
    ['vivo', 'Tempo sem morrer', 'totem_of_undying', horas],
    ['peixes', 'Peixes pescados', 'fishing_rod', n],
    ['animais', 'Animais criados', 'wheat', n],
    ['trocas', 'Trocas com aldeões', 'emerald', n],
    ['mortes', 'Mortes', 'bone', n],
  ];
  let escolhido = 'minutos'; // continua valendo quando a página se atualiza
  const cabeca = (p, lado = 48) => `https://mc-heads.net/avatar/${p.skin?.split('/').pop() || 'MHF_Steve'}/${lado}`;

  /** Os campeões de todas as categorias; tocar num cartão abre o pódio e a lista dela. */
  function classificacao(el, d, quem) {
    const caixa = el('section', { class: 'secao' });
    const ordem = (chave) => d.jogadores.filter((p) => (p[chave] ?? 0) > 0).sort((a, b) => b[chave] - a[chave] || a.nick.localeCompare(b.nick));
    const rosto = (p, lado) => el('img', { src: cabeca(p, lado * 2), alt: '', width: lado, height: lado, loading: 'lazy' });
    const desenhar = () => {
      const cartoes = el('div', { class: 'mc-campeoes', role: 'group', 'aria-label': 'Categorias' }, TOPS.map(([chave, nome, item, escrever]) => {
        const [p] = ordem(chave);
        const b = el('button', { type: 'button', 'aria-pressed': String(chave === escolhido) },
          el('span', { class: 'mc-titulo' }, icone(el, item), nome),
          p ? el('span', { class: 'mc-lider' }, rosto(p, 32), el('strong', {}, quem(p))) : el('span', { class: 'mc-lider' }, 'Ninguém ainda'),
          p ? el('span', { class: 'mc-valor' }, escrever(p[chave])) : null);
        b.onclick = () => {
          escolhido = chave;
          desenhar();
          caixa.querySelector('.mc-campeoes [aria-pressed="true"]').focus();
        };
        return b;
      }));
      const [chave, nome, , escrever] = TOPS.find((t) => t[0] === escolhido);
      const lista = ordem(chave);
      const podio = el('ol', { class: 'mc-podio' }, lista.slice(0, 3).map((p, i) => el('li', { class: `lugar${i + 1}` },
        rosto(p, i ? 56 : 80), el('strong', {}, quem(p)), el('span', { class: 'mc-horas' }, escrever(p[chave])), el('span', { class: 'mc-degrau' }, `${i + 1}º`))));
      const resto = lista.slice(3);
      caixa.replaceChildren(el('h2', {}, 'Ranking'), cartoes, el('h3', {}, nome),
        lista.length ? podio : el('p', { class: 'vazio' }, 'Ninguém pontuou ainda.'),
        resto.length
          ? el('ol', { class: 'mc-ranking', start: '4' }, resto.map((p) => el('li', {}, el('span', { class: 'mc-nome' }, rosto(p, 24), quem(p)), el('span', { class: 'mc-barra' }, el('span', { style: `width:${(100 * p[chave]) / lista[0][chave]}%` })), el('span', { class: 'mc-horas' }, escrever(p[chave])))))
          : '');
    };
    desenhar();
    return caixa;
  }

  function conteudo(el, d) {
    const fora = Date.now() - d.em > VELHO;
    const online = fora ? [] : d.jogadores.filter((p) => p.online);
    const quem = (p) => p.discord?.nome || p.nick;
    const vinculados = d.jogadores.filter((p) => p.discord);

    const agora = el('section', { class: 'secao' },
      el('h2', {}, fora ? 'Servidor sem sinal' : online.length === 0 ? 'Ninguém jogando agora' : online.length === 1 ? '1 pessoa jogando agora' : `${online.length} pessoas jogando agora`),
      el('p', { class: 'mc-nota' }, `${d.versao ? `Versão ${d.versao}. ` : ''}${d.max ? `Até ${d.max} pessoas. ` : ''}Atualizado às ${new Date(d.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}.`),
      online.length ? el('ul', { class: 'mc-agora' }, online.map((p) => el('li', {}, el('i', {}), quem(p), quem(p) !== p.nick ? el('small', {}, p.nick) : null))) : null);

    const personagens = vinculados.length
      ? el('section', { class: 'secao' }, el('h2', {}, 'Personagens'),
          el('ul', { class: 'mc-grade' }, vinculados.map((p) => el('li', { class: online.includes(p) ? 'ligado' : null },
            boneco(el, p),
            el('a', { href: `#/u/${p.discord.id}`, class: 'mc-quem' }, el('img', { class: 'avatar', src: p.discord.avatar, alt: '' }), el('span', {}, el('strong', {}, p.discord.nome), el('small', {}, p.nick))),
            el('span', { class: 'mc-horas' }, horas(p.minutos)),
            conquistas(el, p)))))
      : null;

    const ranking = classificacao(el, d, quem);
    return [agora, personagens, ranking].filter(Boolean);
  }

  window.telaMinecraft = ({ el, topo }) => {
    const saida = el('div', { 'aria-live': 'polite' }, el('p', { class: 'vazio' }, 'Carregando o servidor...'));
    let visto = null, apareceu = false;
    const buscar = async () => {
      if (saida.isConnected) apareceu = true;
      else if (apareceu) return clearInterval(relogio); // a página trocou
      try {
        const d = await ler();
        if (visto != null && d.em < Number(visto.split('|')[0])) return; // a reserva pode estar atrasada
        const marca = `${d.em}|${Date.now() - d.em > VELHO}`;
        if (marca !== visto) saida.replaceChildren(...conteudo(el, d));
        visto = marca;
      } catch {
        if (visto == null) saida.replaceChildren(el('p', { class: 'vazio' }, 'Ainda não há dados do servidor. Volte daqui a pouco.'));
      }
    };
    const relogio = setInterval(buscar, 75_000); // o GitHub aceita 60 consultas por hora de cada visitante
    buscar();
    return ['Minecraft', 'minecraft', topo('Minecraft', 'O Oasis Survival: quem está no servidor e quanto cada um já jogou.'), saida];
  };
})();
