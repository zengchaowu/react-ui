#!/usr/bin/env node
/**
 * 本包的发版脚本（与 vue-ui / shared 等包同一套流程，纯 Node ESM 实现，不依赖 tsx）。
 *
 * 流程：工作区干净校验 → 相对上次发布 tag 的变更检测 → 类型检查 → 清空并构建 →
 * 发布产物自检（tarball 依赖协议 / registry 可解析 / 空目录安装）→ 升版本并提交打 tag →
 * 推送 → `pnpm publish`。任一步失败立即中止，不会留下 tag 或半发布的产物。
 *
 * 类型检查走包内 `type-check`（`tsc --noEmit`），与其他包保持同一入口。
 * 发布内容除 `dist` 外还包含 `vite` 目录与 `src/assets/file-icons`，变更检测一并覆盖这些路径。
 */
import { execSync } from 'node:child_process'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { incrementVersion } from '@zengchaowu/shared/functions/version/incrementVersion'

const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
}

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`)
}

const error = (message) => log(`❌ ${message}`, 'red')
const success = (message) => log(`✅ ${message}`, 'green')
const info = (message) => log(`ℹ️  ${message}`, 'blue')
const warning = (message) => log(`⚠️  ${message}`, 'yellow')

/** 执行命令：失败时抛出带输出摘要的错误，由调用方决定中止文案 */
function exec(command, options = {}) {
  try {
    const result = execSync(command, {
      encoding: 'utf8',
      stdio: options.silent ? 'pipe' : 'inherit',
    })
    return typeof result === 'string' ? result.trim() : ''
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err)
    throw new Error(`命令执行失败: ${command}\n${detail}`)
  }
}

function readPackageJson() {
  return JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8'))
}

/** 影响包内容的路径：相对上次发布 tag 无变更则跳过 publish */
const PUBLISH_CONTENT_PATHS = [
  'src',
  'vite',
  'package.json',
  'tsconfig.json',
  'tsconfig.build.json',
  'vite.config.ts',
]

/** 出错即中止：统一打印失败原因，避免留下 tag 或半发布产物 */
function abort(message, err) {
  error(message)
  if (err instanceof Error) console.error(err.message)
  process.exit(1)
}

function checkWorkingDirectory() {
  info('检查 Git 工作目录状态...')
  let status = ''
  try {
    status = exec('git status --porcelain', { silent: true })
  } catch (err) {
    abort('无法检查 Git 状态，请确保在 Git 仓库中运行此脚本', err)
  }
  if (status) {
    error('工作目录不干净，请先提交或暂存所有更改')
    console.log(status)
    process.exit(1)
  }
  success('工作目录干净')
}

function getLatestReleaseTag(currentVersion) {
  const exact = `v${currentVersion}`
  try {
    exec(`git rev-parse -q --verify "refs/tags/${exact}"`, { silent: true })
    return exact
  } catch {
    // 当前版本没有对应 tag 时退回最近一个发布 tag
  }
  try {
    const tag = exec('git describe --tags --match "v*" --abbrev=0', { silent: true })
    return tag || null
  } catch {
    return null
  }
}

/**
 * 相对上次发布 tag 无有效变更则跳过。
 * 判定：HEAD 就是该 tag，或 tag..HEAD 在 PUBLISH_CONTENT_PATHS 上无 diff。
 */
function shouldSkipUnchangedPublish(currentVersion, forcePublish) {
  if (forcePublish) {
    warning('已指定 --force-publish，跳过「无变更检测」')
    return false
  }

  info('检查相对上次发布是否有变更...')
  const lastTag = getLatestReleaseTag(currentVersion)
  if (!lastTag) {
    warning('未找到历史发布 tag（v*），将继续发布')
    return false
  }

  let head = ''
  let tagCommit = ''
  try {
    head = exec('git rev-parse HEAD', { silent: true })
    tagCommit = exec(`git rev-parse "${lastTag}^{commit}"`, { silent: true })
  } catch {
    warning(`无法解析 tag ${lastTag}，将继续发布`)
    return false
  }

  if (head === tagCommit) {
    success(`HEAD 已是上次发布点 ${lastTag}（${head.slice(0, 7)}），跳过发布`)
    return true
  }

  try {
    execSync(`git diff --quiet ${lastTag} HEAD -- ${PUBLISH_CONTENT_PATHS.join(' ')}`, {
      encoding: 'utf8',
      stdio: 'pipe',
    })
    success(`相对 ${lastTag} 在 [${PUBLISH_CONTENT_PATHS.join(', ')}] 无变更，跳过发布`)
    return true
  } catch {
    info(`相对 ${lastTag} 检测到可发布变更，继续发布`)
    return false
  }
}

function checkBranch() {
  info('检查当前分支...')
  let branch = ''
  try {
    branch = exec('git branch --show-current', { silent: true })
  } catch (err) {
    abort('无法获取当前分支信息', err)
  }
  if (branch !== 'main' && branch !== 'master') {
    warning(`当前在分支 '${branch}'，建议在主分支发布`)
    if (!process.argv.includes('--force')) {
      error('发布已取消')
      process.exit(1)
    }
  }
  success(`当前分支: ${branch}`)
}

/** 类型检查：优先用包内 type-check（已排除 spec），否则回退 tsc --noEmit */
function runTypeCheck() {
  const hasTypeCheck = Boolean(readPackageJson().scripts?.['type-check'])
  info(hasTypeCheck ? '运行类型检查（npm run type-check）...' : '运行类型检查（tsc --noEmit）...')
  try {
    exec(hasTypeCheck ? 'npm run type-check' : 'npx tsc --noEmit')
  } catch (err) {
    abort('类型检查失败', err)
  }
  success('类型检查通过')
}

function buildProject() {
  info('清理并构建项目...')
  try {
    rmSync(join(process.cwd(), 'dist'), { recursive: true, force: true })
    mkdirSync(join(process.cwd(), 'dist'), { recursive: true })
    exec('npm run build')
  } catch (err) {
    abort('项目构建失败', err)
  }
  success('项目构建完成')
}

/** 发布产物自检：tarball 依赖协议、registry 可解析性，并在空目录真实安装一次 */
function verifyPublishManifest() {
  info('校验发布产物（tarball 依赖协议 / registry 可解析性 / 空目录安装）...')
  try {
    exec('node ../../scripts/verify-publish-manifest.mjs --verify-registry --install')
  } catch (err) {
    abort('发布产物自检失败：tarball 依赖含本地路径或有未发布依赖，已中止发布', err)
  }
  success('发布产物自检通过')
}

function updatePackageVersion(newVersion) {
  info(`更新 package.json 版本到 ${newVersion}...`)
  try {
    const packagePath = join(process.cwd(), 'package.json')
    const packageJson = JSON.parse(readFileSync(packagePath, 'utf8'))
    packageJson.version = newVersion
    writeFileSync(packagePath, JSON.stringify(packageJson, null, 2) + '\n')
  } catch (err) {
    abort('更新 package.json 失败', err)
  }
  success(`版本已更新到 ${newVersion}`)
}

function createGitTag(version) {
  info('创建 Git 提交和标签...')
  try {
    exec('git add package.json')
    exec(`git commit -m "chore: bump version to ${version}"`)
    exec(`git tag -a v${version} -m "Release v${version}"`)
  } catch (err) {
    abort('创建 Git 标签失败', err)
  }
  success(`已创建标签 v${version}`)
}

/** 仅推当前版本 tag，避免 --tags 撞上 cos-deployed-* 等已有标签 */
function pushToRemote(version) {
  info('推送到远程仓库...')
  try {
    exec('git push')
    exec(`git push origin v${version}`)
  } catch (err) {
    abort('推送到远程仓库失败', err)
  }
  success('已推送到远程仓库')
}

function publishToNpm(tag) {
  info('发布到 npm...')
  const packagePath = join(process.cwd(), 'package.json')
  const packageJson = JSON.parse(readFileSync(packagePath, 'utf8'))
  const originalName = packageJson.name
  const publishName = packageJson.publish?.name
  // 必须用 pnpm publish 而非 npm publish：pnpm 会把 workspace: 范围改写成实际版本
  const publishCommand = tag ? `pnpm publish --tag ${tag}` : 'pnpm publish'

  const executePublish = () => {
    try {
      exec(publishCommand)
    } catch (err) {
      abort('发布到 npm 失败', err)
    }
    success('已发布到 npm')
  }

  if (!publishName) {
    info(`使用默认包名发布: ${originalName}`)
    executePublish()
    return
  }

  info(`使用自定义包名发布: ${originalName} -> ${publishName}`)
  try {
    packageJson.name = publishName
    writeFileSync(packagePath, JSON.stringify(packageJson, null, 2))
    executePublish()
  } finally {
    packageJson.name = originalName
    writeFileSync(packagePath, JSON.stringify(packageJson, null, 2) + '\n')
    info(`恢复包名: ${publishName} -> ${originalName}`)
  }
}

function printUsage() {
  error('无效的版本类型。支持: patch, minor, major, prerelease')
  console.log('\n使用方法:')
  console.log('  pnpm run publish:patch|publish:minor|publish:major|publish:prerelease [选项]')
  console.log('\n选项:')
  console.log('  --dry-run         仅显示将要执行的操作，不实际执行')
  console.log('  --skip-tests      跳过类型检查')
  console.log('  --skip-push       跳过推送到远程仓库')
  console.log('  --force           强制在非主分支发布')
  console.log('  --force-publish   即使相对上次发布无变更也强制发布')
  console.log('  --tag=<tag>       指定 npm 发布标签（如 beta, alpha）')
}

function main() {
  const args = process.argv.slice(2)
  const versionType = args[0] || 'patch'
  const isDryRun = args.includes('--dry-run')
  const skipTests = args.includes('--skip-tests')
  const skipPush = args.includes('--skip-push')
  const forcePublish = args.includes('--force-publish')
  const tag = args.find((arg) => arg.startsWith('--tag='))?.split('=')[1]

  if (!['patch', 'minor', 'major', 'prerelease'].includes(versionType)) {
    printUsage()
    process.exit(1)
  }

  log('🚀 开始发布流程...', 'magenta')

  const packageJson = readPackageJson()
  const currentVersion = packageJson.version
  const newVersion = incrementVersion(
    currentVersion,
    versionType,
    versionType === 'prerelease' ? 'beta' : undefined,
  )

  log(`\n📦 包名: ${packageJson.name}`, 'cyan')
  log(`📊 当前版本: ${currentVersion}`, 'cyan')
  log(`🆕 新版本: ${newVersion}`, 'cyan')
  log(`🏷️  版本类型: ${versionType}`, 'cyan')
  if (tag) log(`🏷️  npm 标签: ${tag}`, 'cyan')

  if (isDryRun) {
    warning('这是一次试运行，不会实际执行任何操作')
    if (shouldSkipUnchangedPublish(currentVersion, forcePublish)) {
      log('（试运行）将跳过发布：相对上次 tag 无有效变更', 'yellow')
    }
    return
  }

  checkWorkingDirectory()

  if (shouldSkipUnchangedPublish(currentVersion, forcePublish)) {
    log('\n⏭️  已跳过发布（无变更）', 'yellow')
    process.exit(0)
  }

  checkBranch()
  if (!skipTests) runTypeCheck()

  buildProject()
  verifyPublishManifest()
  updatePackageVersion(newVersion)
  createGitTag(newVersion)

  if (!skipPush) pushToRemote(newVersion)

  publishToNpm(tag)

  log('\n🎉 发布完成！', 'green')
  log(`📦 版本 ${newVersion} 已成功发布`, 'green')
}

main()
