const { app, BrowserWindow } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const TIPOS = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
  '.data': 'application/octet-stream'
};

function crearServidor(){
  return new Promise(function(resolver){
    const servidor = http.createServer(function(req, res){
      let ruta = decodeURIComponent(req.url.split('?')[0]);
      if(ruta === '/') ruta = '/index.html';
      const archivo = path.join(__dirname, ruta);
      fs.readFile(archivo, function(err, datos){
        if(err){ res.writeHead(404); return res.end('no'); }
        res.writeHead(200, { 'Content-Type': TIPOS[path.extname(archivo)] || 'application/octet-stream' });
        res.end(datos);
      });
    });
    servidor.listen(0, '127.0.0.1', function(){
      resolver(servidor.address().port);
    });
  });
}

app.whenReady().then(async function(){
  const puerto = await crearServidor();
  const ventana = new BrowserWindow({
    width: 1200,
    height: 800,
    title: 'SQL Journey Arcade',
    icon: path.join(__dirname, 'icon.png'),
    autoHideMenuBar: true
  });
  ventana.loadURL('http://127.0.0.1:' + puerto + '/');
});

app.on('window-all-closed', function(){ app.quit(); });
