require('dotenv').config();

const express = require('express');
const axios = require('axios');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

const LAAR_USERNAME = process.env.LAAR_USERNAME;
const LAAR_PASSWORD = process.env.LAAR_PASSWORD;
const LAAR_LOGIN_URL = process.env.LAAR_LOGIN_URL || 'https://api.laarcourier.com:9747/api/Login/authenticate';
const LAAR_TRACKING_URL = process.env.LAAR_TRACKING_URL || 'https://api.laarcourier.com:9746/guias/v4';

if (!LAAR_USERNAME || !LAAR_PASSWORD) {
  console.warn('ADVERTENCIA: faltan LAAR_USERNAME o LAAR_PASSWORD en el archivo .env');
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));
app.use(express.static(path.join(__dirname, 'public')));

let cachedToken = null;
let tokenExpiresAt = 0;
let loginPromise = null;

function isTokenValid() {
  return cachedToken && Date.now() < tokenExpiresAt;
}

async function authenticate() {
  if (isTokenValid()) return cachedToken;
  if (loginPromise) return loginPromise;

  loginPromise = axios.post(
    LAAR_LOGIN_URL,
    {
      username: LAAR_USERNAME,
      password: LAAR_PASSWORD,
    },
    {
      headers: { 'Content-Type': 'application/json' },
      timeout: 20000,
    }
  )
    .then((response) => {
      if (!response.data || !response.data.token) {
        throw new Error('LAAR no devolvió token. Revisa usuario y contraseña.');
      }
      cachedToken = response.data.token;
      // La documentación indica caducidad de 120 minutos. Usamos 110 por seguridad.
      tokenExpiresAt = Date.now() + 110 * 60 * 1000;
      return cachedToken;
    })
    .finally(() => {
      loginPromise = null;
    });

  return loginPromise;
}

function cleanGuide(rawGuide) {
  return String(rawGuide || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
}

async function getTrackingFromLaar(guide, retry = true) {
  const token = await authenticate();
  try {
    const response = await axios.get(`${LAAR_TRACKING_URL}/${encodeURIComponent(guide)}`, {
      headers: { Authorization: `Bearer ${token}` },
      timeout: 25000,
    });
    return response.data;
  } catch (error) {
    const status = error.response?.status;
    if (status === 401 && retry) {
      cachedToken = null;
      tokenExpiresAt = 0;
      return getTrackingFromLaar(guide, false);
    }
    throw error;
  }
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'LAAR Tracking', time: new Date().toISOString() });
});

app.get('/api/tracking/:guide', async (req, res) => {
  const guide = cleanGuide(req.params.guide);

  if (!guide) {
    return res.status(400).json({ ok: false, message: 'Ingresa un número de guía válido.' });
  }

  try {
    const data = await getTrackingFromLaar(guide);
    res.json({ ok: true, guide, data });
  } catch (error) {
    const status = error.response?.status || 500;
    const laarData = error.response?.data;

    res.status(status).json({
      ok: false,
      guide,
      message: laarData?.message || laarData || error.message || 'No fue posible consultar la guía.',
    });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Servidor listo en http://localhost:${PORT}`);
});
