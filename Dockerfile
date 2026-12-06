# Multi-stage cross-platform container for Wallpaper Engine for Antigravity (Pure-Rust CDP Daemon + Media Server)
FROM rust:1.85-slim AS builder
WORKDIR /app
COPY Cargo.toml Cargo.lock ./
COPY src ./src
COPY engine ./engine
COPY themes ./themes
RUN cargo build --release --bin agy-theme --bin agy-theme-daemon \
    && ./target/release/agy-theme build

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates git ffmpeg \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=builder /app/target/release/agy-theme /app/target/release/agy-theme-daemon /app/target/release/
COPY --from=builder /app/dist /app/dist
COPY --from=builder /app/engine /app/engine
COPY --from=builder /app/themes /app/themes

ENV AGY_ROOT_DIR=/app
ENV AGY_CDP_HOST=host.docker.internal
ENV AGY_MEDIA_PORT=47821

EXPOSE 47821
ENTRYPOINT ["/app/target/release/agy-theme"]
CMD ["daemon"]
