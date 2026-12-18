{
  const C = window.CASA, $ = id => document.getElementById(id);
  const DEMO = !C.api && (window.CASA_DEMO || ["localhost", "127.0.0.1"].includes(location.hostname) || location.protocol === "file:");
  const ABERTO = !!C.api || DEMO, MARCAR = DEMO || (ABERTO && (C.aberto || new URLSearchParams(location.search).has("teste"))), TZ = "Europe/Lisbon";
  const el = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };
  const fmt = (d, o, tz = TZ) => new Intl.DateTimeFormat("pt-PT", { timeZone: tz, ...o }).format(d);
  const hora = (d, tz) => fmt(d, { hour: "2-digit", minute: "2-digit" }, tz);
  const diaLongo = d => fmt(d, { weekday: "long", day: "numeric", month: "long" });
  const chaveDia = d => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
  const servico = id => C.servicos.find(s => s.id === id);
  const valor = s => s.preco === null ? "a combinar" : s.preco + " €";

  /* ---------- Ligação ao Google (ou demonstração) ---------- */
  async function pedir(dados) {
    if (DEMO) return demonstracao(dados);
    const r = await fetch(C.api, { method: "POST", body: JSON.stringify(dados) }); // text/plain: evita o preflight
    const j = await r.json(); if (!j.ok) throw Object.assign(new Error(j.erro), { paraPessoa: true }); return j;
  }
  // Data em hora de Portugal -> instante real, com hora de verão incluída
  function lisboa(chave, minutos) {
    const base = new Date(`${chave}T00:00:00Z`).getTime() + minutos * 6e4;
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(base).map(x => [x.type, x.value]));
    return new Date(base - (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - base));
  }
  let demoSessoes = null;
  async function demonstracao(d) {
    await new Promise(r => setTimeout(r, 350));
    const H = C.horario, livres = [];
    for (let i = 0; i < H.semanas * 7; i++) {
      const chave = chaveDia(new Date(Date.now() + i * 864e5));
      if (!H.dias.includes(new Date(chave + "T12:00Z").getUTCDay())) continue;
      for (let m = H.inicio * 60; m + (servico(d.servico)?.min ?? 30) <= H.fim * 60; m += H.intervalo) {
        const q = lisboa(chave, m);
        if (q - Date.now() > H.antecedenciaHoras * 36e5 && (i * 7 + m / 30) % 5) livres.push(q.toISOString());
      }
    }
    if (d.acao === "horarios") return { livres };
    if (d.acao === "marcar") { (demoSessoes ??= []).push({ id: String(Math.random()), nome: servico(d.servico).nome, inicio: d.inicio, link: "", podeCancelar: true }); return {}; }
    if (d.acao === "entrar") return { sessoes: demoSessoes ??= [{ id: "1", nome: servico("nao-meditadores").nome, inicio: livres[3], link: "", podeCancelar: true }] };
    if (d.acao === "cancelar") demoSessoes = demoSessoes.filter(s => s.id !== d.id);
    return {};
  }
  const falha = e => e.paraPessoa ? e.message : "Não foi possível ligar ao calendário. Verifica a internet e tenta outra vez.";

  document.querySelectorAll("[data-demo]").forEach(e => e.hidden = !DEMO);
  $("ir-alternativa").href = $("contacto-alternativa").href = C.alternativa;
  $("contacto-fechado").hidden = ABERTO; $("contacto-campos").hidden = !ABERTO;

  /* ---------- Vistas: site, área de inscritos, privacidade ---------- */
  function mostrar() {
    const h = location.hash.slice(1), v = ["inscritos", "privacidade"].includes(h) ? h : "site";
    const mudou = $("vista-" + v).hidden;
    for (const x of ["site", "inscritos", "privacidade"]) $("vista-" + x).hidden = x !== v;
    if (v !== "site") { scrollTo({ top: 0, behavior: "instant" }); if (mudou) $("t-" + v).focus({ preventScroll: true }); }
    else if (mudou && h) $(h)?.scrollIntoView({ behavior: "instant" });
    if (v === "inscritos") retomar();
  }
  addEventListener("hashchange", mostrar);

  /* ---------- Validação ---------- */
  function validar(campos) {
    let mau = null;
    for (const c of campos) { const ok = c.type === "checkbox" ? c.checked : c.value.trim() && c.checkValidity(); c.setAttribute("aria-invalid", !ok); if (!ok) mau ??= c; }
    mau?.focus(); return !mau ? "" : mau.type === "checkbox" ? "Falta confirmares que leste a política de privacidade." :
      mau.type === "email" ? "Escreve um email completo, por exemplo ana@exemplo.pt." : "Falta preencher: " + mau.labels[0].textContent.toLowerCase() + ".";
  }

  /* ---------- Marcar ---------- */
  let livres = [], escolhido = null, dia = null, pedidoN = 0;
  for (const s of C.servicos) {
    const i = el("input", { type: "radio", name: "servico", value: s.id, id: "s-" + s.id });
    $("lista-servicos").append(el("label", { className: "servico", htmlFor: i.id }, i, el("span", { textContent: s.nome }),
      el("small", { textContent: `${s.duracao ?? s.min + " minutos"}, ${s.marcacao === "direta" ? "escolhes a hora" : "por mensagem"}` }), el("b", { textContent: valor(s) })));
    $("c-sessao").append(el("option", { value: s.id, textContent: s.nome }));
    i.addEventListener("change", () => escolherServico(s.id));
  }
  async function escolherServico(id) {
    const s = servico(id), direta = s.marcacao === "direta", n = ++pedidoN;
    $("s-" + id).checked = true; escolhido = dia = null; $("m-mensagem").textContent = "";
    $("form-marcar").hidden = false; $("marcado").hidden = true;
    $("passo-pedido").hidden = direta; $("ir-pedido").dataset.pedido = id;
    $("passo-fechado").hidden = !direta || MARCAR; $("passo-hora").hidden = $("passo-dados").hidden = $("caixa-horas").hidden = true;
    if (!direta || !MARCAR) return;
    $("m-mensagem").textContent = "A ver as horas livres…";
    try {
      const r = await pedir({ acao: "horarios", servico: id }); if (n !== pedidoN) return;
      livres = r.livres.map(x => new Date(x)); $("m-mensagem").textContent = livres.length ? "" : "Não há horas livres nas próximas semanas. Escreve-me e encontramos uma.";
      $("passo-hora").hidden = !livres.length; desenharDias();
    } catch (e) { if (n === pedidoN) $("m-mensagem").textContent = falha(e); }
  }
  function opcao(texto, sub, ativo, aoClicar) {
    const b = el("button", { type: "button", className: "opcao", onclick: aoClicar }, texto); if (sub) b.append(el("small", { textContent: sub }));
    b.setAttribute("aria-pressed", ativo); return b;
  }
  let todos = false;
  function desenharDias() {
    const dias = [...new Map(livres.map(d => [chaveDia(d), d]))];
    $("dias").replaceChildren(...dias.slice(0, todos ? 99 : 10).map(([k, d]) => {
      const b = opcao(fmt(d, { weekday: "long" }).slice(0, 3), fmt(d, { day: "numeric", month: "numeric" }), k === dia, () => { dia = k; escolhido = null; $("passo-dados").hidden = true; desenharDias(); desenharHoras(); });
      b.setAttribute("aria-label", diaLongo(d)); return b;
    }));
    if (!todos && dias.length > 10) { const m = el("button", { type: "button", className: "ligacao", textContent: "Ver mais dias", onclick: () => { todos = true; desenharDias(); } }); m.style.gridColumn = "1/-1"; m.style.justifySelf = "start"; $("dias").append(m); }
  }
  function desenharHoras() {
    const doDia = livres.filter(d => chaveDia(d) === dia), meu = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const outro = doDia[0] && hora(doDia[0]) !== hora(doDia[0], meu);
    $("caixa-horas").hidden = false; $("legenda-horas").textContent = "A que horas, " + diaLongo(doDia[0]) + "?";
    $("horas").replaceChildren(...doDia.map(d => opcao(hora(d), outro ? hora(d, meu) + " aí" : "", escolhido && +d === +escolhido, () => { escolhido = d; $("passo-dados").hidden = false; desenharHoras(); })));
    $("fuso").textContent = outro ? "A hora grande é a de Portugal. A pequena é a do teu dispositivo." : "Hora de Portugal.";
  }
  $("form-marcar").addEventListener("submit", async ev => {
    ev.preventDefault(); if (!escolhido) return;
    const erro = validar([$("m-nome"), $("m-email"), $("m-aceito")]); $("m-mensagem").textContent = erro; if (erro) return;
    const id = document.querySelector("[name=servico]:checked").value, b = $("confirmar"); b.disabled = true; b.textContent = "A marcar…";
    try {
      await pedir({ acao: "marcar", servico: id, inicio: escolhido.toISOString(), nome: $("m-nome").value.trim(), email: $("m-email").value.trim(), site: $("m-site").value });
      $("marcado-texto").textContent = `${servico(id).nome}, ${diaLongo(escolhido)}, às ${hora(escolhido)} (hora de Portugal). ` + (DEMO ? "No site ligado, o código de acesso segue por email." : `Enviei o teu código de acesso para ${$("m-email").value.trim()}. Se não o vires, espreita o spam.`);
      $("form-marcar").hidden = true; $("marcado").hidden = false; $("marcado").focus(); $("form-marcar").reset();
    } catch (e) {
      if (e.paraPessoa) await escolherServico(id); // a hora pode ter sido ocupada entretanto
      $("m-mensagem").textContent = falha(e);
    } finally { b.disabled = false; b.textContent = "Marcar sessão"; }
  });
  $("outra").addEventListener("click", () => { $("marcado").hidden = true; $("form-marcar").hidden = false; $("passo-hora").hidden = $("passo-dados").hidden = true; });

  /* ---------- Contacto ---------- */
  function assunto() {
    const p = $("a-pedido").checked; $("caixa-sessao").hidden = !p;
    $("l-mensagem").textContent = p ? "Que dias e horas te dão jeito?" : "Mensagem";
  }
  document.querySelectorAll("[name=assunto]").forEach(r => r.addEventListener("change", assunto));
  document.addEventListener("click", ev => {
    const a = ev.target.closest("[data-servico],[data-pedido]"); if (!a) return;
    if (a.dataset.servico) escolherServico(a.dataset.servico);
    else { $("a-pedido").checked = true; $("c-sessao").value = a.dataset.pedido; assunto(); }
  });
  $("form-contacto").addEventListener("submit", async ev => {
    ev.preventDefault(); if (!ABERTO) return;
    const erro = validar([$("c-nome"), $("c-email"), $("c-mensagem")]); $("c-estado").textContent = erro; if (erro) return;
    const b = ev.submitter ?? ev.target.querySelector("[type=submit]"); b.disabled = true; $("c-estado").textContent = "A enviar…";
    const as = document.querySelector("[name=assunto]:checked").value;
    try {
      await pedir({ acao: "contacto", assunto: as, sessao: as === "Solicitação" ? $("c-sessao").value : "", nome: $("c-nome").value.trim(), email: $("c-email").value.trim(), mensagem: $("c-mensagem").value.trim(), site: $("c-site").value });
      ev.target.reset(); assunto(); $("c-estado").textContent = DEMO ? "É isto que a pessoa vê depois de enviar: “Mensagem enviada. Respondo para o teu email.”" : "Mensagem enviada. Respondo para o teu email.";
    } catch (e) { $("c-estado").textContent = e.paraPessoa ? e.message : "A mensagem não seguiu. Verifica a internet e tenta outra vez."; }
    b.disabled = false;
  });

  /* ---------- Área de inscritos ---------- */
  const guarda = { ler() { try { return JSON.parse(sessionStorage.getItem("casa")); } catch { return null; } }, por(v) { try { v ? sessionStorage.setItem("casa", JSON.stringify(v)) : sessionStorage.removeItem("casa"); } catch { } } };
  let acesso = guarda.ler();
  async function retomar() { if (acesso && ABERTO) try { mostrarSessoes((await pedir({ acao: "entrar", ...acesso })).sessoes); } catch { sair(); } }
  function sair() { acesso = null; guarda.por(null); $("sessoes").hidden = true; $("form-entrar").hidden = false; $("lista-sessoes").replaceChildren(); $("e-mensagem").textContent = ""; }
  function mostrarSessoes(lista) {
    $("form-entrar").hidden = true; $("sessoes").hidden = false; $("dica-sessao").hidden = !lista.length;
    $("lista-sessoes").replaceChildren(...(lista.length ? lista.map(s => {
      const d = new Date(s.inicio), acoes = el("div", { className: "acoes" });
      if (/^https:\/\/meet\.google\.com\//.test(s.link)) acoes.append(el("a", { className: "botao", href: s.link, textContent: "Entrar na áudio chamada" }));
      else acoes.append(DEMO ? el("button", { type: "button", className: "botao", textContent: "Entrar na áudio chamada", onclick: () => $("e-mensagem").textContent = "No site ligado, este botão abre a áudio chamada no Google Meet." }) : el("span", { textContent: "A ligação aparece aqui em breve." }));
      if (s.podeCancelar) acoes.append(botaoCancelar(s));
      return el("li", {}, el("h2", { textContent: s.nome }), el("p", { textContent: `${diaLongo(d)}, às ${hora(d)} (hora de Portugal)` }), acoes);
    }) : [el("li", { textContent: "Não tens sessões marcadas. Quando marcares, a ligação para a chamada aparece aqui." })]));
  }
  function botaoCancelar(s) {
    const b = el("button", { type: "button", className: "ligacao", textContent: "Cancelar sessão" }); let certo = false;
    b.onclick = async () => {
      if (!certo) { certo = true; b.textContent = "Confirmar cancelamento"; return; }
      b.disabled = true;
      try { await pedir({ acao: "cancelar", id: s.id, ...acesso }); await retomar(); $("e-mensagem").textContent = "Sessão cancelada."; }
      catch (e) { $("e-mensagem").textContent = falha(e); b.disabled = false; }
    };
    return b;
  }
  $("form-entrar").addEventListener("submit", async ev => {
    ev.preventDefault();
    if (!ABERTO) { $("e-mensagem").textContent = "A área de inscritos abre quando as marcações abrirem."; return; }
    const erro = validar([$("e-email"), $("e-codigo")]); $("e-mensagem").textContent = erro; if (erro) return;
    const a = { email: $("e-email").value.trim(), codigo: $("e-codigo").value.trim().toUpperCase() }; $("e-mensagem").textContent = "A entrar…";
    try { const r = await pedir({ acao: "entrar", ...a }); acesso = a; guarda.por(a); $("e-mensagem").textContent = ""; $("e-codigo").value = ""; mostrarSessoes(r.sessoes); }
    catch (e) { $("e-mensagem").textContent = falha(e); }
  });
  $("reenviar").addEventListener("click", async () => {
    if (!ABERTO) return; const erro = validar([$("e-email")]); $("e-mensagem").textContent = erro; if (erro) return;
    try { await pedir({ acao: "reenviar", email: $("e-email").value.trim() }); $("e-mensagem").textContent = DEMO ? "No site ligado, o código segue por email." : "Se houver sessões com este email, o código segue dentro de momentos."; }
    catch (e) { $("e-mensagem").textContent = falha(e); }
  });
  $("sair").addEventListener("click", sair);

  mostrar();
}
