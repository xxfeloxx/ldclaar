# LAAR Tracking Pack

Portal básico para consultar tracking de guías LAAR Courier desde servidor propio.

## 1. Requisitos

- Node.js 18 o superior
- Servidor VPS, hosting Node.js o computador local

## 2. Instalación local

```bash
npm install
cp .env.example .env
npm start
```

Luego abre:

```txt
http://localhost:3000
```

## 3. Configuración

Edita el archivo `.env`:

```env
PORT=3000
LAAR_USERNAME=tu_usuario
LAAR_PASSWORD=tu_password
LAAR_LOGIN_URL=https://api.laarcourier.com:9747/api/Login/authenticate
LAAR_TRACKING_URL=https://api.laarcourier.com:9746/guias/v4
```

## 4. Subir a servidor propio

### Opción con PM2

```bash
npm install -g pm2
npm install
cp .env.example .env
nano .env
pm2 start server.js --name laar-tracking
pm2 save
pm2 startup
```

### Nginx como proxy

Ejemplo de bloque:

```nginx
server {
    listen 80;
    server_name tudominio.com;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

## 5. HTTPS con Certbot

```bash
sudo apt install certbot python3-certbot-nginx -y
sudo certbot --nginx -d tudominio.com
```

## 6. API interna

Consultar guía:

```txt
GET /api/tracking/NUMERO_GUIA
```

Estado del servidor:

```txt
GET /api/health
```
