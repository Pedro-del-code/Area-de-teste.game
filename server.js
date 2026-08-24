// Servidor estático simples — serve a pasta /public.
// O Render.com injeta a porta correta na variável de ambiente PORT.
const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));

// Qualquer rota não encontrada volta para o index (SPA simples de uma página).
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Câmara de testes rodando em http://localhost:${PORT}`);
});
