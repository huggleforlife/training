const {createServer} = require('node:http');
const {readFile} = require('node:fs/promises');
const {resolve} = require('node:path');

const root = resolve(__dirname, '..');
const types = new Map([
  ['index.html','text/html'], ['manifest.webmanifest','application/manifest+json'],
  ['training.css','text/css'], ...['sw','app','legacy','catalog','training','poses'].map(x=>[x+'.js','text/javascript']),
  ...[180,192,512].map(x=>['icon-'+x+'.png','image/png']),
]);
createServer(async (req,res) => {
  const path = new URL(req.url,'http://localhost').pathname;
  const file = path === '/training/' ? 'index.html' : path.split('/').at(-1);
  if (path.startsWith('/training/') && types.has(file)) {
    try {
      const data = await readFile(resolve(root,file));
      res.writeHead(200,{'Content-Type':types.get(file),'Cache-Control':'no-store'});
      res.end(data);
      return;
    } catch (error) {
      if (error.code !== 'ENOENT') {
        res.writeHead(500).end();
        return;
      }
    }
  }
  res.writeHead(404).end();
}).listen(4173,'127.0.0.1',() => console.log('http://127.0.0.1:4173/training/'));
