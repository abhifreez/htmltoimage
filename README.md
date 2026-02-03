# HTML to Image API

Minimal Docker service: convert HTML (+ optional CSS) to PNG and get back an image URL. Protected by a static API key.

## Push to GitHub

After creating a new repo on GitHub (empty, no README), run:

```bash
git remote add origin https://github.com/YOUR_USERNAME/htmltoimage.git
git push -u origin main
```

Use your repo URL and branch name if different.

## Build

```bash
docker build -t htmltoimage .
```

## Run

```bash
docker run -e API_KEY=1234567 -p 3000:3000 htmltoimage
```

With a custom base URL (for correct links when behind a proxy or different host):

```bash
docker run -e API_KEY=1234567 -e BASE_URL=https://img.example.com -p 3000:3000 htmltoimage
```

## API

Request body is **form data** (`application/x-www-form-urlencoded`). Fields: `html` (required), `css`, `viewport_width`, `viewport_height` (optional).

**Create image (returns URL)**

```bash
curl -X POST http://localhost:3000/image \
  -H "Authorization: Bearer 1234567" \
  -d "html=<h1>Hello</h1>"
```

Response: `{"url":"http://localhost:3000/images/<id>.png"}`

**With CSS**

```bash
curl -X POST http://localhost:3000/image \
  -H "Authorization: Bearer 1234567" \
  -d "html=<h1>Hello</h1>" \
  -d "css=h1{color:red;}"
```

**With viewport size** (optional `viewport_width`, `viewport_height`; default 1200×630)

```bash
curl -X POST http://localhost:3000/image \
  -H "Authorization: Bearer 1234567" \
  -d "html=<h1>Hello</h1>" \
  -d "viewport_width=800" \
  -d "viewport_height=600"
```

For HTML or CSS with special characters, use `--data-urlencode`:

```bash
curl -X POST http://localhost:3000/image \
  -H "Authorization: Bearer 1234567" \
  --data-urlencode "html=<h1>Hello &amp; world</h1>" \
  --data-urlencode "css=h1{color:red;}"
```

**Download image from URL**

```bash
curl -o out.png "http://localhost:3000/images/<id>.png"
```

## Environment

| Variable   | Default              | Description                          |
| ---------- | -------------------- | ------------------------------------ |
| `API_KEY`  | (required)           | Static key for `Authorization: Bearer <key>` |
| `PORT`     | `3000`               | Server port                           |
| `BASE_URL` | `http://localhost:PORT` | Base URL used in the returned image URL |

Copy `.env.example` to `.env` and set `API_KEY` for local runs (without Docker).

---

## Production deployment

### What you need on the production machine

1. **Docker** (and optionally Docker Compose).
2. **This app** — either:
   - **Option A:** Copy the project folder and build on the server, or  
   - **Option B:** Build the image on your dev machine, push to a registry, and pull on the server.

### Files to copy (if building on the server)

Copy the whole project (or at least these files):

| File / folder   | Purpose                    |
|-----------------|----------------------------|
| `Dockerfile`    | Build image                |
| `package.json`  | Dependencies               |
| `server.js`     | App code                   |
| `docker-compose.yml` | Optional; run with one command |
| `.env.example` | Reference for env vars    |

You do **not** need to copy `node_modules` or `.env` — the image is built inside Docker.

### Environment on production

Set these when running the container:

| Variable   | Example / note |
|-----------|-----------------|
| `API_KEY` | Use a strong secret (not `1234567`) in production. |
| `BASE_URL`| Public URL users will hit, e.g. `https://img.yourdomain.com`. Required so the returned image URLs work. |
| `PORT`    | Optional; default `3000`. Match the port you expose. |

### Run the container

**With Docker:**

```bash
docker build -t htmltoimage .
docker run -d \
  --name htmltoimage \
  --restart unless-stopped \
  -p 3000:3000 \
  -e API_KEY="your-production-secret" \
  -e BASE_URL="https://img.yourdomain.com" \
  htmltoimage
```

**With Docker Compose** (create a `.env` on the server with `API_KEY` and `BASE_URL`):

```bash
API_KEY=your-production-secret BASE_URL=https://img.yourdomain.com docker compose up -d --build
```

### Optional: reverse proxy and HTTPS

- Put **Nginx**, **Caddy**, or another reverse proxy in front.
- Proxy `https://img.yourdomain.com` to `http://localhost:3000`.
- Terminate SSL at the proxy (e.g. Let’s Encrypt). The app itself stays HTTP on one port.

### Checklist

- [ ] Docker (and optionally Docker Compose) installed on the server.
- [ ] Project or image on the server; image built (or pulled).
- [ ] `API_KEY` set to a strong secret.
- [ ] `BASE_URL` set to the public URL (e.g. `https://img.yourdomain.com`).
- [ ] Container run with `--restart unless-stopped` (or Compose equivalent).
- [ ] Firewall allows only the ports you need (e.g. 80/443 for the proxy, not 3000 if behind proxy).
- [ ] (Recommended) Reverse proxy with HTTPS so image URLs use `https://`.
