const express = require('express');
const { spawn } = require('child_process');
const path = require('path');

const app = express();
const port = 3000;

app.use(express.static(__dirname));  // Serve HTML file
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
            if (msg.status === 'success') handler.resolve(msg.result);
            else handler.reject(new Error(msg.error || 'Error'));
          }
        } catch (e) {}
      }
    });
  }

  call(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = 'req_' + (++this.nextId);
      this.pending.set(id, { resolve, reject });

      const payload = JSON.stringify({ id, method, params }) + '\n';
      this.pythonProcess.stdin.write(payload);
    });
  }
}

const bridge = new PythonBridge();

// Wait for Python to start
setTimeout(() => {
  console.log(`🚀 Server running at http://localhost:${port}`);
}, 1500);

// API Route
app.post('/analyze', async (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: "Please enter some text" });

  try {
    const result = await bridge.call('analyze_sentiment', { text });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(port, () => {
  console.log(`✅ Website is ready! Open this link in browser:`);
  console.log(`   http://localhost:${port}`);
});