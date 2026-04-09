FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY Shared/ClaimsIntake.Contracts/ClaimsIntake.Contracts.csproj Shared/ClaimsIntake.Contracts/
COPY Services/ClaimsIntake.NotificationService/ClaimsIntake.NotificationService.csproj Services/ClaimsIntake.NotificationService/
RUN dotnet restore Services/ClaimsIntake.NotificationService/ClaimsIntake.NotificationService.csproj

COPY Shared/ Shared/
COPY Services/ClaimsIntake.NotificationService/ Services/ClaimsIntake.NotificationService/
RUN dotnet publish Services/ClaimsIntake.NotificationService/ClaimsIntake.NotificationService.csproj \
    -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
USER $APP_UID
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "ClaimsIntake.NotificationService.dll"]
