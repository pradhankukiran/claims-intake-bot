FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY Shared/MgaClaims.Contracts/MgaClaims.Contracts.csproj Shared/MgaClaims.Contracts/
COPY Services/MgaClaims.NotificationService/MgaClaims.NotificationService.csproj Services/MgaClaims.NotificationService/
RUN dotnet restore Services/MgaClaims.NotificationService/MgaClaims.NotificationService.csproj

COPY Shared/ Shared/
COPY Services/MgaClaims.NotificationService/ Services/MgaClaims.NotificationService/
RUN dotnet publish Services/MgaClaims.NotificationService/MgaClaims.NotificationService.csproj \
    -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
USER $APP_UID
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "MgaClaims.NotificationService.dll"]
