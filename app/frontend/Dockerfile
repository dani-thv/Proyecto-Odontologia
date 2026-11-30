FROM node:24-alpine AS build
WORKDIR /app/frontend
COPY frontend/package.json frontend/pnpm-lock.yaml ./
RUN npm install --global pnpm@10 && pnpm install --frozen-lockfile
COPY frontend/ .
COPY .figma/make/site.json /app/.figma/make/site.json
RUN pnpm build

FROM nginx:stable-alpine
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
