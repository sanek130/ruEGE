# server/sandbox/Dockerfile
# Образ для изолированного запуска кода учеников
# Сборка: docker build -t ruege-sandbox server/sandbox/
# Изоляция задаётся флагами docker run в runner.js (no-network, memory, tmpfs, read-only).
# TODO: добавить nsjail или seccomp-профиль для production
# TODO: добавить PascalABC.NET и KuMir когда понадобятся

FROM python:3.11-slim

# Устанавливаем только то, что нужно для решения задач
RUN pip install --no-cache-dir sympy numpy

# Создаём непривилегированного пользователя
RUN useradd -m -u 1001 sandbox
USER sandbox
WORKDIR /tmp/run

# Нет сети, нет записи в /home, tmpfs на /tmp
# Эти ограничения задаются при docker run:
#   --network none
#   --memory=64m
#   --cpus=0.5
#   --read-only
#   --tmpfs /tmp:rw,noexec,nosuid,size=16m
#   --security-opt no-new-privileges
#   -e PYTHONDONTWRITEBYTECODE=1
#   -e PYTHONUNBUFFERED=1

CMD ["python3"]
