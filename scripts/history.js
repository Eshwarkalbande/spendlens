import { randomFor } from './random.js'

// All amounts in the simulation are integer paise.
function merchant(category, typical, name, ...aliases) {
  return { category, typical, name, aliases: [name, ...aliases] }
}

const rents = [
  merchant('Rent', 1800000, 'Blue Arch Rent', 'Blue Arch', 'BLU ARCH RENT'),
  merchant('Rent', 1350000, 'Leafwheel Homes', 'Leafwheel', 'Leafwel Homes'),
]
const power = [
  merchant('Bills', 84000, 'Glowgrid Power', 'Glowgrid Pwr', 'Glowgrd Electricity'),
  merchant('Bills', 115000, 'Sparkfern Energy', 'Sparkfern', 'Sparkfrn Power'),
]
const internet = merchant('Bills', 59900, 'Liltbeam Fiber', 'Liltbeam', 'Lilt Beam Net')
const groceries = [
  merchant('Food', 73000, 'Pear Loop Grocers', 'PearLoop', 'Pear Loop Grocery'),
  merchant('Food', 56000, 'Trellis Cart Market', 'Trellis', 'Trelis Mkt'),
]
const meals = [
  merchant('Food', 17500, 'Mint Kite Cafe', 'Mint Kite', 'Mint Kte Cafe'),
  merchant('Food', 22000, 'Copper Plum Kitchen', 'Copper Plum', 'Coppr Plum'),
]
const rides = [
  merchant('Travel', 14000, 'Mint Kite Cabs', 'MintKite Cab', 'Mint Kte Taxi'),
  merchant('Travel', 6500, 'Orbit Finch Metro', 'Orbit Finch', 'Orbt Finch'),
]
const retail = merchant('Shopping', 96000, 'Blue Arch Goods', 'BlueArch', 'Blu Arch Store')
const leisure = merchant('Other', 35000, 'Cloudpip Cinema', 'Cloudpip', 'Cloud Pip Cine')

// These merchants and every spelling of their names stay in the test split.
const reserved = [
  merchant('Food', 19500, 'Dusk Fig Bakery', 'Dusk Fig', 'DuskFig Bakes'),
  merchant('Travel', 12500, 'Ember Gull Rides', 'EmberGull', 'Embr Gull Cab'),
]

function timestamp(month, day, hour, minute) {
  // Use UTC for calendar arithmetic only. The sampled clock is already in IST.
  const clock = new Date(Date.UTC(2026, month, day, hour, minute))
  return clock.toISOString().slice(0, 19) + '+05:30'
}

export function ordinaryHistory({ split, accountSeed }) {
  const { integer, pick } = randomFor(accountSeed)
  const rent = pick(rents)
  const utility = pick(power)
  const grocery = pick(groceries)
  const cafe = pick(meals)
  const commute = pick(rides)
  const payday = integer(1, 9)
  const billDay = integer(10, 23)
  const rentAmount = rent.typical + integer(-40, 60) * 10000
  const budget = integer(75, 140)
  const preferred = pick(['CARD', 'UPI'])
  const largeMonth = integer(0, 5)
  const events = []

  // A different mix of favourite and occasional merchants for each account.
  const visits = [
    [grocery, integer(3, 6)], [cafe, integer(4, 12)],
    [commute, integer(3, 11)], [retail, integer(1, 3)], [leisure, integer(1, 2)],
    [pick(meals), 2], [pick(rides), 2],
  ]
  if (split === 'test') visits.push([pick(reserved), integer(2, 5)])

  for (let month = 0; month < 6; month++) {
    const days = new Date(Date.UTC(2026, month + 1, 0)).getUTCDate()
    const weekends = []
    for (let day = 1; day <= days; day++) {
      const weekday = new Date(Date.UTC(2026, month, day)).getUTCDay()
      if (weekday === 0 || weekday === 6) weekends.push(day)
    }

    function add(payee, day, channel, amount, reason = 'ordinary purchase') {
      events.push({
        payee, channel, amount, reason, original: amount, injected: false,
        timestamp: timestamp(month, day, integer(7, 22), integer(0, 59)),
      })
    }

    add(rent, payday + integer(0, 2), 'NEFT', rentAmount, 'scheduled rent')
    add(utility, billDay + integer(-2, 2), preferred,
      Math.round(utility.typical * budget * integer(82, 122) / 10000), 'utility bill')
    add(internet, payday + 5, 'CARD', internet.typical, 'monthly subscription')

    for (const [payee, frequency] of visits) {
      const count = integer(Math.max(0, frequency - 1), frequency + 1)
      for (let i = 0; i < count; i++) {
        const day = pick([integer(1, days), integer(1, days), pick(weekends), payday + integer(0, 4)])
        const amount = Math.round(payee.typical * budget * integer(60, 150) / 10000)
        add(payee, day, pick([preferred, 'CARD', 'UPI']), amount)
      }
    }
    if (month === largeMonth) {
      add(retail, payday + 1, 'CARD', integer(6500, 24000) * 100, 'planned appliance purchase')
    }
  }

  return events.sort((a, b) => a.timestamp.localeCompare(b.timestamp))
}

function raise(event, amount, reason) {
  event.amount = amount
  event.injected = true
  event.reason = reason
}

export function generateHistory(account) {
  const events = ordinaryHistory(account)
  const { integer, pick } = randomFor(account.accountSeed ^ 0x21ad98e3)
  const eligible = []
  for (const history of Map.groupBy(events, event => event.payee).values()) {
    // Leave at least two strictly earlier payments, even for tied timestamps.
    if (history.length < 3) continue
    const candidates = history.filter(event =>
      event.timestamp > history[1].timestamp && event.reason !== 'planned appliance purchase')
    if (candidates.length) eligible.push(candidates)
  }

  // Choose increases from the spending model, independent of detector settings.
  // Use at most one episode per merchant, keeping ordinary large purchases intact.
  const episodes = integer(2, 5)
  for (let i = 0; i < episodes && eligible.length; i++) {
    const paired = account.split === 'test' && i === 0
    const group = paired ? pick(eligible.filter(rows => rows.length >= 2)) : pick(eligible)
    eligible.splice(eligible.indexOf(group), 1)
    if (paired) {
      const start = integer(0, group.length - 2)
      const extra = Math.round(group[start].payee.typical * integer(180, 520) / 100)
      for (const row of group.slice(start, start + 2)) {
        raise(row, row.original + extra, 'paired surcharge')
      }
    } else {
      const event = pick(group)
      const extra = Math.round(event.payee.typical * integer(150, 650) / 100)
      raise(event, event.original + extra, 'one-off surcharge')
    }
  }
  return events
}
