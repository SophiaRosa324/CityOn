![Banner do CityOn](./CityOnBanner.png)

# CityOn — Plataforma de Monitoramento Urbano

<samp> 
<h3> Uma cidade melhor começa com a participação de todos. </h3> 
</samp>

O **CityOn** é uma plataforma web colaborativa desenvolvida para facilitar o registro, a visualização e o acompanhamento de problemas urbanos. A proposta é aproximar cidadãos e administração pública, permitindo que ocorrências sejam comunicadas de forma organizada e acompanhadas por meio de um sistema digital.

Por meio da plataforma, os usuários podem registrar problemas encontrados na cidade, visualizar ocorrências no mapa e acompanhar informações relacionadas às solicitações. O sistema também possui recursos de gerenciamento administrativo, autenticação e acessibilidade.

---

## <samp> Sobre o projeto </samp>

O CityOn surgiu da necessidade de oferecer uma forma mais prática de comunicar problemas presentes nos espaços urbanos, como buracos nas vias, descarte irregular de lixo, alagamentos e falhas na iluminação pública.

A plataforma centraliza as informações das ocorrências em um ambiente digital, facilitando sua consulta e seu acompanhamento. O mapa interativo contribui para a visualização geográfica dos registros, enquanto as funcionalidades de perfil e administração permitem organizar as informações e gerenciar o sistema.

O projeto busca incentivar a participação dos cidadãos na identificação de problemas urbanos e contribuir para uma comunicação mais organizada sobre as necessidades da cidade.

## <samp> Objetivos </samp>

### <samp> Objetivo geral </samp> 

Desenvolver uma plataforma web colaborativa para registrar, visualizar e acompanhar problemas urbanos, promovendo a participação dos cidadãos e facilitando a organização das informações sobre ocorrências na cidade.

### <samp> Objetivos específicos </samp>

- Permitir o cadastro e a autenticação de usuários.
- Possibilitar o registro de ocorrências urbanas com informações relevantes e imagens.
- Disponibilizar um mapa interativo para a visualização das ocorrências.
- Permitir que os usuários acompanhem seus registros e interajam com as ocorrências disponíveis.
- Oferecer ferramentas administrativas para gerenciar ocorrências, usuários e informações do sistema.
- Implementar recursos de acessibilidade para melhorar a experiência de diferentes usuários.
- Organizar os dados em uma estrutura centralizada, facilitando sua consulta e manutenção.

---

## <samp> Funcionalidades </samp>

### <samp> Para os cidadãos </samp>

- **Cadastro e login:** criação de conta e acesso à plataforma.
- **Verificação de e-mail:** confirmação do endereço eletrônico cadastrado.
- **Recuperação de senha:** solicitação de redefinição de senha.
- **Registro de ocorrências:** envio de informações sobre problemas urbanos, incluindo imagens.
- **Mapa de ocorrências:** visualização dos registros em uma interface geográfica.
- **Detalhes da ocorrência:** consulta às informações de cada registro.
- **Interação com ocorrências:** possibilidade de votar e favoritar registros, conforme as funcionalidades disponíveis.
- **Perfil do usuário:** consulta e atualização de informações pessoais.
- **Histórico pessoal:** acompanhamento das ocorrências relacionadas à conta.

### <samp> Para administradores </samp>

- **Painel administrativo:** acesso a ferramentas de gerenciamento do sistema.
- **Estatísticas e gráficos:** consulta a indicadores e informações consolidadas.
- **Gerenciamento de ocorrências:** visualização, edição, atualização de status e exclusão de registros.
- **Gerenciamento de usuários:** consulta aos usuários e gerenciamento de seus papéis de acesso.
- **Chamados de exclusão:** acompanhamento das solicitações relacionadas à exclusão de ocorrências.
- **Auditoria de login:** consulta aos registros de auditoria disponíveis.
- **Gerenciamento de informações auxiliares:** consulta e administração de categorias, status e bairros.

### <samp> Recursos de acessibilidade </samp>

- Painel de acessibilidade.
- Alternância entre modo claro e modo escuro.
- Ajuste do tamanho da fonte.
- Link para facilitar a navegação por teclado e o acesso ao conteúdo principal.

---

## <samp> Tecnologias utilizadas </samp>

### <samp> Frontend </samp>

| Tecnologia | Utilização |
|---|---|
| React | Construção da interface por componentes. |
| Vite | Ambiente de desenvolvimento e ferramenta de build. |
| JavaScript | Implementação da lógica da aplicação. |
| Tailwind CSS | Estilização da interface. |
| React Router DOM | Navegação entre páginas e rotas. |
| Axios | Comunicação com a API. |
| Leaflet | Exibição do mapa interativo. |
| Firebase | Autenticação por e-mail/senha, confirmação de e-mail e login com Google. |
| jsPDF | Geração de documentos PDF. |
| XLSX | Manipulação de arquivos de planilhas. |

### <samp> Backend </samp>

| Tecnologia | Utilização |
|---|---|
| Node.js | Ambiente de execução do servidor. |
| Express | Criação da API REST. |
| Sequelize | Mapeamento objeto-relacional e comunicação com o banco. |
| PostgreSQL | Banco de dados relacional. |
| JSON Web Token (JWT) | Autenticação baseada em tokens. |
| bcryptjs | Proteção de senhas por hash. |
| Multer | Recebimento de arquivos enviados pela aplicação. |
| Supabase Storage | Integração com armazenamento de arquivos. |
| Firebase Admin | Validação dos tokens de autenticação Firebase no backend. |
| Helmet | Configuração de cabeçalhos HTTP de segurança. |
| express-rate-limit | Limitação de requisições. |
| Winston | Registro de logs da aplicação. |
| Sharp | Processamento de imagens. |

---

## <samp> Arquitetura do sistema </samp>

O CityOn utiliza uma arquitetura dividida entre frontend, backend e banco de dados.

### <samp> Frontend </samp>

Responsável pela interface com o usuário, navegação entre páginas, formulários, exibição das ocorrências e comunicação com o backend.

### <samp> Backend </samp>

Responsável pelas regras de negócio, autenticação, autorização, validação das requisições, processamento de imagens e disponibilização dos endpoints da API.

### <samp> Banco de dados </samp>

O PostgreSQL é utilizado para armazenar os dados persistentes do sistema, gerenciados por meio do Sequelize.

### <samp> Serviços externos </samp>

O projeto também integra serviços externos para funcionalidades específicas, como autenticação com Google, envio de e-mails e armazenamento de arquivos.

Fluxo simplificado da aplicação:

```text
┌──────────────────────────┐
│          Usuário         │
│    Navegador / Web       │
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│        Frontend          │
│      React + Vite        │
└────────────┬─────────────┘
             │
             │ Requisições HTTP
             ▼
┌──────────────────────────┐
│         Backend          │
│      Node.js + Express   │
│                          │
│ Autenticação e regras    │
│ de negócio da aplicação  │
└───────┬──────────┬───────┘
        │          │
        ▼          ▼
┌──────────────┐  ┌──────────────────┐
│ PostgreSQL   │  │ Serviços externos│
│ + Sequelize  │  │ Arquivos, e-mail │
└──────────────┘  │ e autenticação   │
                  └──────────────────┘
```

---

## <samp> Estrutura do projeto </samp>

A organização principal do repositório está dividida entre frontend e backend.

```text
CityOn/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   └── routes/
│   │       ├── auth.js
│   │       ├── ocorrencias.js
│   │       └── admin.js
│   ├── server.js
│   ├── package.json
│   └── .env.example
│
├── frontend/
│   ├── public/
│   │   └── logos e recursos públicos
│   ├── src/
│   │   ├── components/
│   │   ├── contexts/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.jsx
│   │   └── index.css
│   ├── package.json
│   ├── vite.config.js
│   └── .env.example
│
├── database/
│   └── schema.sql
│
├── docs/
│   └── images/
│       └── cityon-banner.png
│
└── README.md
```

*Observação: a pasta `docs/images/` representa o local sugerido para armazenar o banner. Crie essa pasta e adicione a imagem para que ela seja exibida no README.*

---

## <samp> Requisitos para execução </samp>

Antes de iniciar o projeto, é necessário ter:

- [Node.js](https://nodejs.org/) instalado.
- npm, instalado junto com o Node.js.
- [PostgreSQL](https://www.postgresql.org/) configurado.
- Git para clonar o repositório.
- Credenciais do Firebase e do banco de dados.

---

## <samp> Instalação e configuração </samp>

### <samp> 1. Clonar o repositório </samp>

```bash
git clone https://github.com/SophiaRosa324/CityOn.git
cd CityOn
```

### <samp> 2. Configurar o banco de dados </samp>

Crie o banco de dados PostgreSQL utilizado pela aplicação. No ambiente de desenvolvimento, o nome configurado no exemplo é `cidadeativa`.

Pelo terminal, você pode executar:

```bash
createdb --encoding=UTF8 cidadeativa
```

Ou, pelo `psql`:

```sql
CREATE DATABASE cidadeativa WITH ENCODING 'UTF8';
```

Se o projeto utilizar o arquivo `database/schema.sql` para inicializar as tabelas e os dados, execute:

```bash
psql -U postgres -d cidadeativa -f database/schema.sql
```

Confirme as configurações e os dados iniciais definidos no arquivo de schema antes de utilizar o banco.

### <samp> 3. Configurar o backend </samp>

Entre na pasta do backend:

```bash
cd backend
```

Instale as dependências:

```bash
npm install
```

Crie um arquivo `.env` com base no `.env.example`:

```bash
# Windows PowerShell
Copy-Item .env.example .env
```

No Linux ou macOS:

```bash
cp .env.example .env
```

Preencha as variáveis com os dados do seu ambiente, especialmente as credenciais do banco de dados e o segredo utilizado na autenticação JWT.

Inicie o servidor:

```bash
npm run dev
```

Por padrão, a API é configurada para utilizar a porta `3001`.

### <samp> 4. Configurar o frontend </samp>

Abra outro terminal na raiz do projeto e entre na pasta do frontend:

```bash
cd frontend
```

Instale as dependências:

```bash
npm install
```

Crie o arquivo `.env` com base no exemplo:

```bash
# Windows PowerShell
Copy-Item .env.example .env
```

No Linux ou macOS:

```bash
cp .env.example .env
```

As variáveis do Firebase devem ser preenchidas caso a autenticação com Google esteja habilitada.

Inicie o frontend:

```bash
npm run dev
```

O Vite disponibiliza a aplicação, por padrão, em:

```text
http://localhost:5173
```

O arquivo de configuração do Vite direciona as requisições de `/api` e `/uploads` para o backend local.

---

## <samp> Variáveis de ambiente </samp>

As variáveis devem ser configuradas nos arquivos `.env` de cada parte da aplicação. Os arquivos `.env.example` fornecem a referência inicial.

### <samp> Backend </samp>

| Variável | Finalidade |
|---|---|
| `PORT` | Porta do servidor. |
| `DB_HOST` | Endereço do servidor PostgreSQL. |
| `DB_PORT` | Porta do PostgreSQL. |
| `DB_NAME` | Nome do banco de dados. |
| `DB_USER` | Usuário do banco de dados. |
| `DB_PASS` | Senha do banco de dados. |
| `JWT_SECRET` | Segredo utilizado para assinar tokens JWT. |
| `JWT_EXPIRES_IN` | Tempo de validade dos tokens. |
| `CORS_ORIGIN` | Origem ou origens autorizadas para acesso à API. |
| `FIREBASE_PROJECT_ID` | Identificador do projeto Firebase. |
| `FIREBASE_CLIENT_EMAIL` | E-mail da conta de serviço do Firebase. |
| `FIREBASE_PRIVATE_KEY` | Chave privada da conta de serviço do Firebase. |

### <samp> Frontend </samp>

| Variável | Finalidade |
|---|---|
| `VITE_FIREBASE_API_KEY` | Chave pública de configuração do Firebase. |
| `VITE_FIREBASE_AUTH_DOMAIN` | Domínio de autenticação do Firebase. |
| `VITE_FIREBASE_PROJECT_ID` | Identificador do projeto Firebase. |
| `VITE_FIREBASE_APP_ID` | Identificador do aplicativo no Firebase. |

**Importante:** nunca envie arquivos `.env`, senhas, tokens ou chaves privadas para o GitHub. Utilize valores próprios para cada ambiente e não mantenha credenciais padrão em produção.

### <samp> Configurar confirmação de e-mail pelo Firebase </samp>

1. No Firebase Console, habilite **Authentication → Sign-in method → Email/Password** e configure os modelos de mensagem para verificação de e-mail e redefinição de senha.
2. Em **Authentication → Settings → Authorized domains**, autorize `localhost` para desenvolvimento e os domínios da Vercel usados pelos usuários, incluindo o domínio de produção e os domínios Preview que precisar testar. Inclua também qualquer domínio personalizado configurado na Vercel. O Firebase usa o domínio atual da aplicação como URL de retorno; nenhum endereço de produção precisa ser codificado no projeto.
3. Configure as quatro variáveis `VITE_FIREBASE_*` do `.env.example` no ambiente local e nas variáveis de ambiente do projeto Vercel. Na Vercel, aplique os valores aos ambientes desejados (Development, Preview e Production) e faça um novo build após alterá-los.
4. Configure no backend as credenciais de conta de serviço Firebase (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` e `FIREBASE_PRIVATE_KEY`) do mesmo projeto Firebase. Essas credenciais são necessárias para validar os ID tokens; mantenha-as somente em variáveis privadas do backend.
5. Configure `CORS_ORIGIN` no backend para aceitar a origem de produção do frontend (e as origens de desenvolvimento necessárias). No projeto Firebase, mantenha habilitada a proteção contra enumeração de e-mails conforme a política do projeto. Os links de verificação e recuperação de senha são enviados pelo Firebase Authentication e estão sujeitos às cotas de envio do Firebase.

O link é processado pelo fluxo de ação do Firebase e retorna à rota `/verificar-email` do domínio que iniciou o envio. A aplicação só conclui o cadastro depois de recarregar o usuário no Firebase e receber um ID token cujo estado atualizado indique `email_verified: true`; o backend também valida a assinatura, o provedor de e-mail/senha e essa claim antes de criar ou autenticar o usuário. Se o link for aberto em outro dispositivo, a pessoa poderá entrar nessa tela com a mesma conta para o backend confirmar o estado diretamente no Firebase.

Contas que já existiam no banco local podem criar uma conta Firebase com o mesmo endereço e confirmar esse endereço; o backend associa a identidade somente após validar o ID token verificado e mantém o nome e o papel existentes. Contas que já usam Google continuam acessíveis pelo botão Google. Senhas locais antigas não são importadas para o Firebase: a pessoa precisará definir uma senha Firebase no cadastro, ou continuar usando o provedor Google quando aplicável. A recuperação de senha usa o fluxo nativo do Firebase; somente contas existentes no Firebase podem receber o link de redefinição.

---

## <samp> Principais rotas da aplicação </samp>

As rotas abaixo representam as páginas disponíveis no frontend.

| Rota | Página | Acesso |
|---|---|---|
| `/` | Página inicial | Público |
| `/login` | Login | Público |
| `/cadastro` | Cadastro | Público |
| `/verificar-email` | Verificação de e-mail | Público |
| `/esqueci-senha` | Recuperação de senha | Público |
| `/redefinir-senha` | Redefinição de senha | Público |
| `/mapa` | Mapa de ocorrências | Público |
| `/dashboard` | Dashboard | Conforme as permissões implementadas |
| `/ocorrencia/:id` | Detalhes de uma ocorrência | Conforme as permissões implementadas |
| `/registrar` | Registro de ocorrência | Usuário autenticado |
| `/perfil` | Perfil do usuário | Usuário autenticado |
| `/admin` | Painel administrativo | Administrador |

O acesso a determinadas páginas e operações depende da autenticação e do papel do usuário.

---

## <samp> Endpoints da API </samp>

A API utiliza o prefixo `/api`.

### Autenticação — `/api/auth`

| Método | Endpoint | Descrição |
|---|---|---|
| `POST` | `/api/auth/registro` | Conclusão do cadastro com ID token Firebase de e-mail verificado. |
| `POST` | `/api/auth/login` | Autenticação por ID token Firebase com e-mail verificado. |
| `POST` | `/api/auth/google` | Autenticação com Google. |
| `GET` | `/api/auth/perfil` | Consulta do perfil autenticado. |
| `PATCH` | `/api/auth/perfil` | Atualização do perfil autenticado. |

### <samp> Ocorrências — `/api/ocorrencias` </samp>

| Método | Endpoint | Descrição |
|---|---|---|
| `GET` | `/api/ocorrencias` | Consulta das ocorrências. |
| `GET` | `/api/ocorrencias/stats` | Consulta de estatísticas. |
| `GET` | `/api/ocorrencias/categorias` | Consulta das categorias. |
| `GET` | `/api/ocorrencias/bairros` | Consulta dos bairros disponíveis. |
| `GET` | `/api/ocorrencias/minhas` | Consulta das ocorrências do usuário autenticado. |
| `GET` | `/api/ocorrencias/favoritos` | Consulta das ocorrências favoritedas pelo usuário autenticado. |
| `GET` | `/api/ocorrencias/:id` | Consulta dos detalhes de uma ocorrência. |
| `POST` | `/api/ocorrencias` | Criação de ocorrência, com suporte ao envio de imagens. |
| `PATCH` | `/api/ocorrencias/:id` | Atualização de ocorrência, conforme as permissões. |
| `DELETE` | `/api/ocorrencias/:id` | Exclusão de ocorrência, conforme as permissões. |
| `POST` | `/api/ocorrencias/:id/votar` | Registro de voto em uma ocorrência. |
| `POST` | `/api/ocorrencias/:id/favoritar` | Adição ou alteração de favorito. |
| `GET` | `/api/ocorrencias/:id/favorito-status` | Consulta do status de favorito. |
| `GET` | `/api/ocorrencias/:id/voto-status` | Consulta do status de voto. |

Algumas rotas exigem autenticação. O envio de imagens utiliza requisições compatíveis com `multipart/form-data`.

### <samp> Administração — `/api/admin` </samp>

As rotas administrativas exigem autenticação e autorização de administrador.

| Método | Endpoint | Descrição |
|---|---|---|
| `GET` | `/api/admin/stats` | Estatísticas administrativas. |
| `GET` | `/api/admin/graficos` | Dados para gráficos do painel. |
| `GET` | `/api/admin/ocorrencias` | Consulta administrativa de ocorrências. |
| `POST` | `/api/admin/ocorrencias/:id/chamado-exclusao` | Abertura de chamado de exclusão. |
| `GET` | `/api/admin/chamados-exclusao` | Consulta de chamados de exclusão. |
| `PATCH` | `/api/admin/chamados-exclusao/:id/status` | Atualização do status de um chamado. |
| `PATCH` | `/api/admin/ocorrencias/:id/status` | Atualização do status de uma ocorrência. |
| `PATCH` | `/api/admin/ocorrencias/:id` | Atualização administrativa de ocorrência. |
| `DELETE` | `/api/admin/ocorrencias/:id` | Exclusão administrativa de ocorrência. |
| `GET` | `/api/admin/usuarios` | Consulta de usuários. |
| `PATCH` | `/api/admin/usuarios/:id/papel` | Atualização do papel de um usuário. |
| `GET` | `/api/admin/auditoria-login` | Consulta da auditoria de login. |
| `GET` | `/api/admin/categorias` | Consulta administrativa de categorias. |
| `GET` | `/api/admin/status` | Consulta dos status disponíveis. |
| `GET` | `/api/admin/bairros` | Consulta administrativa de bairros. |

### <samp> Saúde da API </samp>

O backend também disponibiliza o endpoint:

```http
GET /api/health
```

Ele pode ser utilizado para verificar a disponibilidade do serviço.

---

## <samp> Segurança </samp>

O projeto inclui mecanismos para reforçar a segurança da aplicação:

- Autenticação por JWT.
- Proteção de senhas por hash com `bcryptjs`.
- Middleware de autenticação e autorização para rotas protegidas.
- Configuração de cabeçalhos HTTP com Helmet.
- Controle de origens por CORS.
- Limitação de requisições para reduzir abusos.
- Sanitização de dados recebidos.
- Limitação do tamanho do corpo das requisições.
- Restrições no envio de imagens, incluindo quantidade e tamanho.
- Separação das credenciais do backend por meio de variáveis de ambiente.
- Validação de tokens do Firebase no backend para o fluxo de autenticação com Google.
- Registro de logs para apoiar o monitoramento e a análise de eventos.

Esses mecanismos contribuem para reduzir riscos, mas não substituem testes de segurança, revisão de permissões, atualização de dependências e configuração adequada do ambiente de produção.

---

## <samp> Acessibilidade e interface </samp>

A interface do CityOn foi desenvolvida para facilitar a navegação e tornar as funcionalidades mais acessíveis.

Entre os recursos implementados estão:

- Modo claro e modo escuro.
- Ajuste do tamanho da fonte.
- Painel de acessibilidade.
- Atalho para acessar o conteúdo principal.
- Navegação por diferentes páginas e componentes.
- Interface adaptada para apresentar informações de ocorrências e dados administrativos.

A acessibilidade deve ser considerada durante todo o desenvolvimento, incluindo contraste de cores, identificação dos campos dos formulários, navegação por teclado, textos alternativos para imagens e mensagens compreensíveis para leitores de tela.

---

## <samp> Possíveis melhorias </samp>

O desenvolvimento de uma plataforma colaborativa pode evoluir continuamente. Entre as melhorias que podem ser consideradas para versões futuras estão:

- Ampliar a validação de acessibilidade com ferramentas automatizadas e testes com usuários.
- Aprimorar os filtros e a visualização das ocorrências no mapa.
- Melhorar os indicadores e relatórios administrativos.
- Ampliar a cobertura dos testes automatizados.
- Melhorar o monitoramento e a documentação da API.
- Avaliar novas integrações que contribuam para a comunicação entre cidadãos e administração pública.

Esses itens representam possibilidades de evolução e não necessariamente funcionalidades já implementadas.

---

## <samp> Equipe </samp>

Projeto desenvolvido em equipe como parte de um trabalho de conclusão de curso na área de Desenvolvimento de Sistemas.

- **Beatriz de Andrade Leite**
- **Edgar Guimarães de Carvalho**
- **Matheus Machado Sprengel**
- **Sophia Rosa da Silva Machado**
- **Théo Vinícius Garcia Tonche**

---

## <samp> Considerações finais </samp>

O CityOn propõe uma solução digital para organizar o registro e o acompanhamento de problemas urbanos. Ao reunir ocorrências, mapa interativo, perfis de usuários e ferramentas administrativas em uma única plataforma, o projeto busca facilitar o acesso às informações e incentivar a participação dos cidadãos.

Além de aplicar conhecimentos de desenvolvimento frontend e backend, banco de dados, autenticação e segurança, o projeto considera aspectos de acessibilidade e organização da informação.

O objetivo é contribuir para uma comunicação mais eficiente sobre as necessidades urbanas e demonstrar como a tecnologia pode apoiar iniciativas de participação cidadã.

---

<div align="center">

<samp> <b> **CityOn — Tecnologia e participação por cidades melhores.** </b> </samp>

</div>

<img width=100% src="https://capsule-render.vercel.app/api?type=waving&color=244a9a&height=100&section=footer"/>
