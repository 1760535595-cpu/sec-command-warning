const DESTRUCTIVE_PATTERNS = [
  // Git — data loss / hard to reverse
  { pattern: /\bgit\s+reset\s+--hard\b/, warning: '可能丢弃未提交的更改' },
  { pattern: /\bgit\s+push\b[^;&|\n]*[ \t](--force|--force-with-lease|-f)\b/, warning: '可能覆盖远程历史' },
  { pattern: /\bgit\s+clean\b(?![^;&|\n]*(?:-[a-zA-Z]*n|--dry-run))[^;&|\n]*-[a-zA-Z]*f/, warning: '可能永久删除未跟踪文件' },
  { pattern: /\bgit\s+checkout\s+(--\s+)?\.[ \t]*($|[;&|\n])/, warning: '可能丢弃所有工作区更改' },
  { pattern: /\bgit\s+restore\s+(--\s+)?\.[ \t]*($|[;&|\n])/, warning: '可能丢弃所有工作区更改' },
  { pattern: /\bgit\s+stash[ \t]+(drop|clear)\b/, warning: '可能永久删除 stash 变更' },
  { pattern: /\bgit\s+branch\s+(-D[ \t]|--delete\s+--force|--force\s+--delete)\b/, warning: '可能强制删除分支' },
  { pattern: /\bgit\s+(commit|push|merge)\b[^;&|\n]*--no-verify\b/, warning: '可能跳过安全钩子' },
  { pattern: /\bgit\s+commit\b[^;&|\n]*--amend\b/, warning: '可能重写上一次提交' },

  // File deletion
  { pattern: /(^|[;&|\n]\s*)rm\s+-[a-zA-Z]*[rR][a-zA-Z]*f|(^|[;&|\n]\s*)rm\s+-[a-zA-Z]*f[a-zA-Z]*[rR]/, warning: '可能递归强制删除文件' },
  { pattern: /(^|[;&|\n]\s*)rm\s+-[a-zA-Z]*[rR]/, warning: '可能递归删除文件' },
  { pattern: /(^|[;&|\n]\s*)rm\s+-[a-zA-Z]*f/, warning: '可能强制删除文件' },

  // Database
  { pattern: /\b(DROP|TRUNCATE)\s+(TABLE|DATABASE|SCHEMA)\b/i, warning: '可能丢弃或清空数据库对象' },
  { pattern: /\bDELETE\s+FROM\s+\w+[ \t]*(;|"|'|\n|$)/i, warning: '可能删除数据库所有行' },

  // Infrastructure
  { pattern: /\bkubectl\s+delete\b/, warning: '可能删除 Kubernetes 资源' },
  { pattern: /\bterraform\s+destroy\b/, warning: '可能销毁 Terraform 基础设施' },
  { pattern: /\b(docker|podman|nerdctl)\s+(rm|rmi|system\s+prune|volume\s+rm|network\s+rm)\b/, warning: '可能删除 Docker 资源' },

  // chmod dangerous
  { pattern: /\bchmod\s+(-R\s+)?0{4}\b/, warning: '可能使文件不可访问（权限 0000）' },
]

function checkWarning(command) {
  for (const { pattern, warning } of DESTRUCTIVE_PATTERNS) {
    if (pattern.test(command)) {
      return { warning, severity: 'medium' }
    }
  }
  return { warning: null, severity: 'none' }
}

function interpretExit(command, exitCode, stdout, stderr) {
  const baseCmd = command.trim().split(/\s+/)[0] || ''
  const semantics = {
    grep: (c) => ({ isError: c >= 2, message: c === 1 ? '无匹配' : null }),
    rg: (c) => ({ isError: c >= 2, message: c === 1 ? '无匹配' : null }),
    ag: (c) => ({ isError: c >= 2, message: c === 1 ? '无匹配' : null }),
    find: (c) => ({ isError: c >= 2, message: c === 1 ? '部分目录不可访问' : null }),
    diff: (c) => ({ isError: c >= 2, message: c === 1 ? '文件有差异' : null }),
    test: (c) => ({ isError: c >= 2, message: c === 1 ? '条件为假' : null }),
    '[': (c) => ({ isError: c >= 2, message: c === 1 ? '条件为假' : null }),
  }
  const s = semantics[baseCmd]
  if (s) return s(exitCode)
  return { isError: exitCode !== 0, message: exitCode !== 0 ? `退出码 ${exitCode}` : null }
}

export { checkWarning, interpretExit }
