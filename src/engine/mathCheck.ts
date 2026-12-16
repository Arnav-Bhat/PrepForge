import { allOptions, type Q } from '../domain'
import { numeric } from './grading'
import { generate } from './mathGenerator'

// Solve the printed data. This module never reads a template's answer, validator or solution
// to determine the key. A separate rendering check below detects edits and mismatched seeds.
type Solution = number | string | number[]
function relation(differences: number[]) {
  const signs = new Set(differences.map(Math.sign))
  if (!signs.size) throw Error('Empty comparison domain')
  if (signs.size > 1) return 3
  return signs.has(1) ? 0 : signs.has(-1) ? 1 : 2
}
function numbers(text: string) {
  return (text.match(/-?\d+(?:\.\d+)?/g) || []).map(Number)
}
function modalAnswers(q: Q) {
  const [left, low, middle, right, high, , cap] = numbers(q.stem)
  return allOptions(q)
    .map((o) => Number(o.text))
    .filter((x) => {
      const sample = [...Array(left).fill(low), ...Array(x).fill(middle), ...Array(right).fill(high)]
      const freq = [low, middle, high].map((key) => sample.filter((n) => n === key).length)
      if (freq[1] <= Math.max(freq[0], freq[2])) return false
      if (q.difficulty === 1) return true
      if (q.difficulty === 2) return sample.length <= cap
      const sorted = sample.concat(Array(cap).fill(high)).sort((a, b) => a - b)
      const mid = Math.floor(sorted.length / 2)
      return sorted.length % 2 ? sorted[mid] === middle : sorted[mid - 1] + sorted[mid] === 2 * middle
    })
}
function solve(q: Q): Solution {
  const { stem: s, difficulty: d } = q
  const [a, b, c, e, f] = numbers(s)
  const [apr, may, jun] = q.data?.values ?? []
  switch (q.skill) {
    case 'percentages':
      return (b * a) / 100
    case 'successive': {
      const gain = (a * b) / 100,
        loss = ((a + gain) * c) / 100
      return a + gain - loss
    }
    case 'reverse':
      return (b * 100) / (100 + a)
    case 'ratio':
      return a - (a * c) / (b + c)
    case 'discount':
      return (a * (100 * b - 100 * c - b * c)) / 10000
    case 'interest':
      return (a * (100 + b * c) - 100 * a) / 100
    case 'compound': {
      let balance = a
      for (let year = 0; year < 2; year++) balance += (balance * b) / 100
      return balance
    }
    case 'weighted':
      return (a * b + c * e) / (a + c)
    case 'work':
      return c / (a + b)
    case 'speed':
      return a * c - -b * c
    case 'mixtures':
      return (a * b + c * e) / (a + c)
    case 'divisibility': {
      let count = 0
      for (let n = a; n < b; n += a) count++
      return count
    }
    case 'remainders':
      return a - b * Math.floor(a / b)
    case 'factorization': {
      // 2^k divides <odd> × 8^b. Strip factors from the entire product.
      let product = BigInt(b) * BigInt(c) ** BigInt(e),
        count = 0
      while (product > 0n && product % 2n === 0n) {
        product /= 2n
        count++
      }
      return count
    }
    case 'gcd': {
      let x = a,
        y = b
      while (y) [x, y] = [y, x % y]
      return x
    }
    case 'lcm': {
      let m = b
      while (m % a) m += b
      return m
    }
    case 'linear':
      return (b + c) / a
    case 'systems':
      return (a * b - c) / (b - 1)
    case 'quadratic':
      return (a + Math.sqrt(a * a - 4 * b)) / 2
    case 'inequalities': {
      let n = 0
      while (a - b * n >= c) n++
      return n
    }
    case 'exponents': {
      let power = BigInt(b) ** BigInt(c) / BigInt(e) ** BigInt(f),
        exponent = 0
      while (power > 1n && power % BigInt(a) === 0n) {
        power /= BigInt(a)
        exponent++
      }
      if (power !== 1n) throw Error('Nonintegral exponent')
      return exponent
    }
    case 'roots':
      return Math.sqrt(a) - Math.sqrt(b)
    case 'expansion':
      return ((1 + a) * (1 - b) - (-1 + a) * (-1 - b)) / 2
    case 'functions':
      return a * a * c + b * (a + 1)
    case 'sequences': {
      let term = a
      for (let n = 1; n < c; n++) term += b
      return term
    }
    case 'absolute': {
      let sum = 0
      for (let n = a - b; n <= a + b; n++) if (Math.abs(n - a) === b) sum += n
      return sum
    }
    case 'translation':
      return (c - a) / b
    case 'angles':
      return 180 - (a + b)
    case 'triangles':
      return (a * b) / 2
    case 'similarity':
      return (c * b) / a
    case 'pythagoras':
      return Math.sqrt(a * a + b * b)
    case 'circles':
      return a * a - b * b
    case 'perimeter':
      return ((a - 2 * b) * b) / 2
    case 'volume':
      return b * c * a
    case 'coordinates':
      return (a + c) / 2
    case 'slope':
      return (e - b) / (c - a)
    case 'distance':
      return Math.sqrt((c - a) ** 2 + (e - b) ** 2)
    case 'comparison': {
      // Positive width means A-B has the sign of x-B/width. The cut point must
      // be the stated bound. For the open positive domain test on both sides.
      const target = numbers(s).at(-1)!
      if (a <= 0 || target <= 0) throw Error('Invalid rectangle')
      if (s.includes('0 < x <')) return a * c === target ? 1 : -1
      if (s.includes('x =')) return relation([a * b - target])
      if (b === 0) return relation([a * (target / (2 * a)) - target, a * ((2 * target) / a) - target])
      return a * b === target ? 0 : -1
    }
    case 'mean':
      return c + (c - a) + (c - b)
    case 'median':
      return numbers(s).sort((x, y) => x - y)[2]
    case 'range':
      return Math.max(...numbers(s).flatMap((x) => numbers(s).map((y) => Math.abs(x - y))))
    case 'spread': {
      // A two-point population at ±a has exactly the given spread. The shift
      // drops out for every dataset since its mean changes by the same shift.
      const pair = [-a, a].map((t) => b * t + c),
        mean = (pair[0] + pair[1]) / 2
      return Math.sqrt(pair.reduce((sum, v) => sum + (v - mean) ** 2, 0) / 2)
    }
    case 'probability':
      return `${b}/${a + b}`
    case 'conditional':
      return `${c}/${b}`
    case 'permutations':
    case 'combinations': {
      let count = 0
      for (let i = 0; i < a; i++) for (let j = i + 1; j < a; j++) count++
      return q.skill === 'permutations' ? count * 2 : count
    }
    case 'table':
      return q.data!.values.reduce((sum, n) => sum + n, 0)
    case 'change':
      return -(apr - may)
    case 'multiples':
      return allOptions(q)
        .map((o) => Number(o.text))
        .filter((n) => Number.isInteger(n / a))
    case 'net_price': {
      const cents = (s.match(/\$\d+\.\d{2}/g) ?? []).map((v) => Number(v.replace(/\D/g, '')))
      const tax = d === 1 ? 0 : b
      const fee = d === 3 ? cents[0] : 0
      const total = cents.at(-1)!
      // Forward billing, integer cents, bounded search over whole dollars.
      for (let price = 1; price <= 2000; price++) {
        const discounted = price * 100 - price * a
        if (discounted * 100 + discounted * tax + fee * 100 === total * 100) return price
      }
      throw Error('No original price')
    }
    case 'mixture_weight': {
      if (d === 1) return b + ((e - b) * c) / (a + c)
      const [prior, price, target] = d === 2 ? [0, c, e] : [c, e, numbers(s).at(-1)!]
      return (a * (target - b)) / (price - target) - prior
    }
    case 'estimate': {
      const total = a * (Math.round(b * 1000) - (e || 0)) + (c || 0)
      let nearest = 0
      while (Math.abs(1000 * (nearest + 1) - total) <= Math.abs(1000 * nearest - total)) nearest++
      return nearest
    }
    case 'budget': {
      let best = 0
      for (let n = 0; n <= a; n++) if (n % (e || 1) === 0 && n * b + (c || 0) <= a) best = n
      return best
    }
    case 'integer_points':
      return allOptions(q)
        .map((o) => Number(o.text))
        .filter(
          (x) =>
            x >= a - b + Number(d > 1) &&
            x <= a + b - Number(d > 1) &&
            (d < 3 || Number.isInteger((x - a) / e)),
        )
    case 'cancellation': {
      // A-B is affine off the hole. Verify numerator has a root at that
      // hole, then obtain the affine slope and intercept by substitution.
      const [square, hole, ...tail] = numbers(s.split('Compare A, ')[1])
      const shift = d > 1 ? tail[0] : 0,
        rhs = tail.at(-1)!
      if (hole * hole !== square || hole < 2) throw Error('Invalid cancellation point')
      const diff = (x: number) =>
        ((s.includes('A, −') ? -1 : 1) * (x * x - square)) / (x - hole) + shift - rhs
      const intercept = diff(0),
        slope = diff(1) - intercept
      if (s.includes('any real')) return relation([diff(-hole - 100), diff(hole + 100)])
      if (diff(-a) !== 0 || slope === 0) throw Error('Threshold mismatch')
      return relation([s.includes('x = −') ? 0 : s.includes('x < −') ? -slope : slope])
    }
    case 'quadratic_comparison': {
      const differences: number[] = []
      for (let n = b; n <= c; n++) differences.push(n * n * f - e * a * a)
      return relation(differences)
    }
    case 'polygon': {
      // Each exterior turn complements its interior angle. A circuit turns 360°.
      const sides = a + [0, 2, 3][d - 1]
      const otherTurns = 180 * (sides - 1) - b
      return 180 - (360 - otherTurns)
    }
    case 'surface': {
      const faces = [a * b, a * c, a * c, b * c, b * c]
      if (s.includes('has a lid')) faces.push(a * b)
      return faces.reduce((sum, n) => sum + n * (e || 1), 0)
    }
    case 'mode':
      return modalAnswers(q)
    case 'without_replacement': {
      // Every unordered pair of distinct physical counters is equally likely.
      let eligible = 0,
        favorable = 0
      for (let i = 0; i < a + b + (c || 0); i++)
        for (let j = i + 1; j < a + b + (c || 0); j++) {
          if (d === 3 && i >= a) continue
          eligible++
          if (d === 2 ? i < a && j >= a : j < a) favorable++
        }
      return `${favorable}/${eligible}`
    }
    case 'percentile':
      return d === 1 ? (a * b) / 100 : d === 2 ? (a * (100 - b)) / 100 - e : 100 - ((b + e) * 100) / a
    case 'trend': {
      if (d === 1) return may - apr + (jun - may)
      if (d === 2) return jun - may - (may - apr)
      let revised = 1
      while ((revised - may) * apr <= (may - apr) * may) revised++
      return revised
    }
    case 'order_target': {
      const target = d === 1 ? a : b
      let july = 0
      while ((apr + may + jun + july * (d === 3 ? 2 : 1) - (d === 1 ? 0 : a)) / 4 < target) july++
      return july
    }
    default:
      throw Error('Unsupported Quant task')
  }
}

// Bind proof to the exact parameterized prompt before evaluating anything supplied by an importer.
// The bounded loops above only run for valid, supported renderings. No floating-point tolerances.
export function verifyMath(q: Q): boolean {
  try {
    if (q.exam !== 'GRE' || q.section !== 'Quant' || q.slots !== 1 || q.seed === undefined) return false
    const rendered = generate(q.seed, q.skill, q.difficulty)
    if (
      rendered.id !== q.id ||
      rendered.version !== q.version ||
      rendered.stem !== q.stem ||
      rendered.topic !== q.topic ||
      rendered.type !== q.type ||
      rendered.group !== q.group ||
      rendered.fingerprint !== q.fingerprint ||
      rendered.explanation !== q.explanation ||
      rendered.fast !== q.fast ||
      JSON.stringify(rendered.hints) !== JSON.stringify(q.hints) ||
      JSON.stringify(rendered.params) !== JSON.stringify(q.params) ||
      JSON.stringify(rendered.data) !== JSON.stringify(q.data) ||
      JSON.stringify(rendered.interaction) !== JSON.stringify(q.interaction)
    )
      return false
    const solution = solve(q),
      opts = allOptions(q)
    if (!q.answer.length || new Set(q.answer).size !== q.answer.length) return false
    if (opts.length && q.answer.some((id) => !opts.some((o) => o.id === id))) return false
    if (typeof solution === 'number' && !Number.isSafeInteger(solution)) return false
    if (Array.isArray(solution)) {
      if (
        q.interaction.kind !== 'multi' ||
        solution.length !== q.answer.length ||
        solution.length === opts.length
      )
        return false
      if (opts.some((o) => q.answer.includes(o.id) !== solution.includes(Number(o.text)))) return false
      return q.explanation.endsWith(`Select ${solution.sort((a, b) => a - b).join(', ')}.`)
    }
    if (q.answer.length !== 1) return false
    if (q.interaction.kind === 'qc') {
      const index = opts.findIndex((o) => o.id === q.answer[0])
      return solution === index && q.explanation.endsWith(opts[index].text + '.')
    }
    const selected = opts.length ? opts.find((o) => o.id === q.answer[0])!.text : q.answer[0]
    if (!numeric(selected, String(solution)) || !q.explanation.endsWith(`The answer is ${selected}.`))
      return false
    return !opts.length || opts.filter((o) => numeric(o.text, String(solution))).length === 1
  } catch {
    return false
  }
}
