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
| `js/nuvem.js` | Conta e sincronização com o Supabase |
| `js/config.js` | Endereço e chave pública do projeto Supabase |
| `js/util.js` | Utilidades |
| `supabase/schema.sql` | Tabela e regras de acesso do banco |

Os dados salvos continuam na chave `passada.v1`. Qualquer mudança no formato precisa de um passo em `migrar()` (`js/dados.js`), que roda toda vez que o app abre e ao restaurar um backup.

## Conta e sincronização (Supabase)

Sem configuração, o app guarda tudo só no aparelho, como sempre. Com um projeto Supabase,
cada pessoa entra com o e-mail (código de 6 dígitos ou link) e os treinos ficam na nuvem,
disponíveis em qualquer aparelho. O aparelho continua com uma cópia local, então o app abre
sem internet e envia as mudanças quando a conexão volta. Se dois aparelhos mudarem os dados
ao mesmo tempo, o app pergunta qual versão manter.

Para ligar:

1. Crie um projeto em [supabase.com](https://supabase.com).
2. No **SQL Editor**, rode o conteúdo de `supabase/schema.sql`.
3. Em **Authentication → URL Configuration**, coloque o endereço do app em **Site URL**
   (`https://guiperon.github.io/criador-de-workout/`).
4. Configure um servidor de e-mail próprio em **Authentication → Emails → SMTP Settings**
   (por exemplo o Brevo, gratuito). O e-mail padrão do Supabase só entrega para os membros do
   projeto, cerca de 2 por hora, e em projetos gratuitos não deixa editar os modelos.
5. Em **Authentication → Email Templates**, nos modelos **Magic Link** e **Confirm signup**,
   acrescente o código ao texto, por exemplo: `<p>Seu código: {{ .Token }}</p>`.
   No iPhone, quem usa o app pela Tela de Início precisa digitar o código, porque o link abre no Safari.
6. Em **Project Settings → API Keys**, copie a **Project URL** e a chave pública
   (**publishable**, `sb_publishable_...`, ou a antiga **anon public**) para `js/config.js`.
   Nunca use a chave secreta (`sb_secret_...` ou `service_role`) no app.

## Testar localmente

Por usar módulos, a página não abre com duplo clique (`file://`). Sirva a pasta:

```sh
python3 -m http.server
# abra http://localhost:8000
```

Testes do codificador `.workout` e da sincronização (Node 22 ou mais novo):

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
- Corrida interna: testada no iPhone e no Apple Watch. Importa, aparece como corrida interna e os passos vêm na ordem certa.
- Faltam apenas os alertas, que seguem o formato da Apple mas ainda não foram conferidos durante uma corrida:
  - alerta de pace na corrida interna;
  - alerta de zona de frequência cardíaca;
  - alerta de faixa de bpm.
