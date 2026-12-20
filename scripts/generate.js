import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import Papa from 'papaparse'
import { accountsFor, seeds } from './accounts.js'
import { generateHistory } from './history.js'
import { randomFor } from './random.js'

const columns = ['transaction_id', 'timestamp', 'description', 'channel', 'amount_inr']

function rupees(paise) {
  return `${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, '0')}`
}

function letters(random, length) {
  return Array.from({ length }, () => random.pick('abcdefghijklmnopqrstuvwxyz')).join('')
}

function describe({ payee, channel }, split, random) {
  const alias = random.pick(payee.aliases)
  const name = random.pick([alias, alias, alias.toUpperCase(), alias.toLowerCase()])
  const reference = letters(random, 5).toUpperCase()
  const formats = [
    name,
    `${channel}/${name}`,
    `${name}, Ref ${reference}`,
    `${channel}  -  ${name}  #${reference}`,
  ]
  if (split === 'test') {
    formats.push(`${name} | VIA ${channel}`, `PAY::${reference}::${name}`)
  }
  return random.pick(formats)
}

export function renderAccount(account, events) {
  // A separate stream keeps the text and IDs independent of injection choices.
  const random = randomFor(account.accountSeed ^ 0x762b128f)
  const used = new Set()
  const rows = []
  const key = []
  for (const event of events) {
    let id
    do {
      id = 'tx_' + letters(random, 8)
    } while (used.has(id))
    used.add(id)

    // Explicitly project the five upload fields. Never serialize an event as CSV.
    rows.push([
      id, event.timestamp, describe(event, account.split, random),
      event.channel, rupees(event.amount),
    ])
    key.push({
      transaction_id: id,
      true_category: event.payee.category,
      is_anomaly: event.injected,
      reason: event.reason,
      original_amount_inr: rupees(event.original),
      underlying_payee: event.payee.name,
    })
  }

  return {
    csv: Papa.unparse({ fields: columns, data: rows }, { newline: '\n' }) + '\n',
    key: JSON.stringify(key, null, 2) + '\n',
  }
}

export function writeSeed(root, seed) {
  for (const account of accountsFor(seed)) {
    const dir = join(root, String(seed), account.split)
    const { csv, key } = renderAccount(account, generateHistory(account))
    mkdirSync(join(dir, 'statements'), { recursive: true })
    mkdirSync(join(dir, 'keys'), { recursive: true })
    writeFileSync(join(dir, 'statements', account.name + '.csv'), csv, 'utf8')
    writeFileSync(join(dir, 'keys', account.name + '.json'), key, 'utf8')
  }
}

if (import.meta.main) {
  const root = fileURLToPath(new URL('../data/', import.meta.url))
  for (const seed of seeds) {
    writeSeed(root, seed)
    console.log(`Generated statements and separate answer keys in data/${seed}/`)
  }
}
