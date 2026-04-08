FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copy project files and restore
COPY Shared/MgaClaims.Contracts/MgaClaims.Contracts.csproj Shared/MgaClaims.Contracts/
COPY Gateway/MgaClaims.ApiGateway/MgaClaims.ApiGateway.csproj Gateway/MgaClaims.ApiGateway/
RUN dotnet restore Gateway/MgaClaims.ApiGateway/MgaClaims.ApiGateway.csproj

# Copy source and publish
COPY Shared/MgaClaims.Contracts/ Shared/MgaClaims.Contracts/
COPY Gateway/MgaClaims.ApiGateway/ Gateway/MgaClaims.ApiGateway/
RUN dotnet publish Gateway/MgaClaims.ApiGateway/MgaClaims.ApiGateway.csproj \
    -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

RUN addgroup --system appgroup && adduser --system --ingroup appgroup appuser
USER appuser

COPY --from=build /app/publish .

EXPOSE 5000
ENV ASPNETCORE_URLS=http://+:5000

ENTRYPOINT ["dotnet", "MgaClaims.ApiGateway.dll"]
