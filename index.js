const express = require('express');
const { spawn } = require('child_process');
const path = require('path');

const app = express();
const port = 3000;

app.use(express.static(__dirname));
app.use(express.json());

class PythonBridge {
  constructor() {
    this.pythonProcess = spawn('python', [path.join(__dirname, 'sentiment_analyzer.py')], {
      stdio: ['pipe', 'pipe', 'pipe']
    });

    this.buffer = '';
    this.pending = new Map();
    this.nextId = 0;

    this.pythonProcess.stdout.on('data', (chunk) => {
      this.buffer += chunk.toString();
      let boundary;
      while ((boundary = this.buffer.indexOf('\0')) !== -1) {
        const messageStr = this.buffer.slice(0, boundary);
        this.buffer = this.buffer.slice(boundary + 1);

        try {
          const msg = JSON.parse(messageStr);
          const handler = this.pending.get(msg.id);
          if (handler) {
            this.pending.delete(msg.id);
            if (msg.status === 'success') {
              handler.resolve(msg.result);
            } else {
              handler.reject(new Error(msg.error || 'Error'));
            }
          }
        } catch (e) {}
      }
    });

    this.pythonProcess.stderr.on('data', (data) => {
      console.error('[Python]', data.toString().trim());
    });
  }

  call(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = 'req_' + (++this.nextId);
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('Timeout'));
      }, 10000);

      this.pending.set(id, {
        resolve: (r) => { clearTimeout(timeout); resolve(r); },
        reject: (e) => { clearTimeout(timeout); reject(e); }
      });

      const payload = JSON.stringify({ id, method, params }) + '\n';
      this.pythonProcess.stdin.write(payload);
    });
  }
}

const bridge = new PythonBridge();

app.post('/analyze', async (req, res) => {
  try {
    const { text } = req.body;
    const result = await bridge.call('analyze_sentiment_and_entities', { text });
    res.json(result);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(port, () => {
  console.log(`🚀 Server running at http://localhost:${port}`);
});