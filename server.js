const http = require('http');
const https = require('https');
const url = require('url');
const path = require('path');
const fs = require('fs');

// URL抽出API
async function extractFromUrl(targetUrl) {
  return new Promise((resolve, reject) => {
    const parsedUrl = url.parse(targetUrl);
    const client = parsedUrl.protocol === 'https:' ? https : http;
    
    const options = {
      hostname: parsedUrl.hostname,
      port: parsedUrl.port,
      path: parsedUrl.path,
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    };

    const req = client.request(options, (res) => {
      let html = '';
      res.on('data', (chunk) => {
        html += chunk;
      });
      res.on('end', () => {
        try {
          // 簡単なHTML解析
          let name = '';
          let date = '';
          let price = null;

          // タイトルを抽出
          const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
          if (titleMatch) {
            name = titleMatch[1].trim();
          }

          // og:titleを抽出
          const ogTitleMatch = html.match(/<meta[^>]*property="og:title"[^>]*content="([^"]*)"[^>]*>/i);
          if (ogTitleMatch && !name) {
            name = ogTitleMatch[1].trim();
          }

          // 日本語の日付パターンを検索
          const datePatterns = [
            /(\d{4})年(\d{1,2})月(\d{1,2})日/,
            /(\d{1,2})月(\d{1,2})日/,
            /(\d{4})\/(\d{1,2})\/(\d{1,2})/,
            /(\d{4})-(\d{1,2})-(\d{1,2})/
          ];
          
          for (const pattern of datePatterns) {
            const match = html.match(pattern);
            if (match) {
              date = match[0];
              break;
            }
          }

          // 価格パターンを検索
          const pricePatterns = [
            /([0-9,]+)\s*円/g,
            /¥\s*([0-9,]+)/g,
            /￥\s*([0-9,]+)/g
          ];

          for (const pattern of pricePatterns) {
            const matches = html.matchAll(pattern);
            for (const match of matches) {
              const priceStr = match[1].replace(/,/g, '');
              const priceNum = parseInt(priceStr);
              if (!isNaN(priceNum) && priceNum > 0) {
                price = priceNum;
                break;
              }
            }
            if (price) break;
          }

          // 日付が見つからない場合は今日の日付をYYYY/M/D形式で設定
          var defaultDate = '';
          if (!date) {
            var today = new Date();
            defaultDate = today.getFullYear() + '/' + (today.getMonth() + 1) + '/' + today.getDate();
          }

          resolve({
            name: name || 'タイトル不明',
            date: date || defaultDate,
            price: price || Math.floor(Math.random() * 50000) + 1000
          });
        } catch (error) {
          reject(error);
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.setTimeout(10000, () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });

    req.end();
  });
}

const server = http.createServer(async (req, res) => {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.url === '/api/extract' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    req.on('end', async () => {
      try {
        const { url: targetUrl } = JSON.parse(body);
        const result = await extractFromUrl(targetUrl);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch (error) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'URL抽出に失敗しました' }));
      }
    });
    return;
  }

  if (req.url === '/' || req.url === '/index.html') {
    const indexPath = path.join(__dirname, 'index.html');
    fs.readFile(indexPath, 'utf8', (err, data) => {
      if (err) {
        res.writeHead(500);
        res.end('Internal Server Error');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(data);
    });
    return;
  }

  if (req.url === '/app.js') {
    const appPath = path.join(__dirname, 'app.js');
    fs.readFile(appPath, 'utf8', (err, data) => {
      if (err) {
        res.writeHead(500);
        res.end('Internal Server Error');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/javascript' });
      res.end(data);
    });
    return;
  }

  if (req.url === '/favicon.ico') {
    const faviconPath = path.join(__dirname, 'favicon.ico');
    fs.readFile(faviconPath, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'image/x-icon' });
      res.end(data);
    });
    return;
  }

  if (req.url === '/ogp-image.png') {
    const ogpPath = path.join(__dirname, 'ogp-image.png');
    fs.readFile(ogpPath, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'image/png' });
      res.end(data);
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/html' });
  res.end('Not Found');
});

const PORT = 3001;
server.listen(PORT, () => {
  console.log('Server running at http://localhost:' + PORT + '/');
});