FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY Shared/MgaClaims.Contracts/MgaClaims.Contracts.csproj Shared/MgaClaims.Contracts/
COPY Services/MgaClaims.ClaimsService/MgaClaims.ClaimsService.csproj Services/MgaClaims.ClaimsService/
RUN dotnet restore Services/MgaClaims.ClaimsService/MgaClaims.ClaimsService.csproj

COPY Shared/ Shared/
COPY Services/MgaClaims.ClaimsService/ Services/MgaClaims.ClaimsService/
RUN dotnet publish Services/MgaClaims.ClaimsService/MgaClaims.ClaimsService.csproj \
    -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
RUN adduser --disabled-password --gecos "" appuser
USER appuser
COPY --from=build /app/publish .
EXPOSE 8080
ENTRYPOINT ["dotnet", "MgaClaims.ClaimsService.dll"]
