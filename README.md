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

- [Node.js](https://nodejs.org/) 20.19 ou superior.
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

### <samp> Supabase Storage seguro </samp>

O CityOn usa o Supabase apenas para armazenar imagens. Configure o bucket `ocorrencias` executando [`database/supabase-storage.sql`](database/supabase-storage.sql) no SQL Editor do projeto Supabase. O bucket fica público para que as imagens registradas apareçam no site; uploads devem passar somente pela API do CityOn.

No painel Supabase, confirme também que não há políticas de `INSERT`, `UPDATE` ou `DELETE` em `storage.objects` concedidas aos papéis `anon` ou `authenticated` para esse bucket. Não habilite acesso direto do navegador ao Storage. O bucket permite leitura por URL, mas os visitantes não devem poder listar ou enviar arquivos.

Configure no ambiente do backend, e somente nele:

```dotenv
SUPABASE_URL=https://SEU-PROJETO.supabase.co
SUPABASE_SERVICE_ROLE_KEY=CHAVE_SECRETA_DO_SERVIDOR
SUPABASE_STORAGE_BUCKET=ocorrencias
```

Use a chave secreta/`service_role` do projeto; nunca a coloque em variáveis `VITE_*`, no frontend, no repositório ou em logs. Se ela já foi publicada ou compartilhada, gere uma nova no painel do Supabase e atualize o segredo do backend. Mantenha a confirmação de e-mail habilitada e restrinja as URLs de redirecionamento de autenticação aos domínios usados pelo projeto.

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

Instale as dependências a partir do lockfile:

```bash
npm ci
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

Instale as dependências a partir do lockfile:

```bash
npm ci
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
| `DB_SSL_CA` | Certificado CA PEM fornecido pelo provedor PostgreSQL, quando necessário; no Render, use `\n` para representar quebras de linha na variável. |
| `DB_SSL_REJECT_UNAUTHORIZED` | Valida o certificado TLS do PostgreSQL. Mantenha `true`; desligar essa validação reduz a segurança e não é a correção recomendada. |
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
| `VITE_API_URL` | URL base primária da API incluindo `/api`. Localmente use `/api`; na Vercel informe a URL pública completa do backend principal. |
| `VITE_API_FALLBACK_URL` | URL opcional de reserva incluindo `/api`, usada automaticamente se o backend primário estiver indisponível. |

**Importante:** nunca envie arquivos `.env`, senhas, tokens ou chaves privadas para o GitHub. Utilize valores próprios para cada ambiente e não mantenha credenciais padrão em produção.
Gere `JWT_SECRET` com pelo menos 32 bytes aleatórios (por exemplo, `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`), guarde-o somente no gerenciador de segredos do ambiente e faça a rotação com controle: tokens JWT existentes deixarão de funcionar quando a chave mudar. As chaves `VITE_FIREBASE_*` são incorporadas ao bundle e não devem ser tratadas como segredos; restrinja seu uso no Firebase por domínio, APIs e regras.

### <samp> Segurança em produção e manutenção </samp>

- O frontend publicado na Vercel recebe HTTPS pela plataforma; os backends no Render e Railway também devem ficar atrás dos proxies confiáveis das plataformas, que encerram TLS e enviam `X-Forwarded-Proto: https`. `trust proxy = 1` pressupõe exatamente um proxy confiável entre a Internet e o Express. Confirme essa topologia ao mudar de hospedagem. A API não redireciona HTTP para HTTPS para evitar loops no proxy.
- A Vercel publica HSTS no frontend. A API define HSTS por um ano somente em produção quando `req.secure` indica HTTPS através do proxy. Não se usa `includeSubDomains` nem `preload` para não impor HTTPS a domínios que possam ter outra configuração. O frontend também publica CSP, MIME sniffing, proteção contra framing e Referrer-Policy. A CSP permite os hosts necessários para Firebase/Google Auth (incluindo reCAPTCHA), OpenStreetMap/Nominatim, Leaflet, Supabase, Google Fonts e Font Awesome; estilos inline são permitidos para Leaflet e componentes com estilos dinâmicos. Se `VITE_API_URL` apontar para outro host, inclua somente esse host em `connect-src` em `frontend/vercel.json`. Revise a CSP ao adicionar integrações.
- Para failover automático do Render para o Railway, configure nas variáveis do projeto Vercel `VITE_API_URL` com a URL real do backend principal no Render e `VITE_API_FALLBACK_URL` com a URL real do backend reserva no Railway, ambas incluindo `/api` (por exemplo, `https://<servico-real>.onrender.com/api` e `https://<servico-real>.up.railway.app/api`). Não use apenas o domínio da plataforma: cada URL deve apontar para o serviço CityOn. Se uma chamada falhar por erro de rede ou resposta HTTP 502/503/504, a aplicação passa a usar o backend reserva; consultas GET/HEAD são repetidas automaticamente. Por segurança, operações que alteram dados não são repetidas automaticamente: a primeira chamada pode ter sido processada antes da conexão cair. Confira se foi concluída antes de reenviá-la; as chamadas seguintes usarão o reserva. A troca permanece ativa até recarregar a página. Ambos os backends precisam executar versões compatíveis e compartilhar o mesmo Supabase, Firebase e demais serviços/dados. Configure `CORS_ORIGIN` em ambos para permitir a origem da Vercel. A variável Vite é incorporada no build: depois de configurar ou trocar URLs, gere um novo deploy do frontend. A CSP permite hosts `*.onrender.com` e `*.up.railway.app`; para domínios próprios, ajuste `connect-src` em `frontend/vercel.json`.
- A conexão PostgreSQL exige TLS e valida o certificado por padrão (`DB_SSL_REJECT_UNAUTHORIZED=true`). Para Supabase, use a string de conexão e o método apresentados em **Connect** no painel do projeto. Se ocorrer `SELF_SIGNED_CERT_IN_CHAIN`, baixe o certificado raiz em **Database Settings → SSL Configuration → Download Certificate** e configure o conteúdo PEM em `DB_SSL_CA` no ambiente privado do backend (represente cada quebra de linha como `\n`). Assim a conexão continua criptografada e a cadeia do servidor é validada. Não desative a validação como correção permanente; `DB_SSL_REJECT_UNAUTHORIZED=false` remove a autenticação do servidor e deve ser evitado.
- Não versione `.env` nem credenciais. O workflow de segurança executa Gitleaks sobre o histórico e `npm audit` nos dois projetos, além do build do frontend e checagem sintática do backend. Dependências devem ser instaladas com `npm ci`; atualize dependências e lockfiles, avalie breaking changes e resolva alertas antes de integrar.
- Vite/Tailwind CSS e React Router foram atualizados para novas versões principais para remover advisories; mantenha os lockfiles revisados e valide rotas, estilos e builds ao atualizar. A exportação XLSX usa ExcelJS; seu UUID transitivo é fixado na linha corrigida por override e deve ser reavaliado quando o pacote for atualizado.
- O backend verifica a revogação do ID token Firebase no login e restringe operações de papéis a `super_admin`. Dados de auditoria de login (e-mail, IP e agente do navegador) continuam armazenados no banco para fins de auditoria; controle o acesso administrativo e defina retenção e descarte conforme a política de privacidade do serviço.
- MFA administrativo e encerramento de todas as sessões/rotação de refresh tokens não fazem parte do fluxo atual: o frontend mantém um JWT bearer de sete dias em `localStorage`, e o backend não tem sessão persistente nem lista de revogação própria para esses JWTs. Um fluxo seguro requer primeiro desenho e migração de sessões/refresh tokens rotativos com revogação e testes; MFA também requer UX de matrícula, recuperação e validação obrigatória da claim/segundo fator antes de emitir o JWT CityOn. Não habilite esses recursos parcialmente.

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
- Auditoria automatizada de dependências e detecção de segredos no CI.
- Política de segurança de conteúdo e HSTS condicionado a HTTPS em produção.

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
