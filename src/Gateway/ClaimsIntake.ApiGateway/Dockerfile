FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copy project files and restore
COPY Shared/ClaimsIntake.Contracts/ClaimsIntake.Contracts.csproj Shared/ClaimsIntake.Contracts/
COPY Gateway/ClaimsIntake.ApiGateway/ClaimsIntake.ApiGateway.csproj Gateway/ClaimsIntake.ApiGateway/
RUN dotnet restore Gateway/ClaimsIntake.ApiGateway/ClaimsIntake.ApiGateway.csproj

# Copy source and publish
COPY Shared/ClaimsIntake.Contracts/ Shared/ClaimsIntake.Contracts/
COPY Gateway/ClaimsIntake.ApiGateway/ Gateway/ClaimsIntake.ApiGateway/
RUN dotnet publish Gateway/ClaimsIntake.ApiGateway/ClaimsIntake.ApiGateway.csproj \
    -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

USER $APP_UID

COPY --from=build /app/publish .

EXPOSE 5000
ENV ASPNETCORE_URLS=http://+:5000

ENTRYPOINT ["dotnet", "ClaimsIntake.ApiGateway.dll"]
