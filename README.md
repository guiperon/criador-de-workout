# Passada

Escreva treinos de corrida em texto e exporte arquivos `.workout` para o app Exercício do Apple Watch.
O app roda direto no GitHub Pages, sem build: só HTML, CSS e módulos JavaScript.

## Arquivos

| Arquivo | O que faz |
|---|---|
| `index.html` | Estrutura da página |
| `css/estilo.css` | Estilos |
| `js/app.js` | Telas: Treinos, Etiquetas, Perfil, editor e importação |
| `js/dados.js` | Perfis e treinos no `localStorage` (chave `passada.v1`) e migração dos dados antigos |
| `js/leitura.js` | Lê o texto do treino (durações, etiquetas, alvos de pace e frequência) |
| `js/workout.js` | Gera o `.workout` (protobuf do WorkoutKit) |
| `js/arquivos.js` | Zip, leitura de Excel/CSV e importação de tabelas |
| `js/plano.js` | Plano de 10 km |
| `js/forma.js` | Desenho do treino e prévia |
| `js/util.js` | Utilidades |

Os dados salvos continuam na chave `passada.v1`. Qualquer mudança no formato precisa de um passo em `migrar()` (`js/dados.js`), que roda toda vez que o app abre e ao restaurar um backup.

## Testar localmente

Por usar módulos, a página não abre com duplo clique (`file://`). Sirva a pasta:

```sh
python3 -m http.server
# abra http://localhost:8000
```

Testes do codificador `.workout` (Node 22 ou mais novo):

```sh
npm test
```

## Formato `.workout`

O formato não é documentado pela Apple. A estrutura usada aqui foi conferida contra arquivos gerados pelo
`WorkoutPlan.dataRepresentation` do WorkoutKit, publicados no projeto
[bibixx/workoutkit](https://github.com/bibixx/workoutkit) (`samples/from-swift-cli` e `artifacts/alerts-wire-format.md`).
Os testes em `tests/workout.test.mjs` descrevem cada campo.

Situação no aparelho:

- Corrida externa com alerta de pace: testada no iPhone e funcionando.
- Corrida interna, alerta de zona de FC e alerta de faixa de bpm: seguem o formato da Apple, mas ainda não foram importados num iPhone.
