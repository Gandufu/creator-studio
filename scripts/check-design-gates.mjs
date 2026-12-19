import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

const root = 'apps/web/src'
const forbidden = [
  /<details\b|<summary\b/i,
  /您可以在这里|你可以在这里|欢迎来到|欢迎使用|开启您的创作之旅|本模块用于|本页面用于|本功能旨在/,
  /免责声明|温馨提示：|安全提示：|注意事项：|以只读方式|相同原件重复导入将跳过|绝不会修改或删除您的/,
  /请先勾选|请仔细阅读|由此产生的费用|由您自行承担|当前共有.*等待您|如问题持续请联系管理员/,
  /@ts-ignore|\bas any\b|:\s*any\b|\bdangerouslySetInnerHTML\b/,
  /\bfetch\s*\(\s*['"\x60]\/api\//,
]
let failures = 0
for (const file of await readdir(root, { recursive: true })) {
  if (!/\.(ts|tsx|css)$/.test(file) || /\.(test|gen)\./.test(file)) continue
  const code = await readFile(join(root, file), 'utf8')
  for (const [index, line] of code.split(/\r?\n/).entries()) {
    if (
      forbidden.some((rule) => rule.test(line)) ||
      (file.endsWith('.css') && /#[0-9a-f]{3,8}\b/i.test(line))
    ) {
      console.error(`${file}:${index + 1} 界面规范检查未通过`)
      failures++
    }
  }
}
if (failures > 0) process.exitCode = 1
else console.log('UI static checks passed')
