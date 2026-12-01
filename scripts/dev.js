const { spawn } = require('node:child_process')

const isWindows = process.platform === 'win32'
const children = []

const processes = [
  {
    name: 'client',
    command: 'npm',
    args: ['run', 'dev', '--workspace=client', '--', '--host', '127.0.0.1'],
  },
  {
    name: 'server',
    command: 'npm',
    args: ['run', 'dev', '--workspace=server'],
  },
]

for (const processConfig of processes) {
  startProcess(processConfig)
}

function startProcess({ name, command, args }) {
  let stderr = ''

  const child = spawn(command, args, {
    cwd: process.cwd(),
    shell: isWindows,
    stdio: ['inherit', 'pipe', 'pipe'],
  })

  children.push(child)

  child.stdout.on('data', (data) => {
    process.stdout.write(prefixOutput(name, data))
  })

  child.stderr.on('data', (data) => {
    const text = data.toString()
    stderr += text
    process.stderr.write(prefixOutput(name, data))
  })

  child.on('exit', (code) => {
    if (!code) {
      return
    }

    console.error(`[${name}] exited with code ${code}`)
    stopAll()
    process.exit(code)
  })
}

function prefixOutput(name, data) {
  return data
    .toString()
    .split(/\r?\n/)
    .map((line, index, lines) => (line || index < lines.length - 1 ? `[${name}] ${line}` : ''))
    .join('\n')
}

function stopAll() {
  for (const child of children) {
    if (!child.killed) {
      child.kill()
    }
  }
}

process.on('SIGINT', () => {
  stopAll()
  process.exit(0)
})

process.on('SIGTERM', () => {
  stopAll()
  process.exit(0)
})
