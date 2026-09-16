# 🏙️ CityOn — Plataforma de Monitoramento Urbano

Sistema colaborativo para reporte e acompanhamento de problemas urbanos (buracos, lixo, enchentes, iluminação, vandalismo).

---

## 🗂️ Estrutura

```
cidadeativa/
├── backend/        # Node.js + Express + Sequelize
├── frontend/       # React + Vite + Tailwind
└── database/       # schema.sql
```

---

## 🚀 Instalação e execução

### 1. Banco de dados (PostgreSQL)

```bash
# Criar o banco com encoding UTF-8 para aceitar acentos e caracteres especiais
createdb --encoding=UTF8 cidadeativa
# ou dentro do psql:
# CREATE DATABASE cidadeativa WITH ENCODING 'UTF8';

# Rodar o schema
psql -U postgres -d cidadeativa -f database/schema.sql
```

Isso cria o banco `cidadeativa` com todas as tabelas, dados iniciais e um admin padrão:
super-admin:
- **Email:** `admin@cidadeativa.com`
- **Senha:** `password` *(troque imediatamente em produção)*

admin_status:
- **Email:** `admin.status@cidadeativa.com`
- **Senha:** `password`

---

### 2. Backend

```bash
cd backend
npm install

# Configure o .env com as credenciais do PostgreSQL
# DB_HOST, DB_PORT=5432, DB_NAME, DB_USER=postgres, DB_PASS, JWT_SECRET

npm run dev
# API disponível em http://localhost:3001
```

#### Variáveis de ambiente (`.env`)

| Variável             | Padrão                  | Descrição                                                                 |
|----------------------|-------------------------|---------------------------------------------------------------------------|
| `PORT`               | `3001`                  | Porta da API                                                              |
| `DB_HOST`            | `localhost`             | Host PostgreSQL                                                           |
| `DB_PORT`            | `5432`                  | Porta PostgreSQL                                                          |
| `DB_NAME`            | `cidadeativa`           | Nome do banco                                                             |
| `DB_USER`            | `postgres`              | Usuário do banco                                                          |
| `DB_PASS`            | —                       | **Obrigatório**                                                            |
| `JWT_SECRET`         | —                       | **Obrigatório** — use algo longo e aleatório                               |
| `JWT_EXPIRES_IN`     | `7d`                    | Expiração do token                                                        |
| `RESEND_API_KEY`     | —                       | Chave da API do Resend (Mantenha apenas no backend)                      |
| `EMAIL_FROM`         | `CityOn <onboarding@resend.dev>` | Endereço remetente usado nos e-mails (verifique o domínio em resend.com/domains em produção)
| `FRONTEND_URL`       | `http://localhost:5173` | URL do frontend (usada nos links de verificação)                         |
| `RESEND_TEST_EMAIL`  | —                       | (Opcional) e-mail de teste para reenviar mensagens quando a conta Resend estiver em modo teste |
| `FIREBASE_PROJECT_ID` | —                      | ID do projeto Firebase usado para validar o login Google |
| `FIREBASE_CLIENT_EMAIL` | —                    | E-mail da conta de serviço Firebase (somente no backend) |
| `FIREBASE_PRIVATE_KEY` | —                     | Chave privada da conta de serviço Firebase (somente no backend) |

Notas:
- Em ambiente de desenvolvimento, se a conta Resend estiver em modo teste, o serviço de e-mail tentará reenviar mensagens para `RESEND_TEST_EMAIL` (se configurado) e registrará o evento nos logs.
- Para enviar e-mails para qualquer destinatário em produção, verifique o domínio no Resend (https://resend.com/domains) e use um `EMAIL_FROM` com esse domínio.

#### Login com Google (Firebase)

1. Crie um projeto em [Firebase](https://console.firebase.google.com/), adicione um app Web e ative **Authentication → Google**.
2. Em **Authentication → Settings → Authorized domains**, inclua o domínio de produção. `localhost` já funciona no desenvolvimento.
3. Copie `frontend/.env.example` para `frontend/.env` e preencha os dados do app Web.
4. Em **Project settings → Service accounts**, gere uma chave privada e preencha as três variáveis `FIREBASE_*` de `backend/.env`. A chave privada é confidencial e nunca deve ir para o frontend ou Git.

O servidor valida o ID token do Firebase e então cria (ou associa por e-mail) a conta local, sempre como `cidadao` para contas novas. Papéis administrativos continuam sendo gerenciados no banco CityOn.

---

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
# Acesse http://localhost:5173
```

O Vite faz proxy para a API automaticamente (`/api` → `http://localhost:3001`).

Copie `frontend/.env.example` para `frontend/.env` e preencha as variáveis do
Firebase apenas se o login com Google estiver habilitado.

---

## 🔑 Endpoints principais

### Auth
| Método | Rota              | Descrição           |
|--------|-------------------|---------------------|
| POST   | `/api/auth/registro` | Cadastro         |
| POST   | `/api/auth/login`    | Login            |
| GET    | `/api/auth/perfil`   | Perfil (JWT)     |

### Ocorrências
| Método | Rota                           | Descrição                    |
|--------|--------------------------------|------------------------------|
| GET    | `/api/ocorrencias`             | Listar (filtros: status, categoria, q) |
| GET    | `/api/ocorrencias/:id`         | Detalhe                      |
| POST   | `/api/ocorrencias`             | Criar (multipart/form-data)  |
| GET    | `/api/ocorrencias/minhas`      | Do usuário autenticado       |
| POST   | `/api/ocorrencias/classificar` | IA mock — sugestão de categoria |

### Admin (requer papel `admin` ou `super_admin`)
| Método | Rota                                    | Descrição           |
|--------|-----------------------------------------|---------------------|
| GET    | `/api/admin/stats`                      | Contadores gerais   |
| GET    | `/api/admin/graficos`                   | Dados para gráficos |
| GET    | `/api/admin/ocorrencias`                | Listagem completa   |
| PATCH  | `/api/admin/ocorrencias/:id/status`     | Atualizar status    |
| POST   | `/api/admin/ocorrencias/:id/chamado-exclusao` | Abrir chamado para exclusão |
| GET    | `/api/admin/chamados-exclusao`          | Lista chamados de exclusão (somente super_admin) |
| PATCH  | `/api/admin/ocorrencias/:id`            | Editar ocorrência (somente super_admin) |
| DELETE | `/api/admin/ocorrencias/:id`            | Excluir ocorrência (somente super_admin) |
| GET    | `/api/admin/categorias`                 | Lista categorias    |
| GET    | `/api/admin/status`                     | Lista status        |
| GET    | `/api/admin/bairros`                    | Lista bairros       |

### Papel e permissões
- `cidadao`: reporta e acompanha ocorrências.
- `admin`: atualiza status e pode abrir chamado para exclusão, mas não pode editar descrição nem remover ocorrências.
- `super_admin`: administrador do sistema, com acesso completo de edição e exclusão.

---


## 🗺️ Mapas

Usa **Leaflet + OpenStreetMap** (gratuito, sem chave de API):
- Marcadores coloridos por status (amarelo, vermelho, azul, verde)
- Clique no mapa para selecionar localização ao reportar
- Filtro por status na página de mapa

---

## 🎨 Status e cores

| Status      | Cor       |
|-------------|-----------|
| Pendente    | `#F59E0B` |
| Urgente     | `#EF4444` |
| Em Análise  | `#3B82F6` |
| Resolvido   | `#10B981` |

---

## 📦 Build produção

```bash
# Frontend
cd frontend && npm run build    # gera ./dist

# Backend (use PM2 ou similar)
cd backend && NODE_ENV=production node server.js
```
