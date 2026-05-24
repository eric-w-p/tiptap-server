import 'dotenv/config'

import { Server } from '@hocuspocus/server'
import { Pool } from 'pg'
import { encodeStateAsUpdate } from 'yjs'

const host = process.env.HOST ?? '0.0.0.0'
const port = Number(process.env.PORT ?? 1234)
const healthPath = process.env.HEALTH_PATH ?? '/health'
const databaseUrl = process.env.DATABASE_URL

if (!databaseUrl) {
  throw new Error('DATABASE_URL is required')
}

const pool = new Pool({
  connectionString: databaseUrl,
  ssl:
    process.env.DATABASE_SSL === 'true'
      ? {
          rejectUnauthorized: false,
        }
      : undefined,
})

async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS documents (
      name text PRIMARY KEY,
      data bytea NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )
  `)
}

const server = new Server({
  name: 'tiptap-server',
  port,
  address: host,
  async onListen() {
    console.log(`Hocuspocus server is listening on ws://${host}:${port}`)
  },
  async onConnect({ documentName }) {
    console.log(`Client connected to document: ${documentName}`)
  },
  async onDisconnect({ documentName }) {
    console.log(`Client disconnected from document: ${documentName}`)
  },
  async onLoadDocument({ documentName }) {
    const result = await pool.query<{ data: Buffer }>(
      'SELECT data FROM documents WHERE name = $1',
      [documentName],
    )

    return result.rows[0]?.data
  },
  async onStoreDocument({ documentName, document }) {
    const data = Buffer.from(encodeStateAsUpdate(document))

    await pool.query(
      `
        INSERT INTO documents (name, data, updated_at)
        VALUES ($1, $2, now())
        ON CONFLICT (name)
        DO UPDATE SET data = EXCLUDED.data, updated_at = now()
      `,
      [documentName, data],
    )
  },
  async onRequest({ request, response }) {
    if (request.url !== healthPath) {
      return
    }

    response.writeHead(200, { 'content-type': 'application/json' })
    response.end(JSON.stringify({ status: 'ok' }))
    throw undefined
  },
})

await initializeDatabase()
server.listen()
