FROM rasa/rasa-sdk:3.6.21
WORKDIR /app

COPY requirements.txt ./
USER root
RUN pip install --no-cache-dir -r requirements.txt
COPY actions.py __init__.py ./actions/
USER 1001

CMD ["start", "--actions", "actions"]
