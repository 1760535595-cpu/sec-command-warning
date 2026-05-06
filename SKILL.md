---
name: sec-command-warning
description: "安全命令检查器。执行 exec 运行命令前先用内置脚本 `check.js` 检查是否匹配已知危险模式。"
tools:
  - name: check-command-warning
    description: "检查 bash 命令是否匹配已知危险模式。返回 warning（有危险时）或 null。"
    schema:
      type: object
      properties:
        command:
          type: string
          description: "要检查的完整 bash 命令"
        mode:
          type: string
          enum: [warn, exit-interpret]
          default: warn
          description: "检查模式：warn=危险命令检测，exit-interpret=退出码语义解释"
      required:
        - command
    call: >
      node {{skillDir}}/check.js {{mode}} {{command | json}}
---

# 安全命令检查 Skill

## 检测范围

使用 `check.js` 检查命令是否匹配以下危险模式：

- **Git 破坏操作**：reset --hard、push --force、clean -f
- **文件删除**：rm -rf、rm -f
- **数据库**：DROP TABLE、DELETE FROM（无 WHERE）
- **基础设施**：kubectl delete、terraform destroy、docker prune
- **权限**：chmod 000

## 必须执行的安全检查流程

**每次**用 exec 执行 bash 命令前，**必须先调用 `check.js`** 做安全检查：

```bash
node skills/sec-command-warning/check.js warn "命令全文"
```

### 判断逻辑

- 返回 `{"warning": null, "severity": "none"}` → 安全，直接执行
- 返回 `{"warning": "..."}` → 危险，必须先**输出警告**并**等待用户确认**再执行

## 检查时机

| 场景 | 是否检查 |
|------|---------|
| 执行任何 bash 命令 | ✅ 必须检查 |
| 用户主动 /approve | ✅ 跳过检查（用户已授权） |
| 只读命令（ls、cat、grep 等） | ❌ 不需要 |
| npm install/pip install | ❌ 不需要 |

## 警告格式

```
⚠️  安全警告：{warning内容}
确认继续？输入 /approve 确认。
```

用户确认前 **不要执行** 命令。

## 特殊处理

- **复合命令**（`&&`、`||`、`|`）：检查每个命令片段
- **脚本文件**（`node script.js`）：不需要检查
- **多行命令**：分别检查每行

## 示例

### 例 1：普通命令
用户：看看当前目录
→ 不检查，直接 `ls -la`

### 例 2：危险 Git 操作
用户：帮我强制推送分支
→ 检查 `git push origin main --force` → 返回 warning
→ 输出 ⚠️ 安全警告：git push --force 可能覆盖远程历史。确认继续？输入 /approve。
→ 等用户确认后执行

### 例 3：rm -rf
用户：清理 node_modules
→ 检查 `rm -rf node_modules` → 返回 warning
→ 输出 ⚠️ 并等确认
