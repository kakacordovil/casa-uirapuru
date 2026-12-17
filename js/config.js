/* Tudo o que muda com frequência está aqui.
   Se alterares serviços, preços ou horário, altera também google/Codigo.gs
   (o comando `node testes/testar.js` avisa se ficarem diferentes). */
window.CASA = {
  // Endereço da aplicação Google Apps Script (termina em /exec). Ver README.
  api: "",

  // Para onde enviar as pessoas enquanto `api` estiver vazio.
  alternativa: "https://kuralis.pt/pt/pro/kakacordovil",

  // marcacao "direta": a pessoa escolhe a hora. "pedido": combina-se por mensagem.
  // preco null: aparece "valor a combinar".
  servicos: [
    { id: "nao-meditadores", nome: "Meditação para não meditadores", min: 30, preco: 15, marcacao: "direta" },
    { id: "somatica", nome: "Meditação somática", min: 30, preco: null, marcacao: "direta" },
    { id: "reiki-primeira", nome: "Reiki xamânico, primeira sessão", min: 90, preco: 90, marcacao: "pedido" },
    { id: "reiki-complementar", nome: "Reiki xamânico, sessão complementar", min: 30, preco: 45, marcacao: "pedido" },
    { id: "radiestesia", nome: "Radiestesia", min: 60, preco: 150, marcacao: "pedido" },
    { id: "alinhamento", nome: "Alinhamento energético", min: 30, preco: 20, marcacao: "pedido" },
    { id: "ambiente", nome: "Harmonização de ambiente", min: 60, preco: 120, marcacao: "pedido" }
  ],

  // Horário das marcações diretas, em hora de Portugal. Dias: 1 = segunda, 5 = sexta.
  horario: { dias: [1, 2, 3, 4, 5], inicio: 6, fim: 9, intervalo: 30, antecedenciaHoras: 12, semanas: 4 }
};
