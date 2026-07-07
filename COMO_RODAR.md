# BarberShop — Sistema de Agendamento para Barbearias

## Pré-requisitos

- [.NET 9 SDK](https://dotnet.microsoft.com/download) (ou .NET 10)
- [Node.js 20+](https://nodejs.org/)
- [SQL Server](https://www.microsoft.com/pt-br/sql-server/) ou [Docker](https://www.docker.com/)

---

## Opção 1 — Rodar com Docker (Recomendado)

```bash
docker-compose up --build
```

Acesse:
- Frontend: http://localhost:3000
- API: http://localhost:7000
- Swagger: http://localhost:7000/swagger

---

## Opção 2 — Rodar localmente

### 1. Configurar o banco de dados

Edite a string de conexão em `BarberShop.API/appsettings.json`:

```json
"ConnectionStrings": {
  "DefaultConnection": "Server=localhost;Database=BarberShopDB;Trusted_Connection=True;TrustServerCertificate=True;"
}
```

### 2. Criar o banco (migrations)

```bash
cd "BarberShop.Infrastructure"
dotnet ef database update --startup-project ../BarberShop.API
```

Ou, se estiver na raiz da solução:

```bash
dotnet ef database update --project BarberShop.Infrastructure --startup-project BarberShop.API
```

### 3. Rodar o Backend

```bash
cd BarberShop.API
dotnet run
```

API disponível em: https://localhost:7000
Swagger: https://localhost:7000/swagger

### 4. Rodar o Frontend

```bash
cd barbershop-frontend
cp .env.example .env
npm install
npm run dev
```

Frontend disponível em: http://localhost:5173

---

## Estrutura do Projeto

```
BARBEARIA RAFA/
├── BarberShop.Domain/          # Entidades e interfaces do domínio
│   ├── Entities/               # User, BarberProfile, Appointment, etc.
│   ├── Enums/                  # Enumerações
│   └── Interfaces/             # IRepository, IUserRepository, etc.
│
├── BarberShop.Application/     # Lógica de negócio
│   ├── DTOs/                   # Objetos de transferência de dados
│   ├── Interfaces/             # IAuthService, IAppointmentService, etc.
│   └── Services/               # AuthService, AppointmentService, WhatsAppService
│
├── BarberShop.Infrastructure/  # Banco de dados e serviços externos
│   ├── Data/                   # AppDbContext + configurações EF Core
│   ├── Repositories/           # Implementações de repositórios
│   └── Services/               # LocalFileStorageService
│
├── BarberShop.API/             # Controllers REST + configuração
│   ├── Controllers/            # Auth, Barbers, Appointments, Posts, Reviews, Dashboard
│   └── Program.cs              # DI, JWT, CORS, Swagger, Rate Limiting
│
└── barbershop-frontend/        # React + TypeScript + Tailwind CSS
    ├── src/
    │   ├── api/                # Axios client + todos os serviços
    │   ├── components/         # Navbar, BarberCard, PostCard, Button, StarRating
    │   ├── contexts/           # AuthContext, ThemeContext
    │   ├── pages/              # HomePage, BarberProfilePage, Dashboard, Appointments
    │   └── types/              # Tipos TypeScript
    └── Dockerfile
```

---

## Funcionalidades Implementadas

### Backend (.NET 10 / ASP.NET Core)
- [x] Autenticação JWT com Refresh Token
- [x] Cadastro separado Cliente / Barbeiro
- [x] CRUD de Serviços
- [x] Sistema de Agendamento com verificação de conflitos
- [x] Slots de horário disponíveis por serviço
- [x] Confirmação / Cancelamento / Reagendamento
- [x] Feed de postagens com curtidas e comentários
- [x] Sistema de Avaliações (1-5 estrelas)
- [x] Dashboard do Barbeiro (métricas, agenda do dia)
- [x] Integração WhatsApp (link wa.me + API opcional)
- [x] Upload de fotos (banner, portfólio, posts)
- [x] Geolocalização do barbeiro
- [x] Busca por cidade, bairro, especialidade e avaliação
- [x] Rate Limiting
- [x] Swagger / OpenAPI
- [x] CORS configurado
- [x] Docker + docker-compose

### Frontend (React + TypeScript + Tailwind)
- [x] Design mobile-first, totalmente responsivo
- [x] Tema claro / escuro
- [x] Feed de barbeiros com busca e filtros
- [x] Feed estilo rede social (posts, likes, comentários)
- [x] Perfil completo do barbeiro
- [x] Fluxo de agendamento integrado (serviço → data → horário)
- [x] Dashboard do barbeiro com agenda diária
- [x] Painel de agendamentos do cliente com avaliação
- [x] Autenticação completa (login, cadastro cliente/barbeiro)
- [x] Notificações toast
- [x] Cache e revalidação automática (React Query)

### Banco de Dados (SQL Server + EF Core)
Entidades:
- Users, BarberProfiles, ClientProfiles
- Services, Appointments
- Availabilities, DaysOff
- Posts, PostPhotos, BarberPhotos
- Likes, Comments, Reviews
- Notifications, Favorites

---

## Configuração do WhatsApp

Para envio automático de mensagens, configure no `appsettings.json`:

```json
"WhatsApp": {
  "ApiUrl": "https://api.z-api.io/instances/SEU_ID/token/SEU_TOKEN/send-text",
  "Token": "seu-token"
}
```

Serviços compatíveis: Z-API, UltraMsg, Evolution API.

Sem configuração, o sistema usa links `wa.me` (funciona sem API).

---

## Deploy no Azure

```bash
# Publicar API no Azure App Service
az webapp up --name barbershop-api --resource-group barbershop-rg --runtime "DOTNET:9"

# Frontend no Azure Static Web Apps ou Container Apps
az staticwebapp create --name barbershop-frontend
```

---

## Variáveis de Ambiente (Produção)

| Variável | Descrição |
|----------|-----------|
| `ConnectionStrings__DefaultConnection` | String de conexão SQL Server |
| `Jwt__Key` | Chave secreta JWT (mínimo 32 chars) |
| `Jwt__Issuer` | Emissor do token |
| `Jwt__Audience` | Audiência do token |
| `WhatsApp__ApiUrl` | URL da API WhatsApp |
| `WhatsApp__Token` | Token da API WhatsApp |
| `BaseUrl` | URL base da API (para URLs de arquivos) |
| `AllowedOrigins` | Origens permitidas CORS (separadas por vírgula) |
