FROM rasa/rasa:3.6.21-full
WORKDIR /app

COPY config.yml domain.yml credentials.yml endpoints.yml ./
COPY data/ ./data/

USER root
RUN rasa train
USER 1001

CMD ["run", "--enable-api", "--cors", "*", "--port", "5005"]
