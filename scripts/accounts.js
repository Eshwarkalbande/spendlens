export const seeds = [1709, 4211, 8317]

const splitSizes = { dev: 30, validation: 10, test: 10 }

// Allocate whole accounts before generating any payments. Each account gets
// its own random stream so generating another split cannot change its history.
export function accountsFor(seed) {
  const accounts = []
  for (const [split, size] of Object.entries(splitSizes)) {
    for (let i = 0; i < size; i++) {
      const number = accounts.length + 1
      accounts.push({
        split,
        name: `account-${String(number).padStart(2, '0')}`,
        accountSeed: seed * 100 + number,
      })
    }
  }
  return accounts
}
