// node testes/testar.js : corre Codigo.gs com um Google simulado
process.env.TZ = "Europe/Lisbon";
const fs = require("fs"), vm = require("vm"), crypto = require("crypto"), assert = require("assert"), path = require("path");
const ler = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
let eventos = [], mails = [], cache = {}, props = {}, ocupado = [];
const g = {
  console: { log() {}, error: e => { throw e; } }, Date,
  Calendar: {
    Freebusy: { query: () => ({ calendars: { primary: { busy: [...ocupado, ...eventos.map(e => ({ start: e.start.dateTime, end: e.end.dateTime }))] } } }) },
    Events: {
      insert: (e, c, o) => { assert.equal(o.conferenceDataVersion, 1); e.id = "ev" + eventos.length + Math.random(); e.hangoutLink = "https://meet.google.com/abc-defg-hij"; eventos.push(e); return e; },
      list: (c, o) => ({ items: eventos.filter(e => "casaEmail=" + e.extendedProperties.private.casaEmail === o.privateExtendedProperty) }),
      remove: (c, id) => { eventos = eventos.filter(e => e.id !== id); }
    }
  },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  CacheService: { getScriptCache: () => ({ get: k => cache[k] ?? null, put: (k, v) => { cache[k] = v; } }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = v; } }) },
  Session: { getEffectiveUser: () => ({ getEmail: () => "dona@casa.pt" }) },
  MailApp: { sendEmail: (para, assunto, texto) => mails.push({ para, assunto, texto }) },
  ContentService: { MimeType: {}, createTextOutput: t => ({ setMimeType: () => t }) },
  Utilities: { DigestAlgorithm: {}, Charset: {}, getUuid: () => crypto.randomUUID(), formatDate: d => d.toISOString(), base64EncodeWebSafe: b => Buffer.from(b).toString("base64url"), computeDigest: (a, t) => [...new Int8Array(crypto.createHash("sha256").update(t).digest())] }
};
vm.createContext(g); vm.runInContext(ler("google/Codigo.gs") + ";globalThis.CONFIG=CONFIG;globalThis.calcularLivres=calcularLivres", g);
const post = d => JSON.parse(g.doPost({ postData: { contents: JSON.stringify(d) } }));

// Configuração igual nos dois lados
const w = { window: {} }; vm.runInNewContext(ler("js/config.js"), w); const casa = JSON.parse(JSON.stringify(w.window.CASA)), gs = JSON.parse(JSON.stringify(g.CONFIG));
assert.equal(casa.aberto, gs.ABERTO, "aberto diferente entre config.js e Codigo.gs");
assert.deepEqual(casa.horario, gs.HORARIO, "horário diferente entre config.js e Codigo.gs");
assert.deepEqual(Object.fromEntries(casa.servicos.filter(s => s.marcacao === "direta").map(({ id, nome, min, preco }) => [id, { nome, min, preco }])), gs.DIRETAS, "serviços diferentes entre config.js e Codigo.gs");

// Horas: segunda a sexta, 6h às 9h, também na mudança de hora
for (const agora of ["2026-12-17T15:00Z", "2027-03-22T10:00Z", "2026-10-19T10:00Z"]) {
  const l = g.calcularLivres(gs.DIRETAS.somatica, new Date(agora)); assert(l.length >= 90);
  for (const d of l) { const h = d.getHours() + d.getMinutes() / 60; assert(h >= 6 && h + .75 <= 9 && d.getDay() >= 1 && d.getDay() <= 5, String(d)); }
}
const livres = post({ acao: "horarios", servico: "nao-meditadores" }).livres, hora = livres.at(-1);
const m = { acao: "marcar", servico: "nao-meditadores", inicio: hora, nome: "Ana http://spam.com", email: "Ana@Exemplo.pt" };
g.CONFIG.ABERTO = false; assert.match(post(m).erro, /abertas/); g.CONFIG.ABERTO = true;
assert.equal(post(m).ok, true); assert.equal(eventos.length, 1);
assert(!mails[0].texto.includes("http://spam"), "nome limpo");
assert.equal(post({ ...m, email: "rui@exemplo.pt" }).ok, false, "não marca duas vezes a mesma hora");
assert.equal(post({ ...m, inicio: new Date(new Date(hora) - 12 * 36e5).toISOString() }).ok, false, "só dentro do horário");
assert.equal(post({ ...m, servico: "reiki-primeira" }).ok, false); assert.equal(post({ acao: "constructor" }).ok, false);
const codigo = mails[0].texto.match(/código: (\w{8})/)[1];
const s = post({ acao: "entrar", email: "ana@exemplo.pt", codigo }); assert.equal(s.sessoes.length, 1); assert(s.sessoes[0].link && s.sessoes[0].podeCancelar);
assert.equal(post({ acao: "cancelar", email: "ana@exemplo.pt", codigo, id: s.sessoes[0].id }).ok, true); assert.equal(eventos.length, 0);
for (let i = 0; i < 8; i++) assert.equal(post({ acao: "entrar", email: "ana@exemplo.pt", codigo: "ERRADO" }).ok, false);
assert.match(post({ acao: "entrar", email: "ana@exemplo.pt", codigo }).erro, /tentativas/);
const antes = mails.length; assert.equal(post({ acao: "reenviar", email: "ninguem@exemplo.pt" }).ok, true); assert.equal(mails.length, antes);
assert.equal(post({ acao: "contacto", assunto: "Solicitação", sessao: "radiestesia", nome: "Rui", email: "rui@exemplo.pt", mensagem: "Olá" }).ok, true); assert.equal(mails.at(-1).para, "dona@casa.pt");
assert.equal(post({ acao: "contacto", site: "x" }).ok, true); assert.equal(mails.length, antes + 1, "robô ignorado");
console.log("Tudo certo.");
