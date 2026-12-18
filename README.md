# Casa Uirapuru

Site de meditação para não meditadores, meditação somática, radiestesia e reiki shamânico (xamânico).
HTML, CSS e JavaScript sem dependências nem compilação. As marcações usam o teu Google Calendar através de um Google Apps Script gratuito.

## Ver no computador

```
python3 -m http.server 8000
```

Abre http://localhost:8000. Enquanto `api` estiver vazio em `js/config.js`, o site local funciona em modo de demonstração e nada é enviado. No site publicado, as pessoas são encaminhadas para a Kuralis.

## Ligar as marcações ao Google Calendar

1. Abre https://script.google.com com a conta Google do teu calendário e cria um projeto.
2. Nas definições do projeto, ativa a opção de mostrar o ficheiro `appsscript.json` no editor.
3. Copia para lá `google/Codigo.gs` e `google/appsscript.json`.
4. Em `Codigo.gs`, confirma `SITE` e escreve em `PAGAMENTO` como queres receber (por exemplo, o número MB WAY). Faz isto só no editor da Google, para o número não ficar no GitHub.
5. Escolhe a função `experimentar` e carrega em Executar. Aceita as autorizações. Devem aparecer as próximas horas livres.
6. Implementa como aplicação Web: executar como **tu**, acesso para **qualquer pessoa**.
7. Copia o endereço que termina em `/exec` para `api`, em `js/config.js`.
8. Faz uma marcação de teste com outro email.

Quando mudares `Codigo.gs`, cria uma nova versão da mesma implementação, para o endereço se manter.

### Como funciona

- As horas ocupadas no teu calendário deixam de aparecer no site. Para bloquear uma manhã, cria um evento nela.
- Cada marcação cria um evento com Google Meet e envia à pessoa um email com o código da área de inscritos.
- As mensagens do formulário chegam ao teu email. Basta responder.
- Cancelamento pela própria pessoa: até 24 horas antes (`CANCELAR_ATE_HORAS`).

## Publicar

No GitHub: Settings, Pages, Deploy from a branch, `main`, `/ (root)`.

## Abrir ou fechar as marcações

Muda `aberto` em `js/config.js` e `ABERTO` em `Codigo.gs` (e cria uma nova versão da implementação). Fechadas, o formulário de contacto continua a funcionar e tu podes testar em `/?teste` com o teu próprio email.

## Mudar preços, sessões ou horário

Edita `js/config.js` e, nas meditações, também `google/Codigo.gs`. Depois corre `node testes/testar.js`, que avisa se não coincidirem, e sobe o número `?v=` dos ficheiros em `index.html` para os visitantes receberem logo a versão nova.

## Créditos

Letras: Hedvig Letters Serif e Alegreya Sans (licença OFL, em `fontes/`), alojadas no próprio site. O canto do minuto inicial é sintetizado no navegador, inspirado no uirapuru.
