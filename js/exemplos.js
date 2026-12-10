// Treinos de exemplo, com comentários explicando como escrever cada parte.
// Tudo depois de # é comentário: o app ignora e nada vai para o relógio.
// As etiquetas usadas (Leve, Moderado, Limiar, R10, Forte, Intervalado, Rápido, Trote)
// são as que todo perfil novo já traz. Se você renomeou alguma, o exemplo mostra o erro
// e basta trocar a palavra pela sua etiqueta.
const EXEMPLOS = [
  {
    nome: "Exemplo 1: rodagem leve", rot: "Leve",
    texto: `# Rodagem leve: a base da semana.
# Uma linha sem "Aquecimento" nem repetição vira um passo só.
# "Leve" é uma etiqueta: o ritmo dela está na aba Etiquetas,
# calculado a partir do seu tempo nos 5 km.
Corrida 6km Leve   # dá para comentar no fim da linha também`,
  },
  {
    nome: "Exemplo 2: tiros de 400 m", rot: "Qualidade",
    texto: `# Tiros curtos: velocidade e economia de corrida.
# Aquecimento precisa ser a primeira linha e desaquecimento a última.
Aquecimento 2km Leve
# "8 x" repete o bloco. O primeiro passo é o tiro, o que vem
# depois da vírgula é a recuperação (Trote é marcada como recuperação).
8 x 400m Rápido, 200m Trote
Desaquecimento 1km Leve`,
  },
  {
    nome: "Exemplo 3: limiar 3 × 8 min", rot: "Qualidade",
    texto: `# Limiar: forte, mas sustentável. Melhora o ritmo de prova.
# Duração por tempo: 8 min, 8', 8:00 e 480s querem dizer o mesmo.
Aquecimento 15 min Leve
3 x 8 min Limiar, 2 min Trote
Desaquecimento 10 min Leve`,
  },
  {
    nome: "Exemplo 4: pace escrito à mão", rot: "Qualidade",
    texto: `# Sem etiqueta: o alvo vem depois do @.
# Uma faixa (5:00-5:15/km) vira alerta exatamente nela.
# Um pace único (5:30/km) ganha a margem do perfil (aba Perfil).
Aquecimento 1,5km @ 6:30/km
5 x 1km @ 5:00-5:15/km, 2 min Trote
Corrida 2km @ 5:30/km    # bloco contínuo depois dos tiros
Desaquecimento 1km Leve`,
  },
  {
    nome: "Exemplo 5: progressivo na esteira", rot: "Qualidade", local: "interna",
    texto: `# Corrida interna: no editor, "Corrida" está como Interna (esteira).
# Com "Adicionar km/h aos nomes" marcado, cada passo mostra no relógio
# a faixa de velocidade para ajustar a esteira.
# Várias linhas seguidas viram passos em sequência.
Corrida 10 min Leve
Corrida 10 min Moderado
Corrida 5 min Limiar
Corrida 5 min Leve   # volta à calma`,
  },
  {
    nome: "Exemplo 6: pela frequência cardíaca", rot: "Leve",
    texto: `# Alertas de frequência cardíaca em vez de pace.
# @ Z2 usa a zona 2 configurada no Apple Watch.
# @ 150-165bpm usa uma faixa de batimentos.
# Uma etiqueta também pode usar FC: aba Etiquetas, Controle = Frequência.
Corrida 30 min @ Z2
4 x 3 min @ 150-165bpm, 2 min Trote
Corrida 10 min @ Z2`,
  },
  {
    nome: "Exemplo 7: longão com final forte", rot: "Longão",
    texto: `# Longão: resistência. A maior parte leve e o fim no ritmo de prova.
# R10 é a etiqueta do ritmo de 10 km.
Corrida 12km Leve
Corrida 3km R10
# Sem desaquecimento aqui, mas dá para incluir:
# Desaquecimento 1km Leve`,
  },
];

const exemplos = () => EXEMPLOS.map(e => ({ data: "", local: "externa", ...e }));
export { exemplos };
