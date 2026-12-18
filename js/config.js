/* Tudo o que muda com frequência está aqui.
   Se alterares serviços, preços ou horário, altera também google/Codigo.gs
   (o comando `node testes/testar.js` avisa se ficarem diferentes). */
window.CASA = {
  // Endereço da aplicação Google Apps Script (termina em /exec). Ver README.
  api: "https://script.google.com/macros/s/AKfycbxiiYYe4wv6N2BSZ7MQmuWco9DJePb8oBQWTBWwXdTWDE223e0rn9hNMLbHOI7kC6sx/exec",

  // Marcações abertas ao público? Muda também ABERTO em google/Codigo.gs.
  // Fechadas, só tu podes testar: abre o site com ?teste no endereço e usa o teu email.
  aberto: false,

  // Para onde enviar as pessoas enquanto as marcações estiverem fechadas.
  alternativa: "https://kuralis.pt/pt/pro/kakacordovil",

  // marcacao "direta": a pessoa escolhe a hora. "pedido": combina-se por mensagem.
  // preco null: aparece "a combinar". min: tempo reservado no calendário.
  // duracao (opcional): texto a mostrar em vez dos minutos.
  servicos: [
    { id: "nao-meditadores", nome: "Meditação para não meditadores", min: 30, preco: 20, marcacao: "direta" },
    { id: "somatica", nome: "Meditação somática", min: 45, duracao: "30 a 45 minutos", preco: 35, marcacao: "direta" },
    { id: "reiki-primeira", nome: "Reiki shamânico, primeira sessão", min: 90, preco: 65, marcacao: "pedido" },
    { id: "reiki-complementar", nome: "Reiki shamânico, sessão complementar", min: 30, preco: 30, marcacao: "pedido" },
    { id: "radiestesia", nome: "Radiestesia", min: 60, preco: 75, marcacao: "pedido" },
    { id: "alinhamento", nome: "Alinhamento energético", min: 30, preco: 20, marcacao: "pedido" },
    { id: "ambiente", nome: "Harmonização de ambiente", min: 60, preco: 120, marcacao: "pedido" }
  ],

  // Horário das marcações diretas, em hora de Portugal. Dias: 1 = segunda, 5 = sexta.
  horario: { dias: [1, 2, 3, 4, 5], inicio: 6, fim: 9, intervalo: 30, antecedenciaHoras: 12, semanas: 4 }
};
