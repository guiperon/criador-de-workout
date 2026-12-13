// Etiquetas que os perfis novos traziam antes dos marcadores P1 a P7: perfis antigos continuam assim.
export const ETIQUETAS_ANTIGAS = () => [["Leve / easy", "122-133%"], ["Moderado", "114%"], ["Limiar", "105,5%"], ["R10 / ritmo de 10 km", "104,3%"], ["Forte", "100%"], ["Intervalado", "97%"], ["Rápido", "93%"], ["Trote / float", "", true]]
  .map(([nome, alvo, rec]) => ({ nome, alvo, rec: !!rec }));
