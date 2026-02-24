# Backend Project

API robusta e escalável com NestJS, PostgreSQL (Master-Slave), Redis Cache, Load Balancer e Monitoramento.

## 🚀 Funcionalidades

- ✅ **Autenticação JWT** - Sistema completo com access token, refresh token e logout
- ✅ **CRUD de Tasks** - Gerenciamento de tarefas com proteção de autenticação
- ✅ **Rate Limiting** - Proteção contra abuso com limite de 10 req/min
- ✅ **Camada de Infraestrutura** - Cache Redis centralizado no módulo `infra`
- ✅ **Cache Inteligente** - Redis armazena dados específicos (queries paginadas) com TTL de 5 minutos
- ✅ **Paginação Completa** - API com `page`, `limit`, `total` e `last_page`
- ✅ **Alta Disponibilidade** - 2 instâncias da aplicação + Load Balancer Nginx (least_conn)
- ✅ **Redundância de Dados** - PostgreSQL com replicação Master-Slave (streaming WAL)
- ✅ **Monitoramento** - Prometheus + Grafana com métricas customizadas
- ✅ **Health Checks** - Endpoint de saúde com validação de database e memória
- ✅ **CI/CD** - Pipeline completo com GitHub Actions

## 📋 Requisitos

- **Docker** e **Docker Compose** (recomendado)
- **Node.js 20+** e **npm** (apenas para desenvolvimento local sem Docker)
- **Git** para clonar o repositório

## 🐳 Como Rodar com Docker (Recomendado)

### 1. Clone o repositório
```bash
git clone <seu-repositorio>
cd backend-project
```

### 2. Instale as dependências
```bash
npm install
```

### 3. Certifique-se que o Docker Desktop está rodando
No Windows, inicie o Docker Desktop antes de prosseguir.

### 4. Inicie todos os serviços
```bash
docker-compose up -d --build
```

Aguarde ~30-40 segundos para todos os serviços iniciarem. O comando `-d` roda em background.

### 5. Verifique o status dos containers
```bash
docker-compose ps
```

Todos os containers devem estar com status `healthy` ou `Up`.

### 6. Acesse os serviços

| Serviço | URL | Porta | Descrição |
|---------|-----|-------|-----------|
| **API (Nginx)** | http://localhost:8080 | 8080 | Endpoint principal com Load Balancer |
| **PostgreSQL Master** | localhost:5432 | 5432 | Banco de dados principal (escrita) |
| **PostgreSQL Replica** | localhost:5433 | 5433 | Réplica read-only (leitura) |
| **Redis** | localhost:6379 | 6379 | Cache em memória |
| **Prometheus** | http://localhost:9090 | 9090 | Métricas do sistema |
| **Grafana** | http://localhost:3001 | 3001 | Dashboards (login: `admin` / senha: `admin`) |

### 7. Teste a API
```bash
# Health check
curl http://localhost:8080/health

# Listar usuários (paginado e com cache)
curl http://localhost:8080/users?page=1&limit=5

# Ver métricas Prometheus
curl http://localhost:8080/metrics
```

### 8. Ver logs em tempo real
```bash
# Todos os serviços
docker-compose logs -f

# Apenas aplicações
docker-compose logs -f app1 app2

# Apenas banco de dados
docker-compose logs -f db db_replica
```

### 9. Parar os serviços
```bash
# Parar mantendo dados
docker-compose down

# Parar e remover volumes (dados serão perdidos)
docker-compose down -v
```

### 10. Resolver problemas comuns

**Erro de conexão ao Docker:**
- Certifique-se que o Docker Desktop está rodando

**Containers não ficam saudáveis:**
```bash
# Recrie os containers
docker-compose down
docker-compose up -d --build
```

**Erro de porta já em uso:**
```bash
# Verifique portas em uso
netstat -ano | findstr "8080"
netstat -ano | findstr "5432"
```

## 🛠️ Como Rodar Manualmente (Desenvolvimento)

### 1. Instale as dependências
```bash
npm install
```

### 2. Configure PostgreSQL e Redis

Instale localmente ou use Docker:
```bash
# PostgreSQL
docker run -d --name postgres -p 5432:5432 -e POSTGRES_PASSWORD=postgres postgres:15

# Redis
docker run -d --name redis -p 6379:6379 redis:7
```

### 3. Configure variáveis de ambiente

Crie um arquivo `.env`:
```env
DB_HOST=localhost
DB_USER=postgres
DB_PASS=postgres
DB_NAME=backend_project
REDIS_HOST=localhost
```

### 4. Inicie a aplicação
```bash
# Modo desenvolvimento (hot reload)
npm run start:dev

# Modo produção
npm run build
npm run start:prod
```

Acesse: http://localhost:3000

## 📦 Arquitetura do Sistema

### Containers Docker
```
┌─────────────────────────────────────────────────────────────────┐
│                     Docker Compose Network                      │
│                                                                 │
│  ┌─────────────┐     ┌──────────────┐     ┌─────────────┐     │
│  │   app1      │     │    app2      │     │   nginx     │     │
│  │ :3000       │────▶│   :3000      │◀────│   :8080     │     │
│  │ (NestJS)    │     │  (NestJS)    │     │ (lb: least) │     │
│  └──────┬──────┘     └──────┬───────┘     └─────────────┘     │
│         │                   │                                   │
│         └─────────┬─────────┘                                   │
│                   │                                             │
│         ┌─────────┴────────┬──────────────────┐               │
│         ▼                  ▼                  ▼               │
│  ┌─────────────┐   ┌──────────────┐  ┌──────────────┐       │
│  │   redis     │   │  backend_db  │  │  prometheus  │       │
│  │   :6379     │   │  :5432       │  │    :9090     │       │
│  │  (Cache)    │   │ (Master)     │  │  (Metrics)   │       │
│  └─────────────┘   └──────┬───────┘  └──────────────┘       │
│                           │                                   │
│                           │ WAL Replication                   │
│                           ▼                                   │
│                   ┌──────────────┐    ┌──────────────┐       │
│                   │ db_replica   │    │   grafana    │       │
│                   │   :5433      │    │    :3001     │       │
│                   │ (Read-only)  │    │ (Dashboard)  │       │
│                   └──────────────┘    └──────────────┘       │
└─────────────────────────────────────────────────────────────────┘
```

### Diagrama de Fluxo de Requisição
```
┌─────────────┐
│   Cliente   │
└──────┬──────┘
       │
       ▼
┌─────────────────────────────┐
│  NGINX Load Balancer :8080  │  ← Distribui requisições
│    (algoritmo: least_conn)  │
└──────────┬──────────────────┘
           │
    ┌──────┴──────┐
    ▼             ▼
┌────────┐    ┌────────┐
│  app1  │    │  app2  │          ← 2 instâncias NestJS
│ :3000  │    │ :3000  │             com autenticação JWT
└───┬────┘    └───┬────┘
    │             │
    └──────┬──────┘
           │
    ┌──────┴──────────┐
    ▼                 ▼
┌─────────┐     ┌──────────────┐
│  Redis  │     │  PostgreSQL  │
│ :6379   │     │              │
│ Cache   │     │  Master      │  ← Escritas (INSERT/UPDATE/DELETE)
│ 5min TTL│     │  :5432       │  ← Autenticação, Users, Tasks
└─────────┘     └──────┬───────┘
                       │
                       │ WAL Streaming Replication
                       ▼
                ┌──────────────┐
                │  PostgreSQL  │
                │  Replica     │  ← Leituras (SELECT)
                │  :5433       │  ← Queries de listagem
                └──────────────┘
```

### 🔄 Fluxo de uma Requisição

#### Requisição sem Autenticação (Health Check, Metrics)
1. **Cliente** faz `GET /health`
2. **Nginx** escolhe entre app1 ou app2 (menor carga)
3. **App** executa verificação de saúde e retorna status

#### Requisição com Autenticação (Users, Tasks)
1. **Cliente** faz `GET /users?page=1&limit=5` com header `Authorization: Bearer {token}`
2. **Nginx** escolhe entre app1 ou app2 (menor carga)
3. **App** valida JWT token com `JwtAuthGuard`
4. **Throttler** verifica rate limit (10 req/min)
5. **App** verifica cache no **Redis**
   - ✅ **Cache HIT**: retorna imediatamente (~5ms)
   - ❌ **Cache MISS**: consulta banco ⬇️
6. **App** cria QueryRunner para o **Slave (Réplica)**
7. **Réplica PostgreSQL** executa SELECT e retorna dados
8. **App** salva no **Redis** (TTL 300s) e retorna resposta
9. Próxima requisição idêntica usa o cache!

#### Fluxo de Autenticação
1. **Cliente** faz `POST /auth/register` com email e senha
2. **App** cria credencial (senha bcrypt) e usuário no **Master DB**
3. **Cliente** faz `POST /auth/login` com credenciais
4. **App** valida senha, gera access_token e refresh_token
5. **Cliente** usa access_token nas requisições protegidas
6. Quando access_token expira, usa `POST /auth/refresh` com refresh_token
7. `POST /auth/logout` invalida o refresh_token

### 📂 Estrutura do Código

```
src/
├── auth/
│   ├── auth.controller.ts           # Endpoints de autenticação
│   ├── auth.service.ts              # Lógica de login, register, refresh
│   ├── auth.module.ts               # Módulo de autenticação
│   ├── dto/
│   │   ├── login.dto.ts             # Validação de login
│   │   ├── register.dto.ts          # Validação de registro
│   │   ├── refresh.dto.ts           # Validação de refresh token
│   │   └── logout.dto.ts            # Validação de logout
│   ├── entities/
│   │   ├── user-credential.entity.ts # Credenciais de usuário
│   │   └── refresh-token.entity.ts  # Tokens de refresh
│   ├── guards/
│   │   └── jwt-auth.guard.ts        # Guard de autenticação JWT
│   ├── strategies/
│   │   └── jwt.strategy.ts          # Estratégia Passport JWT
│   └── decorators/
│       └── current-user.decorator.ts # Decorator para obter usuário atual
├── tasks/
│   ├── tasks.controller.ts          # Endpoints de tarefas
│   ├── tasks.service.ts             # Lógica de negócio de tasks
│   ├── tasks.module.ts              # Módulo de tasks
│   ├── task.entity.ts               # Modelo TypeORM para tasks
│   └── dto/
│       ├── create-task.dto.ts       # Validação para criar task
│       └── update-task.dto.ts       # Validação para atualizar task
├── users/
│   ├── users.controller.ts          # Endpoints HTTP de usuários
│   ├── users.service.ts             # Lógica de negócio + cache + réplica
│   ├── users.service.spec.ts        # Testes unitários
│   ├── users.module.ts              # Módulo de usuários
│   ├── user.entity.ts               # Modelo TypeORM de usuário
│   └── dto/
│       └── pagination-query.dto.ts  # Validação de paginação
├── infra/
│   └── cache.module.ts              # Configuração centralizada do Redis
├── health/
│   ├── health.controller.ts         # Health check endpoint
│   └── health.module.ts             # Módulo de health check
├── metrics/
│   ├── metrics.controller.ts        # Endpoint /metrics
│   ├── prometheus.ts                # Métricas customizadas
│   └── metrics.module.ts            # Módulo de métricas
├── app.module.ts                    # Módulo raiz (importa todos os módulos)
├── main.ts                          # Bootstrap da aplicação
└── ormconfig.ts                     # Configuração TypeORM com replicação
```

## 🔌 Endpoints da API

### Autenticação

#### Registrar Usuário
```http
POST /auth/register
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "senha123"
}
```

#### Login
```http
POST /auth/login
Content-Type: application/json

{
  "email": "user@example.com",
  "password": "senha123"
}
```
**Resposta:**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

#### Refresh Token
```http
POST /auth/refresh
Content-Type: application/json

{
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

#### Logout
```http
POST /auth/logout
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "refresh_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

### Usuários
```http
GET /users?page=1&limit=10
Authorization: Bearer {access_token}
```
**Resposta:**
```json
{
  "data": [
    {
      "id": 1,
      "email": "user@example.com",
      "createdAt": "2026-02-24T20:00:00.000Z"
    }
  ],
  "total": 1,
  "page": 1,
  "last_page": 1
}
```

**Query Parameters:**
- `page` (opcional, default: 1) - Número da página
- `limit` (opcional, default: 10) - Itens por página

### Tasks

#### Criar Task
```http
POST /tasks
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "title": "Minha tarefa",
  "description": "Descrição da tarefa"
}
```

#### Listar Tasks
```http
GET /tasks
Authorization: Bearer {access_token}
```

#### Atualizar Task
```http
PATCH /tasks/:id
Authorization: Bearer {access_token}
Content-Type: application/json

{
  "title": "Tarefa atualizada",
  "description": "Nova descrição",
  "completed": true
}
```

#### Deletar Task
```http
DELETE /tasks/:id
Authorization: Bearer {access_token}
```

### Health Check
```http
GET /health
```
**Resposta:**
```json
{
  "status": "ok",
  "info": {
    "database": { "status": "up" },
    "memory_heap": { "status": "up" }
  },
  "error": {},
  "details": { ... }
}
```

### Métricas
```http
GET /metrics
```
Retorna métricas no formato Prometheus, incluindo:
- `http_requests_total` - Total de requisições HTTP
- `cache_hits_total` - Cache hits do Redis
- `cache_misses_total` - Cache misses do Redis

### Rate Limiting

Todos os endpoints estão protegidos por rate limiting (throttling):
- **Limite:** 10 requisições por minuto
- Headers de resposta:
  - `X-RateLimit-Limit`: Limite total
  - `X-RateLimit-Remaining`: Requisições restantes
  - `X-RateLimit-Reset`: Tempo até reset (segundos)

## 📊 Monitoramento

### Prometheus (http://localhost:9090)
- Coleta métricas de ambas instâncias (app1 + app2)
- Queries úteis:
  - `rate(http_requests_total[1m])` - Taxa de requisições/segundo
  - `cache_hits_total / (cache_hits_total + cache_misses_total)` - Taxa de cache hit

### Grafana (http://localhost:3001)
- **Login:** `admin` / **Senha:** `admin`
- Datasource Prometheus já configurado
- Crie dashboards customizados

## 🧪 Testes

```bash
# Rodar todos os testes
npm test

# Testes com coverage
npm run test:cov

# Testes em modo watch
npm run test:watch
```

## 📝 Exemplo de Uso Completo

### 1. Registrar um novo usuário
```bash
curl -X POST http://localhost:8080/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"senha123"}'
```

### 2. Fazer login
```bash
curl -X POST http://localhost:8080/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"senha123"}'
```

Resposta:
```json
{
  "access_token": "eyJhbGc...",
  "refresh_token": "eyJhbGc..."
}
```

### 3. Criar uma task (use o access_token)
```bash
curl -X POST http://localhost:8080/tasks \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer eyJhbGc..." \
  -d '{"title":"Minha primeira task","description":"Descrição da task"}'
```

### 4. Listar tasks
```bash
curl -X GET http://localhost:8080/tasks \
  -H "Authorization: Bearer eyJhbGc..."
```

### 5. Listar usuários (com paginação e cache)
```bash
curl -X GET "http://localhost:8080/users?page=1&limit=10" \
  -H "Authorization: Bearer eyJhbGc..."
```

### 6. Refresh do token (quando access_token expirar)
```bash
curl -X POST http://localhost:8080/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refresh_token":"eyJhbGc..."}'
```

### 7. Logout
```bash
curl -X POST http://localhost:8080/auth/logout \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer eyJhbGc..." \
  -d '{"refresh_token":"eyJhbGc..."}'
```

## 🔧 Scripts Disponíveis

### NPM Scripts
```bash
npm install            # Instala dependências
npm run start          # Inicia em produção
npm run start:dev      # Inicia com hot reload
npm run start:prod     # Inicia otimizado para produção
npm run build          # Compila TypeScript
npm run test           # Executa testes
npm run test:cov       # Testes com cobertura
```

### Docker Compose Commands
```bash
# Iniciar serviços
docker-compose up -d --build          # Build e inicia em background
docker-compose up                     # Inicia com logs no terminal

# Verificar status
docker-compose ps                     # Lista containers e status
docker-compose logs -f                # Ver logs em tempo real
docker-compose logs -f app1 app2      # Logs apenas das apps

# Gerenciar containers
docker-compose restart app1 app2      # Reinicia aplicações
docker-compose stop                   # Para todos os containers
docker-compose down                   # Para e remove containers
docker-compose down -v                # Para, remove containers e volumes

# Executar comandos dentro de containers
docker-compose exec app1 sh           # Acessa shell do app1
docker-compose exec db psql -U postgres  # Acessa PostgreSQL CLI
docker-compose exec redis redis-cli   # Acessa Redis CLI

# Rebuild apenas um serviço
docker-compose up -d --build app1     # Rebuild apenas app1
```

### Comandos Úteis de Debug
```bash
# Ver logs de erro
docker-compose logs --tail=50 app1 app2

# Inspecionar rede
docker network inspect backend-project_default

# Ver variáveis de ambiente de um container
docker-compose exec app1 env

# Verificar conectividade
docker-compose exec app1 ping db
docker-compose exec app1 ping redis

# Monitorar recursos
docker stats

# Limpar sistema Docker
docker system prune -a --volumes      # CUIDADO: Remove tudo!
```

## 🚢 CI/CD

Pipeline GitHub Actions configurado (`.github/workflows/ci-cd.yml`):

- ✅ **Build** - Compila o código TypeScript
- ✅ **Lint** - Verifica padrões de código
- ✅ **Test** - Executa testes unitários
- ✅ **Docker Build** - Constrói imagem Docker
- ✅ **Deploy Simulado** - Valida que a build funciona

Executado automaticamente a cada push ou pull request na branch `main`.

## 📝 Notas Técnicas

### Autenticação e Segurança
- Senhas armazenadas com **bcrypt** (hash + salt automático)
- Access tokens JWT com expiração configurável
- Refresh tokens armazenados no banco para revogação
- Guards JWT protegem rotas que necessitam autenticação
- Rate limiting global (10 requisições/minuto por IP)

### Variáveis de Ambiente
O projeto suporta as seguintes variáveis de ambiente:

```env
# Database
DB_HOST=db                    # Host do PostgreSQL master
DB_REPLICA_HOST=db_replica    # Host do PostgreSQL replica
DB_USER=postgres              # Usuário do banco
DB_PASS=postgres              # Senha do banco
DB_NAME=backend_project       # Nome do banco

# Redis
REDIS_HOST=redis              # Host do Redis
REDIS_PORT=6379               # Porta do Redis

# Application
APP_INSTANCE=1                # ID da instância (1 ou 2)
NODE_ENV=production           # Ambiente (development/production)

# JWT (opcional - usa defaults se não definido)
JWT_SECRET=your-secret-key    # Chave secreta para JWT
JWT_EXPIRES_IN=1h             # Expiração do access token
```

### Replicação PostgreSQL
- Utiliza **streaming replication** via WAL (Write-Ahead Log)
- Réplica em modo **hot standby** (read-only)
- Queries de leitura usam `createQueryRunner('slave')` para rotear para a réplica
- Sincronização automática e contínua
- Apenas app1 (APP_INSTANCE=1) executa sincronização de schema

### Cache Redis
- TTL padrão: **300 segundos** (5 minutos)
- Cache por página: chave formato `users_page_1_limit_10`
- Métricas de hits/misses expostas no `/metrics`
- Invalidação automática por TTL

### Load Balancer Nginx
- Algoritmo: **least_conn** (envia para instância com menos conexões)
- Health check automático das instâncias a cada 30s
- Timeout de requisição: 60s
- Balanceamento entre app1 e app2

### Docker Multi-Stage Build
- Imagem otimizada baseada em `node:20-alpine`
- Build em camadas para melhor cache
- Apenas produção na imagem final (sem devDependencies)
- Healthcheck nativo com wget

## 🤝 Contribuição

1. Faça um fork do projeto
2. Crie uma branch para sua feature (`git checkout -b feature/nova-funcionalidade`)
3. Commit suas mudanças (`git commit -m 'Adiciona nova funcionalidade'`)
4. Push para a branch (`git push origin feature/nova-funcionalidade`)
5. Abra um Pull Request

---

**Desenvolvido com NestJS e TypeScript**
