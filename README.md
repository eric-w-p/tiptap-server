# tiptap-server

基于 `@hocuspocus/server` 的 Tiptap 协作 WebSocket 服务。

## 本地开发

```bash
npm install
cp .env.example .env
npm run dev
```

默认服务地址：

```text
ws://localhost:1234
```

健康检查：

```text
http://localhost:1234/health
```

## 环境变量

复制 `.env.example` 为 `.env`，然后按实际环境修改：

```env
HOST=0.0.0.0
PORT=1234
HEALTH_PATH=/health
POSTGRES_DB=tiptap
POSTGRES_USER=tiptap
POSTGRES_PASSWORD=change-this-password
DATABASE_URL=postgres://tiptap:change-this-password@postgres:5432/tiptap
DATABASE_SSL=false
```

`POSTGRES_DB`、`POSTGRES_USER`、`POSTGRES_PASSWORD` 用来创建 Docker 里的 PostgreSQL 数据库。`DATABASE_URL` 是后端连接 PostgreSQL 的地址，其中的用户名、密码和数据库名需要与上面三个值保持一致。

使用 Supabase、Render、Railway 等云数据库时，通常需要把 `DATABASE_SSL` 设为 `true`。使用本项目的 Docker Compose 本机数据库时，保持 `false`。

## 构建与运行

```bash
npm run build
npm start
```

## 前端连接示例

```ts
import Collaboration from '@tiptap/extension-collaboration'
import CollaborationCursor from '@tiptap/extension-collaboration-cursor'
import { HocuspocusProvider } from '@hocuspocus/provider'

const provider = new HocuspocusProvider({
  url: 'ws://localhost:1234',
  name: 'example-document',
})

const extensions = [
  Collaboration.configure({
    document: provider.document,
  }),
  CollaborationCursor.configure({
    provider,
    user: {
      name: 'User',
      color: '#2563eb',
    },
  }),
]
```

## 云服务器部署

### Docker Compose

```bash
cp .env.example .env
docker compose up -d --build
```

这会启动两个容器：

```text
tiptap-server     Node.js 协作服务
tiptap-postgres   PostgreSQL 数据库
```

查看容器状态：

```bash
docker compose ps
```

查看后端日志：

```bash
docker compose logs -f tiptap-server
```

查看数据库日志：

```bash
docker compose logs -f postgres
```

停止服务：

```bash
docker compose down
```

PostgreSQL 数据会保存在 Docker volume `postgres_data` 中。不要随意删除这个 volume，否则文档数据会丢失。

### 单独 Docker 镜像

如果使用外部 PostgreSQL，也可以只运行后端镜像：

```bash
docker build -t tiptap-server .
docker run -d \
  --name tiptap-server \
  --restart unless-stopped \
  -p 1234:1234 \
  --env-file .env \
  tiptap-server
```

### Node + systemd

服务器安装 Node.js 22 后：

```bash
npm ci
cp .env.example .env
npm run build
```

创建 `/etc/systemd/system/tiptap-server.service`：

```ini
[Unit]
Description=Tiptap Hocuspocus Server
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/tiptap-server
EnvironmentFile=/opt/tiptap-server/.env
ExecStart=/usr/bin/node dist/server.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

启动服务：

```bash
sudo systemctl daemon-reload
sudo systemctl enable tiptap-server
sudo systemctl start tiptap-server
```

### Nginx 反向代理

```nginx
server {
  server_name your-domain.com;

  location / {
    proxy_pass http://127.0.0.1:1234;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_read_timeout 86400;
  }
}
```

配置 HTTPS 后，前端应使用：

```text
wss://your-domain.com
```

## 说明

当前版本提供基础协作服务、PostgreSQL 持久化和健康检查。生产环境通常还会继续补充鉴权、限流和日志采集。
