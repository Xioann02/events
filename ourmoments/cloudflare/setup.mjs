#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDirectory = dirname(fileURLToPath(import.meta.url))
const projectDirectory = resolve(scriptDirectory, '..')
const localEnvPath = resolve(projectDirectory, '.env')
if (existsSync(localEnvPath)) process.loadEnvFile(localEnvPath)
const environmentIndex = process.argv.indexOf('--env')
const environment = environmentIndex === -1 ? 'development' : process.argv[environmentIndex + 1]
const deploy = process.argv.includes('--deploy')

if (!/^(development|staging|production)$/.test(environment || '')) {
  throw new Error('Use --env development, --env staging, or --env production.')
}

const accountId = process.env.CLOUDFLARE_ACCOUNT_ID || process.env.CF_ACCOUNT_ID
const appOrigin = process.env.CF_APP_ORIGIN
const publishableKey = process.env.CLERK_PUBLISHABLE_KEY || process.env.VITE_CLERK_PUBLISHABLE_KEY
const resourcePrefix = normaliseName(process.env.CF_RESOURCE_PREFIX || 'ourmoments')

if (!accountId) throw new Error('Set CLOUDFLARE_ACCOUNT_ID (or CF_ACCOUNT_ID) before running setup.')
if (!appOrigin || !/^https?:\/\//.test(appOrigin)) throw new Error('Set CF_APP_ORIGIN to the full application origin, such as https://ourmoments.io.')
if (!publishableKey || !publishableKey.startsWith('pk_')) throw new Error('Set CLERK_PUBLISHABLE_KEY (or VITE_CLERK_PUBLISHABLE_KEY) to your Clerk publishable key.')
if (!process.env.CLERK_SECRET_KEY) throw new Error('Set CLERK_SECRET_KEY so setup can store it as a Worker secret.')

const workerName = `${resourcePrefix}-${environment}`
const databaseName = `${resourcePrefix}-${environment}-data`
const bucketName = `${resourcePrefix}-${environment}-media`
const configPath = resolve(scriptDirectory, `wrangler.${environment}.toml`)
const childEnvironment = { ...process.env, CLOUDFLARE_ACCOUNT_ID: accountId }

function normaliseName(value) {
  const name = value.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 45)
  if (!name) throw new Error('CF_RESOURCE_PREFIX must contain letters or numbers.')
  return name
}

function runWrangler(args, { input, capture = false, allowFailure = false } = {}) {
  const command = process.platform === 'win32' ? 'npx.cmd' : 'npx'
  const result = spawnSync(command, ['wrangler', ...args], {
    cwd: projectDirectory,
    env: childEnvironment,
    encoding: 'utf8',
    input,
    stdio: capture ? ['pipe', 'pipe', 'pipe'] : input ? ['pipe', 'inherit', 'inherit'] : 'inherit',
  })

  if (result.error) throw result.error
  if (result.status !== 0 && !allowFailure) {
    const message = capture ? `${result.stderr || ''}\n${result.stdout || ''}`.trim() : ''
    throw new Error(`Wrangler ${args.join(' ')} failed.${message ? `\n${message}` : ''}`)
  }
  return { ok: result.status === 0, stdout: result.stdout || '', stderr: result.stderr || '' }
}

function parseDatabaseId(output) {
  const match = output.match(/database_id\s*=\s*["']([^"']+)["']/i)
  if (!match) throw new Error('Cloudflare created the D1 database, but its id could not be read. Run `npx wrangler d1 list --json` and add the id to the generated config.')
  return match[1]
}

function getOrCreateDatabase() {
  const listed = runWrangler(['d1', 'list', '--json'], { capture: true })
  const databases = JSON.parse(listed.stdout)
  const existing = Array.isArray(databases) && databases.find((database) => database.name === databaseName)
  if (existing?.uuid) return existing.uuid
  if (existing?.database_id) return existing.database_id

  console.log(`Creating D1 database ${databaseName}…`)
  const created = runWrangler(['d1', 'create', databaseName], { capture: true })
  process.stdout.write(created.stdout)
  return parseDatabaseId(created.stdout)
}

function getOrCreateBucket() {
  const result = runWrangler(['r2', 'bucket', 'info', bucketName, '--json'], { capture: true, allowFailure: true })
  if (result.ok) return
  console.log(`Creating R2 bucket ${bucketName}…`)
  runWrangler(['r2', 'bucket', 'create', bucketName])
}

function writeConfig(databaseId) {
  const template = readFileSync(resolve(scriptDirectory, 'wrangler.template.toml'), 'utf8')
  const config = template
    .replaceAll('{{WORKER_NAME}}', workerName)
    .replaceAll('{{D1_NAME}}', databaseName)
    .replaceAll('{{D1_ID}}', databaseId)
    .replaceAll('{{R2_BUCKET_NAME}}', bucketName)
    .replaceAll('{{APP_ORIGIN}}', appOrigin.replace(/\/$/, ''))
    .replaceAll('{{CLERK_PUBLISHABLE_KEY}}', publishableKey)
  writeFileSync(configPath, config)
}

function putSecret(name, value) {
  if (!value) return
  console.log(`Saving ${name} as a Worker secret…`)
  runWrangler(['secret', 'put', name, '--config', configPath], { input: `${value}\n` })
}

console.log(`Preparing Cloudflare ${environment} resources for ${workerName}.`)
const databaseId = getOrCreateDatabase()
getOrCreateBucket()
writeConfig(databaseId)

console.log('Applying D1 migrations…')
runWrangler(['d1', 'migrations', 'apply', 'DB', '--remote', '--config', configPath])
putSecret('CLERK_SECRET_KEY', process.env.CLERK_SECRET_KEY)
putSecret('CLERK_JWT_KEY', process.env.CLERK_JWT_KEY)

if (deploy) {
  if (!existsSync(resolve(projectDirectory, 'dist'))) {
    throw new Error('Build the app first with `npm run build`, then rerun setup with --deploy.')
  }
  console.log('Deploying the Worker and static application…')
  runWrangler(['deploy', '--config', configPath])
}

console.log(`\nReady. Generated ${configPath.replace(`${projectDirectory}/`, '')}.`)
console.log('Build the browser app with VITE_CLERK_PUBLISHABLE_KEY and VITE_CLOUDFLARE_API=true, then deploy with:')
console.log(`  npm run build && npx wrangler deploy --config cloudflare/wrangler.${environment}.toml`)
console.log(`Media uses one private bucket with keys under accounts/{clerk_user_id}/events/{event_id}/. Do not create a bucket per account.`)
