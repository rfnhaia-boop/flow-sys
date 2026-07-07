FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS base
WORKDIR /app
EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY ["BarberShop.API/BarberShop.API.csproj", "BarberShop.API/"]
COPY ["BarberShop.Application/BarberShop.Application.csproj", "BarberShop.Application/"]
COPY ["BarberShop.Domain/BarberShop.Domain.csproj", "BarberShop.Domain/"]
COPY ["BarberShop.Infrastructure/BarberShop.Infrastructure.csproj", "BarberShop.Infrastructure/"]
RUN dotnet restore "BarberShop.API/BarberShop.API.csproj"
COPY . .
RUN dotnet publish "BarberShop.API/BarberShop.API.csproj" -c Release -o /app/publish

FROM base AS final
WORKDIR /app
COPY --from=publish /app/publish .
RUN mkdir -p wwwroot/uploads
ENTRYPOINT ["dotnet", "BarberShop.API.dll"]
