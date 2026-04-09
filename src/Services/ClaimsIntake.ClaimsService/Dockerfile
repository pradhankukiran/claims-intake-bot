FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY Shared/ClaimsIntake.Contracts/ClaimsIntake.Contracts.csproj Shared/ClaimsIntake.Contracts/
COPY Services/ClaimsIntake.ClaimsService/ClaimsIntake.ClaimsService.csproj Services/ClaimsIntake.ClaimsService/
RUN dotnet restore Services/ClaimsIntake.ClaimsService/ClaimsIntake.ClaimsService.csproj

COPY Shared/ Shared/
COPY Services/ClaimsIntake.ClaimsService/ Services/ClaimsIntake.ClaimsService/
RUN dotnet publish Services/ClaimsIntake.ClaimsService/ClaimsIntake.ClaimsService.csproj \
    -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
USER $APP_UID
COPY --from=build /app/publish .
EXPOSE 8080
ENTRYPOINT ["dotnet", "ClaimsIntake.ClaimsService.dll"]
