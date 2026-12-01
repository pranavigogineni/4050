// Start only a loopback-bound, cloud-disabled Ollama process. Model files stay local.
const { spawn } = require('node:child_process');
const path = require('node:path');
const mode = process.argv[2];
if (!['serve', 'pull'].includes(mode)) throw new Error('Use serve or pull.');
const child = spawn('ollama', mode === 'serve' ? ['serve'] : ['pull', 'qwen3:0.6b'], {
  stdio: 'inherit',
  env: { ...process.env, OLLAMA_HOST: '127.0.0.1:11434', OLLAMA_NO_CLOUD: '1',
    OLLAMA_MODELS: path.resolve(__dirname, '../../.local-ai/models'),
    OLLAMA_MAX_LOADED_MODELS: '1', OLLAMA_NUM_PARALLEL: '1' },
});
child.on('error', () => { console.error('Install Ollama first, then retry.'); process.exitCode = 1; });
for (const signal of ['SIGINT','SIGTERM']) process.on(signal, () => child.kill(signal));
child.on('exit', code => { process.exitCode = code || 0; });
