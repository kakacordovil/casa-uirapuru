/**
 * Casa Uirapuru: marcações, área de inscritos e contacto.
 * Corre na tua conta Google (script.google.com). Instalação no README.
 * O fuso horário do projeto tem de ser Europe/Lisbon (está no appsscript.json).
 */
const CONFIG = {
  // false: só o teu próprio email consegue marcar, para testes.
  ABERTO: false,
  SITE: 'https://kakacordovil.github.io/casa-uirapuru/',
  CALENDARIO: 'primary',
  // Vazio: as mensagens vão para o email da conta que instala o script.
  EMAIL: '',
  // Texto que segue no email de confirmação, por exemplo o número MB WAY.
  PAGAMENTO: 'Envio-te as instruções de pagamento em resposta a este email.',
  CANCELAR_ATE_HORAS: 24,
  MAX_SESSOES_FUTURAS: 4,
  HORARIO: { dias: [1, 2, 3, 4, 5], inicio: 6, fim: 9, intervalo: 30, antecedenciaHoras: 12, semanas: 4 },
  // Só as sessões de marcação direta. Tem de coincidir com js/config.js.
  DIRETAS: {
    'nao-meditadores': { nome: 'Meditação para não meditadores', min: 30, preco: 20 },
    'somatica': { nome: 'Meditação somática', min: 45, preco: 35 }
  }
};

function doGet() { return responder({ ok: true, casa: 'uirapuru' }); }

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    const acoes = { horarios: horarios, marcar: marcar, entrar: entrar, reenviar: reenviar, cancelar: cancelar, contacto: contacto };
    if (!Object.prototype.hasOwnProperty.call(acoes, d.acao)) throw aviso('Pedido desconhecido.');
    if (d.site) return responder({ ok: true }); // campo escondido: só robôs o preenchem
    return responder(Object.assign({ ok: true }, acoes[d.acao](d)));
  } catch (erro) {
    if (!erro.paraPessoa) console.error(erro);
    return responder({ ok: false, erro: erro.paraPessoa ? erro.message : 'Algo falhou do nosso lado. Tenta outra vez daqui a pouco.' });
  }
}

/* ---------- Horas livres ---------- */

function horarios(d) {
  return { livres: calcularLivres(servicoDireto(d.servico), new Date()).map(function (x) { return x.toISOString(); }) };
}

function calcularLivres(servico, agora) {
  const H = CONFIG.HORARIO, fim = new Date(agora.getTime() + H.semanas * 7 * 864e5);
  const ocupado = Calendar.Freebusy.query({ timeMin: agora.toISOString(), timeMax: new Date(fim.getTime() + 864e5).toISOString(), items: [{ id: CONFIG.CALENDARIO }] });
  const cal = ocupado.calendars[CONFIG.CALENDARIO];
  if (!cal || (cal.errors && cal.errors.length)) throw new Error('Calendário inacessível: ' + JSON.stringify(cal));
  const blocos = (cal.busy || []).map(function (b) { return [new Date(b.start).getTime(), new Date(b.end).getTime()]; });
  const limite = agora.getTime() + H.antecedenciaHoras * 36e5, livres = [];
  for (let i = 0; i <= H.semanas * 7; i++) {
    const dia = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + i);
    if (H.dias.indexOf(dia.getDay()) < 0) continue;
    for (let m = H.inicio * 60; m + servico.min <= H.fim * 60; m += H.intervalo) {
      const ini = new Date(dia.getFullYear(), dia.getMonth(), dia.getDate(), 0, m), a = ini.getTime(), b = a + servico.min * 6e4;
      if (a < limite || a > fim.getTime()) continue;
      if (!blocos.some(function (x) { return a < x[1] && b > x[0]; })) livres.push(ini);
    }
  }
  return livres;
}

/* ---------- Marcar ---------- */

function marcar(d) {
  const servico = servicoDireto(d.servico), email = lerEmail(d.email), nome = lerNome(d.nome), inicio = new Date(d.inicio);
  if (isNaN(inicio)) throw aviso('Escolhe uma hora.');
  if (!CONFIG.ABERTO && email !== meuEmail().toLowerCase()) throw aviso('As marcações ainda não estão abertas.');
  limitar('marcar:' + email, 4, 21600); limitar('marcar:todos', 60, 21600);

  const cadeado = LockService.getScriptLock();
  if (!cadeado.tryLock(15000)) throw aviso('Há muita gente a marcar agora. Tenta outra vez daqui a pouco.');
  let evento;
  try {
    if (!calcularLivres(servico, new Date()).some(function (x) { return x.getTime() === inicio.getTime(); })) throw aviso('Essa hora acabou de ser ocupada. Escolhe outra, por favor.');
    if (sessoesDe(email).length >= CONFIG.MAX_SESSOES_FUTURAS) throw aviso('Já tens ' + CONFIG.MAX_SESSOES_FUTURAS + ' sessões marcadas com este email. Escreve-me se precisares de mais.');
    evento = Calendar.Events.insert({
      summary: 'Casa Uirapuru: ' + servico.nome,
      description: 'Áudio chamada. Entra com a câmara desligada.\nÁrea de inscritos: ' + CONFIG.SITE + '#inscritos',
      start: { dateTime: inicio.toISOString(), timeZone: 'Europe/Lisbon' },
      end: { dateTime: new Date(inicio.getTime() + servico.min * 6e4).toISOString(), timeZone: 'Europe/Lisbon' },
      attendees: [{ email: email, displayName: nome }],
      guestsCanInviteOthers: false,
      extendedProperties: { private: { casaEmail: email, casaServico: d.servico } },
      conferenceData: { createRequest: { requestId: Utilities.getUuid(), conferenceSolutionKey: { type: 'hangoutsMeet' } } }
    }, CONFIG.CALENDARIO, { conferenceDataVersion: 1, sendUpdates: 'all' });
  } finally { cadeado.releaseLock(); }

  const quando = Utilities.formatDate(inicio, 'Europe/Lisbon', "dd/MM/yyyy 'às' HH:mm");
  enviar(email, 'A tua sessão está marcada: ' + quando,
    'Olá, ' + nome + '!\n\n' + servico.nome + '\n' + quando + ' (hora de Portugal)\n' +
    'Valor: ' + (servico.preco === null ? 'a combinar' : servico.preco + ' €') + '\n' + CONFIG.PAGAMENTO + '\n\n' +
    'A ligação para a áudio chamada está na área de inscritos:\n' + CONFIG.SITE + '#inscritos\n' +
    'O teu código: ' + codigoDe(email, true) + '\n\nSe não foste tu que marcaste, responde a este email.\n\nAté já,\nKaá\nCasa Uirapuru');
  enviar(meuEmail(), 'Nova marcação: ' + nome + ', ' + quando, servico.nome + '\n' + quando + '\n' + nome + ' <' + email + '>\n' + (evento.htmlLink || ''), email);
  return {};
}

/* ---------- Área de inscritos ---------- */

function entrar(d) {
  const email = autenticar(d), agora = Date.now();
  return { sessoes: sessoesDe(email).map(function (ev) {
    const ini = new Date(ev.start.dateTime).getTime(), s = CONFIG.DIRETAS[ev.extendedProperties.private.casaServico];
    return { id: ev.id, nome: s ? s.nome : ev.summary, inicio: new Date(ini).toISOString(), link: ev.hangoutLink || '', podeCancelar: ini - agora > CONFIG.CANCELAR_ATE_HORAS * 36e5 };
  }) };
}

function cancelar(d) {
  const email = autenticar(d), ev = sessoesDe(email).filter(function (x) { return x.id === d.id; })[0];
  if (!ev) throw aviso('Não encontrei essa sessão.');
  if (new Date(ev.start.dateTime).getTime() - Date.now() <= CONFIG.CANCELAR_ATE_HORAS * 36e5) throw aviso('Faltam menos de ' + CONFIG.CANCELAR_ATE_HORAS + ' horas. Escreve-me para combinarmos.');
  Calendar.Events.remove(CONFIG.CALENDARIO, ev.id, { sendUpdates: 'all' });
  enviar(meuEmail(), 'Sessão cancelada: ' + email, ev.summary + '\n' + ev.start.dateTime, email);
  return {};
}

function reenviar(d) {
  const email = lerEmail(d.email); limitar('reenviar:' + email, 3, 3600); limitar('reenviar:todos', 40, 21600);
  const codigo = codigoDe(email, false);
  if (codigo) enviar(email, 'O teu código da Casa Uirapuru', 'O teu código: ' + codigo + '\n\nÁrea de inscritos: ' + CONFIG.SITE + '#inscritos\n\nKaá\nCasa Uirapuru');
  return {}; // a resposta é igual, exista ou não o email
}

function autenticar(d) {
  const email = lerEmail(d.email), certo = codigoDe(email, false), dado = String(d.codigo || '').trim().toUpperCase();
  const chave = 'falhas:' + email;
  if (contagem(chave) >= 8) throw aviso('Demasiadas tentativas. Espera 15 minutos e tenta outra vez.');
  if (!certo || dado !== certo) { somar(chave, 900); throw aviso('O email e o código não coincidem. Confirma o código no email de confirmação.'); }
  return email;
}

function sessoesDe(email) {
  return (Calendar.Events.list(CONFIG.CALENDARIO, {
    privateExtendedProperty: 'casaEmail=' + email, timeMin: new Date().toISOString(), singleEvents: true, orderBy: 'startTime', maxResults: 50
  }).items || []).filter(function (ev) { return ev.status !== 'cancelled' && ev.start && ev.start.dateTime; });
}

// Um código por pessoa. Só é mostrado por email, por isso quem o tem é dono do email.
function codigoDe(email, criar) {
  const guarda = PropertiesService.getScriptProperties(), chave = 'codigo:' + resumo(email);
  let codigo = guarda.getProperty(chave);
  if (!codigo && criar) {
    const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    codigo = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid()).slice(0, 8).map(function (b) { return letras[(b + 256) % 32]; }).join('');
    guarda.setProperty(chave, codigo);
  }
  return codigo;
}

/* ---------- Contacto ---------- */

function contacto(d) {
  const email = lerEmail(d.email), nome = lerNome(d.nome), texto = String(d.mensagem || '').trim().slice(0, 2000);
  const assunto = ['+ informações', 'Solicitação', 'Outros'].indexOf(d.assunto) < 0 ? 'Outros' : d.assunto;
  if (!texto) throw aviso('Escreve a tua mensagem.');
  limitar('contacto:' + email, 5, 3600); limitar('contacto:todos', 60, 21600);
  const sessao = String(d.sessao || '').replace(/[^a-z-]/g, '').slice(0, 40);
  enviar(meuEmail(), '[' + assunto + '] ' + nome, (sessao ? 'Sessão: ' + sessao + '\n\n' : '') + texto + '\n\n' + nome + ' <' + email + '>', email);
  return {};
}

/* ---------- Utilitários ---------- */

function servicoDireto(id) {
  if (!Object.prototype.hasOwnProperty.call(CONFIG.DIRETAS, id)) throw aviso('Essa sessão combina-se por mensagem.');
  return CONFIG.DIRETAS[id];
}
function lerEmail(v) {
  const e = String(v || '').trim().toLowerCase();
  if (e.length > 120 || !/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(e)) throw aviso('Confirma o teu email.');
  return e;
}
function lerNome(v) {
  // Só letras, espaços, hífen e apóstrofo: impede ligações e anúncios nos emails
  const n = String(v || '').replace(/[^\p{L}\p{M} '’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!n) throw aviso('Escreve o teu nome.');
  return n;
}
function contagem(chave) { return Number(CacheService.getScriptCache().get(resumo(chave))) || 0; }
function somar(chave, segundos) { CacheService.getScriptCache().put(resumo(chave), String(contagem(chave) + 1), segundos); }
function limitar(chave, max, segundos) {
  if (contagem(chave) >= max) throw aviso('Recebemos muitos pedidos. Tenta outra vez mais tarde.');
  somar(chave, segundos);
}
function resumo(t) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, t, Utilities.Charset.UTF_8)); }
function meuEmail() { return CONFIG.EMAIL || Session.getEffectiveUser().getEmail(); }
function enviar(para, assunto, texto, responderA) {
  const o = { name: 'Casa Uirapuru' }; o.replyTo = responderA || meuEmail();
  MailApp.sendEmail(para, assunto, texto, o);
}
function aviso(texto) { const e = new Error(texto); e.paraPessoa = true; return e; }
function responder(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/** Corre esta função uma vez no editor: pede as autorizações e mostra as horas livres. */
function experimentar() {
  console.log(meuEmail());
  console.log(calcularLivres(CONFIG.DIRETAS['nao-meditadores'], new Date()).slice(0, 6).map(String).join('\n'));
}
