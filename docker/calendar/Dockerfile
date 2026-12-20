# Savor My Flavor - calendar (iCal -> JSON) service. See server.ts.
FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33

RUN addgroup -S calendar && adduser -S -G calendar calendar

WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

COPY events.ts calendar-url.ts server.ts ./
USER calendar

EXPOSE 8050
CMD ["npx", "tsx", "server.ts"]
