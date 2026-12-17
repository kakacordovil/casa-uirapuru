/* O minuto: um sonograma da floresta que se cala para ouvir o uirapuru.
   O som é sintetizado aqui, inspirado no canto; não é uma gravação. */
{
  const DUR = 60;
  const tela = document.getElementById("floresta"), botao = document.getElementById("ouvir"), guia = document.getElementById("guia");
  const inicial = guia.textContent;
  const FALAS = [
    [0, "Fica como estás. Não tens de esvaziar a cabeça."],
    [9, "Há barulho lá fora, e talvez cá dentro. Deixa estar."],
    [19, "Agora procura um só som."],
    [30, "Se te distraíste, repara nisso e volta ao canto."],
    [42, "Deixa o ar sair devagar."],
    [52, "Só mais um bocadinho."]
  ];
  // Frases do canto: [início, [[duração, frequência inicial, frequência final], ...]]
  const A = [[.5, 1480, 1480], [.28, 2217, 2300], [.75, 1760, 1720]];
  const B = [[.3, 2637, 2490], [.55, 1661, 1661], [.28, 2217, 2217], [.9, 1480, 1400]];
  const C = [[.4, 1760, 1980], [.4, 2960, 2960], [.95, 1975, 1900]];
  const FRASES = [[12.5, A], [18.5, B], [23.5, A], [28, C], [33, B], [38, A], [42.5, C], [47, B], [52, A], [55.5, C]];
  const NOTAS = FRASES.flatMap(([t, f]) => { let x = t; return f.map(([d, a, b]) => { const n = { t: x, d, a, b }; x += d + .16; return n; }); });
  const ruido = t => Math.max(.03, 1 - Math.max(0, t - 8) / 30) ** 1.5;

  // Sempre o mesmo desenho
  let s = 7; const ale = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const MARCAS = [];
  for (let i = 0; i < 2600; i++) {
    const t = ale() * (DUR + 12) - 6, k = ale();
    if (ale() > ruido(t)) continue;
    MARCAS.push(k < .45 ? { c: "chuva", t, y: .5 + ale() * .48, h: .04 + ale() * .13 } :
      k < .8 ? { c: "grilo", t, y: [.1, .16, .34][Math.floor(ale() * 3)] + ale() * .02, n: 3 + Math.floor(ale() * 5) } :
      { c: "sapo", t, y: .58 + ale() * .34, r: .03 + ale() * .04 });
  }

  const ctx = tela.getContext("2d"), folha = document.createElement("canvas");
  let L, H, px, dpr, pos = null;
  const yDe = f => H * (.84 - Math.log2(f / 1300) * .58);

  function pintar() {
    dpr = Math.min(devicePixelRatio || 1, 2); L = tela.clientWidth; H = tela.clientHeight; if (!L) return;
    px = L < 700 ? 34 : 46;
    tela.width = L * dpr; tela.height = H * dpr;
    folha.width = (DUR + 12) * px * dpr; folha.height = H * dpr;
    const c = folha.getContext("2d"); c.scale(dpr, dpr); c.translate(6 * px, 0); c.lineCap = "round";
    c.strokeStyle = "#123B2C"; c.lineWidth = 1.3;
    for (const m of MARCAS) {
      const x = m.t * px, y = m.y * H; c.globalAlpha = .75; c.beginPath();
      if (m.c === "chuva") { c.moveTo(x, y); c.lineTo(x, Math.min(H, y + m.h * H)); }
      else if (m.c === "grilo") for (let i = 0; i < m.n; i++) { c.moveTo(x + i * 5, y - 4); c.lineTo(x + i * 5, y + 4); }
      else c.arc(x, y, m.r * H, Math.PI * 1.1, Math.PI * 1.9);
      c.stroke();
    }
    for (const n of NOTAS) {
      const x = n.t * px, w = n.d * px, a = yDe(n.a), b = yDe(n.b);
      c.globalAlpha = 1; c.strokeStyle = "#C21C58"; c.lineWidth = 6;
      c.beginPath(); c.moveTo(x, a); c.bezierCurveTo(x + w * .35, a - 5, x + w * .65, b - 5, x + w, b); c.stroke();
    }
    quadro();
  }
  function quadro() {
    const t = pos ?? 0;
    // Parado: mostra a passagem do ruído para o canto. A tocar: acompanha o minuto.
    const esquerda = pos === null ? (L < 700 ? 12 : 8.5) : t - L * .38 / px;
    const x0 = Math.max(-6, Math.min(DUR + 6 - L / px, esquerda));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, L, H);
    ctx.drawImage(folha, -(x0 + 6) * px, 0, (DUR + 12) * px, H);
    if (pos !== null) {
      const x = (t - x0) * px;
      ctx.fillStyle = "#DCEBDCB8"; ctx.fillRect(x, 0, L - x, H);
      ctx.fillStyle = "#123B2C"; ctx.fillRect(x - .75, 0, 1.5, H);
    }
  }

  let audio, comeco, quadroId, fala;
  function ligarSom() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const a = new AC(), t0 = a.currentTime + .15, geral = a.createGain();
    geral.gain.value = .8; geral.connect(a.destination);
    // Chuva: ruído filtrado que se vai calando
    const buf = a.createBuffer(1, a.sampleRate * 4, a.sampleRate), d = buf.getChannelData(0); let u = 0;
    for (let i = 0; i < d.length; i++) { u = u * .96 + (Math.random() * 2 - 1) * .04; d[i] = u * 5; }
    const r = a.createBufferSource(), f = a.createBiquadFilter(), gr = a.createGain();
    r.buffer = buf; r.loop = true; f.type = "lowpass"; f.frequency.value = 2400; r.connect(f).connect(gr).connect(geral);
    // Grilos: dois tons agudos a pulsar
    const gg = a.createGain(); gg.connect(geral);
    for (const [fr, ritmo] of [[4150, 13], [4720, 9]]) {
      const o = a.createOscillator(), g = a.createGain(), l = a.createOscillator(), lg = a.createGain();
      o.frequency.value = fr; g.gain.value = .5; l.type = "square"; l.frequency.value = ritmo; lg.gain.value = .5;
      l.connect(lg).connect(g.gain); o.connect(g).connect(gg); o.start(t0); l.start(t0); o.stop(t0 + DUR); l.stop(t0 + DUR);
    }
    gr.gain.setValueAtTime(0, t0); gg.gain.setValueAtTime(0, t0);
    for (let t = 1; t <= DUR; t++) {
      const v = ruido(t) * Math.min(1, t / 3) * Math.min(1, (DUR - t) / 4);
      gr.gain.linearRampToValueAtTime(v * .32, t0 + t); gg.gain.linearRampToValueAtTime(v * .014, t0 + t);
    }
    r.start(t0); r.stop(t0 + DUR);
    // Canto, com um eco curto de mata
    const canto = a.createGain(), eco = a.createDelay(1), volta = a.createGain(), molhado = a.createGain();
    eco.delayTime.value = .23; volta.gain.value = .42; molhado.gain.value = .3;
    canto.connect(geral); canto.connect(eco); eco.connect(volta).connect(eco); eco.connect(molhado).connect(geral);
    for (const n of NOTAS) for (const [mult, vol] of [[1, .13], [2, .012]]) {
      const o = a.createOscillator(), g = a.createGain(), i = t0 + n.t;
      o.frequency.setValueAtTime(n.a * mult, i); o.frequency.linearRampToValueAtTime(n.b * mult, i + n.d);
      g.gain.setValueAtTime(0, i); g.gain.linearRampToValueAtTime(vol, i + .05);
      g.gain.setValueAtTime(vol, i + n.d * .6); g.gain.linearRampToValueAtTime(0, i + n.d);
      o.connect(g).connect(canto); o.start(i); o.stop(i + n.d + .02);
    }
    a.t0 = t0; a.resume?.(); return a;
  }
  function parar(fim) {
    cancelAnimationFrame(quadroId); audio?.close?.(); audio = null; comeco = null; pos = null;
    botao.textContent = fim ? "Ouvir outra vez" : "Ouvir um minuto"; guia.textContent = fim ? "Foi um minuto. Já meditaste." : inicial; quadro();
  }
  function andar() {
    if (comeco === null) return;
    const t = Math.max(0, (performance.now() - comeco) / 1000); if (t >= DUR) return parar(true);
    pos = t; const f = FALAS.findLast(([i]) => t >= i)[1];
    if (f !== fala) guia.textContent = fala = f;
    quadro(); quadroId = requestAnimationFrame(andar);
  }
  comeco = null;
  botao.addEventListener("click", () => {
    if (comeco !== null) return parar(false);
    fala = ""; try { audio = ligarSom(); } catch { audio = null; }
    comeco = performance.now() + 150; pos = 0; botao.textContent = "Parar"; andar();
  });
  addEventListener("hashchange", () => { if (comeco !== null && !tela.clientWidth) parar(false); });
  const olhar = new ResizeObserver(() => { if (tela.clientWidth !== L || tela.clientHeight !== H) pintar(); }); olhar.observe(tela);
  pintar();
}
