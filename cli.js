#!/usr/bin/env node
/**
 * CLI entry point for `npx sec-command-warning`.
 * Usage:
 *   npx sec-command-warning "rm -rf ./node_modules"
 *   npx sec-command-warning --json "git push --force"
 *   echo "rm -rf /" | npx sec-command-warning --stdin
 */
import { checkWarning, interpretExit } from './check.js'

function help() {
  process.stdout.write(`sec-command-warning — Detect dangerous shell commands

USAGE:
  npx sec-command-warning <command>        Check a command for danger
  npx sec-command-warning --json <cmd>     Output JSON
  npx sec-command-warning --stdin          Read from stdin
  npx sec-command-warning --exit <cmd> <code>  Interpret exit code
  npx sec-command-warning --help           Show this help

EXIT CODES:
  0  — Safe (no warning)
  1  — Medium severity warning
  2  — No command provided

EXAMPLES:
  npx sec-command-warning "git push --force"
  npx sec-command-warning --json "DROP TABLE users;"
  echo "rm -rf /" | npx sec-command-warning --stdin
  npx sec-command-warning --exit "grep foo file.txt" 1
`)
}

async function main() {
  const args = process.argv.slice(2)
  const flags = { json: false, stdin: false, exit: false, help: false, cmd: '' }

  // Parse flags
  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--help': case '-h': flags.help = true; break
      case '--json': flags.json = true; break
      case '--stdin': flags.stdin = true; break
      case '--exit': flags.exit = true; flags.cmd = args[++i]; break
      default:
        if (!flags.cmd) flags.cmd = args[i]
    }
  }

  if (flags.help) { help(); return }

  // === --stdin mode ===
  if (flags.stdin) {
    const chunks = []
    for await (const chunk of process.stdin) chunks.push(chunk)
    const input = Buffer.concat(chunks).toString().trim()
    if (!input) {
      console.log(flags.json ? JSON.stringify({ safe: true, warning: null }) : '✅ No command detected (empty input)')
      return
    }
    const result = checkWarning(input)
    if (flags.json) {
      console.log(JSON.stringify(result))
    } else {
      if (result.warning) {
        console.log(`⚠️  ${result.warning}`)
        process.exit(1)
      } else {
        console.log('✅ No dangerous patterns detected')
      }
    }
    return
  }

  // === --exit mode ===
  if (flags.exit) {
    const code = parseInt(args[args.length - 1], 10)
    const cmd = flags.cmd
    if (!cmd || isNaN(code)) {
      console.error('Usage: sec-command-warning --exit <command> <exitcode>')
      process.exit(2)
    }
    const result = interpretExit(cmd, code, '', '')
    if (flags.json) {
      console.log(JSON.stringify(result))
    } else {
      if (result.message) {
        console.log(`ℹ️  ${result.message}`)
      } else if (!result.isError) {
        console.log('✅ Success (exit 0 or semantic success)')
      }
      process.exit(result.isError ? 1 : 0)
    }
    return
  }

  // === Normal mode ===
  if (!flags.cmd) {
    console.error('⚠️  No command provided. Usage: sec-command-warning "<command>"')
    console.error('   Or pipe: echo "rm -rf /" | sec-command-warning --stdin')
    process.exit(2)
  }

  const result = checkWarning(flags.cmd)
  if (flags.json) {
    console.log(JSON.stringify(result))
  } else {
    if (result.warning) {
      console.log(`⚠️  ⚠️  ⚠️  DANGEROUS COMMAND DETECTED`)
      console.log(`   Command: ${flags.cmd}`)
      console.log(`   Warning: ${result.warning}`)
      process.exit(1)
    } else {
      console.log('✅ Command looks safe')
      process.exit(0)
    }
  }
}

main().catch(e => {
  console.error('Error:', e.message)
  process.exit(2)
})
