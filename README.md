# Meyven Studio

Central pessoal de produção de conteúdo para um canal de games. A aplicação reúne ideias, quadro de produção, roteiros, anotações, checklists, calendário editorial e vídeos publicados.

## Começar

Requisitos: Node.js 22.12 ou posterior e npm. A automação usa Node.js 24.

```sh
npm ci
npm run dev
```

Abra o endereço que o Vite exibir. Sem configuração de Firebase, o Meyven Studio inicia a demonstração com cinco vídeos editáveis e persistência no IndexedDB do navegador. Para a busca, experimente Terraria, Stardew Valley, Forager, Dead Cells ou ARK. Cadastros manuais também funcionam. Os dados locais da demonstração pertencem ao navegador e à origem do site e ficam separados do espaço privado.

Para testar o build instalável localmente:

```sh
npm run build
npm run preview
```

Use o endereço HTTP local ou, após publicar, HTTPS. Abra a página pelo menos uma vez online para que o navegador registre o service worker. Em **Configurações**, use **Instalar aplicativo** quando disponível. No iPhone, use **Compartilhar › Adicionar à Tela de Início** no Safari. O serviço offline é habilitado no build de produção.

## Configurar o espaço privado

### Firebase Authentication e Firestore

1. Crie um projeto Firebase, cadastre um **app da Web** e crie o Cloud Firestore em modo de produção. O plano Spark é suficiente para uso pessoal dentro das cotas.
2. Ative Google em **Authentication › Sign-in method**. Em **Authentication › Settings › Authorized domains**, adicione o hostname do GitHub Pages, como `seu-usuario.github.io`, ou o seu domínio. Para desenvolvimento, adicione `localhost` ao projeto de testes, se necessário. O SDK usa o `authDomain` do app da Web e abre o Google em uma janela de autenticação.
3. Copie `.env.example` para `.env.local` na raiz. Preencha as quatro variáveis `VITE_FIREBASE_*` com os valores exibidos nas configurações do app. São parâmetros públicos do SDK da Web.
4. Entre pelo console da CLI e publique as regras no projeto correto:

   ```sh
   npx firebase login
   npx firebase deploy --only firestore:rules --project SEU_PROJETO
   ```

5. Rode o app e entre com seu Google. No console do Firebase, abra **Authentication › Users** e copie o UID dessa conta. Na coleção **owners** do Firestore, crie manualmente um documento com **esse UID como ID** e um campo booleano `authorized` com valor `true`. O documento é a autorização administrativa. Para revogar acesso a novos dados, remova o documento e altere o UID do Worker correspondente.
6. Volte ao app. O espaço privado inicia vazio. Para inserir os exemplos, use **Configurações › Carregar exemplos**. A gravação do lote e do marcador de inicialização é atômica. Excluir um exemplo depois dessa ação preserva a exclusão.

As regras conferem a autorização e o UID em todas as coleções privadas. O próprio cliente consegue consultar a existência do seu marcador e fica impedido de criar autorizações. A persistência do Firestore usa IndexedDB e mantém a fila de gravações enquanto o navegador suporta o recurso. Use o modo privado em um dispositivo confiável, pois dados lidos podem permanecer armazenados localmente. Para remover o cache do aparelho compartilhado, limpe os dados desse site no navegador depois de sair.

[Configuração do login Google](https://firebase.google.com/docs/auth/web/google-signin) · [Persistência offline do Firestore](https://firebase.google.com/docs/firestore/manage-data/enable-offline)

### Pesquisa de jogos com RAWG e Cloudflare Workers

1. Obtenha a chave no catálogo da RAWG. Em `worker/wrangler.jsonc`, ajuste `FIREBASE_PROJECT_ID`, `OWNER_UID` e `ALLOWED_ORIGINS`. Use o UID autorizado no Firestore. Separe origens por vírgula, incluindo protocolo e porta quando pertinente. Exemplo de produção: `https://seu-usuario.github.io`. A origem consiste no esquema e hostname, com porta quando necessária.
2. Faça login na Cloudflare e publique o Worker. Use o mecanismo de secrets para gravar o valor da chave quando a CLI pedir:

   ```sh
   npx wrangler login
   npm run worker:deploy
   npx wrangler secret put RAWG_API_KEY --config worker/wrangler.jsonc
   ```

3. Coloque o endereço HTTPS do Worker em `VITE_RAWG_WORKER_URL`, sem o sufixo `/games`. No desenvolvimento, reinicie o Vite após mudar variáveis. Na publicação, atualize a variável no GitHub e execute o workflow.
4. Para desenvolver o Worker localmente, crie `worker/.dev.vars` com `RAWG_API_KEY=...`, ajuste a origem para o Vite e rode `npm run worker:dev`. Então aponte `VITE_RAWG_WORKER_URL` para o endereço exibido pelo Wrangler. O desenvolvimento local ainda usa uma conta autenticada do Firebase, com o projeto e o UID correspondentes.

O Worker verifica assinatura, validade, emissor e audiência de tokens Firebase, restringe o UID, aplica CORS com lista de origens e limita requisições por IP e por proprietário. O limite da Cloudflare é aproximado por localidade. O proxy guarda temporariamente respostas do catálogo no cache da Cloudflare após autenticação e autorização, sem guardar a sessão do usuário. O cliente aplica debounce e guarda sugestões recentes em memória. A chave RAWG fica somente no Worker. O app inclui atribuição clicável à RAWG onde seus dados aparecem.

[Termos da RAWG](https://rawg.io/tos_api) · [Verificação de tokens Firebase](https://firebase.google.com/docs/auth/admin/verify-id-tokens) · [Limites da Cloudflare](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)

## Publicar no GitHub Pages

1. Envie os arquivos para a branch `main` de um repositório seu. Em **Settings › Pages › Build and deployment**, selecione **GitHub Actions**.
2. Em **Settings › Secrets and variables › Actions › Variables**, cadastre as variáveis públicas `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_APP_ID` e `VITE_RAWG_WORKER_URL`. O workflow consegue publicar uma demonstração se as variáveis Firebase estiverem vazias. Preencha as quatro juntas para ativar o login.
3. Faça push ou execute **Verificar e publicar no GitHub Pages** em **Actions**. O endereço publicado aparece no ambiente `github-pages`. O workflow lê o caminho base do GitHub Pages e aplica esse caminho à PWA e aos assets. As rotas com hash permitem abrir links de vídeos diretamente em hospedagem estática.
4. Cadastre o hostname definitivo no Firebase e a origem HTTPS no Worker. Carregue a aplicação publicada, entre com a sua conta, crie uma ideia, procure um jogo e confirme a sincronização entre dispositivos.

Para build manual em um subdiretório, defina `VITE_BASE_PATH=/nome-do-repositorio/` no ambiente ou em `.env.local`. Para raiz ou domínio personalizado, use `/`. As mudanças editoriais feitas na interface ficam no Firestore, sem novo build. Publicar alterações de código ou variáveis é responsabilidade do workflow.

[Guia do GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages) · [Caminhos de build do Vite](https://vite.dev/guide/static-deploy)

## Fluxos de trabalho

- **Ideias e produção** — use **Nova ideia**, selecione um jogo ou deixe o campo vazio e defina a prioridade. Arraste pela alça no canto da capa com mouse ou toque sustentado. O menu de reticências e o campo de status na página de vídeo fazem a mesma mudança.
- **Roteiro e checklist** — o editor salva ao pausar ou sair do campo. A página indica gravação, sincronização, cache ou erro. No checklist, use as setas para reordenar tarefas e o campo de data para gerar um lembrete.
- **Calendário** — alterne entre mês, semana e agenda. As datas previstas dos vídeos aparecem automaticamente. O botão do Google Agenda abre um formulário preenchido para confirmar no Google. Um compromisso com horário reserva uma hora. Eventos o dia todo usam o intervalo de um dia. O calendário usa `America/Sao_Paulo`.
- **Conexão e lembretes** — a PWA guarda arquivos estáticos no service worker. As alterações privadas entram na fila do Firestore ao trabalhar offline com dados previamente sincronizados. As tarefas com prazo aparecem no painel e no ícone de sino, com destaque após o vencimento. Os lembretes são internos à aplicação aberta.

Na demonstração, Stardew Valley começa com três tarefas concluídas para reproduzir o checklist de 21% da referência. A carga opcional no espaço privado começa com os checklists em branco. As capas de exemplo são artes promocionais distribuídas pela Steam e seus respectivos titulares. As capas pesquisadas são fornecidas pela RAWG.

## Testes e estrutura

```sh
npm test
npm run test:rules
npm run worker:build
npx playwright install chromium
npm run build
npm run test:e2e
```

Os testes de regras usam o emulador Firestore na porta 8180 e requerem Java 21. O Playwright cobre fluxo de cadastro, busca demonstrativa, edição de roteiro, checklist, datas, calendário, mudança de status, responsividade e uso offline. Para testar o caminho base no Playwright, exporte a mesma variável `VITE_BASE_PATH` para os comandos de build e teste. Os testes do Worker exercitam as rotas e os controles com serviços simulados. A validação do Google em produção e a consulta real à RAWG requerem os serviços configurados acima.

- `src/model.ts` contém os tipos, datas, indicadores e os dados iniciais.
- `src/store.ts` e `src/firebase.ts` implementam os repositórios local e privado.
- `src/` reúne os componentes React de navegação, produção, calendário e edição.
- `firestore.rules` define as permissões e os campos aceitos pelo banco.
- `worker/` contém o proxy RAWG e sua configuração Wrangler.
- `public/` reúne ícones da PWA e capas dos exemplos.
- `tests/` e `.github/workflows/pages.yml` contêm as verificações e a publicação.
