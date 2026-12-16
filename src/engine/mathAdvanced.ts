import type { Q } from '../domain'

export type ErrorChoice = [number, string, string?]
type Topic = 'Arithmetic' | 'Algebra' | 'Geometry' | 'Data analysis'
export type QuantTask = {
  topic: Topic
  stem: string
  solution: string
  kind: 'numeric' | 'single' | 'fraction' | 'qc' | 'multi'
  // For a comparison, value is the 0-based relation. Multi-select uses the option predicates.
  value: number | string
  errors?: ErrorChoice[]
  choices?: { value: number; valid: boolean; why: string }[]
  group?: string
  data?: Q['data']
}
type Recipe = (a: number, b: number, c: number, level: number, seed: number) => QuantTask
const money = (cents: number) => (cents / 100).toFixed(2)
const comparison = [
  'A is greater',
  'B is greater',
  'The quantities are equal',
  'The relationship cannot be determined',
]
export const comparisonLabels = comparison

// All inputs to these recipes are validated by generate. Raw a,b,c stay in the V2 seed domain.
// The independent checks in mathCheck solve the rendered questions with different methods.
export const advanced: Record<string, Recipe> = {
  net_price(a, b, c, level) {
    const original = a + 20
    const discount = 5 * (1 + (b % 7))
    const tax = level === 1 ? 0 : 2 * (1 + (c % 5))
    const fee = level === 3 ? 25 * (1 + (b % 10)) : 0
    // A nickel-multiple discount and an even tax rate can still create fractional cents.
    // Keep the original a multiple of ten so every displayed intermediate is exact.
    const dollars = 10 * original
    const subtotal = dollars * (100 - discount)
    const final = (subtotal * (100 + tax)) / 100 + fee
    const taxRule = tax ? ` Tax of ${tax}% is then applied to the discounted price.` : ''
    const handling = fee ? ` A fixed $${money(fee)} delivery charge is added last.` : ''
    return {
      topic: 'Arithmetic',
      kind: 'numeric',
      value: dollars,
      stem: `A desk is discounted by ${discount}%.${taxRule}${handling} The final bill is $${money(final)}. What was the original price in dollars?`,
      solution: [
        fee && `Remove delivery first. $${money(final)} − $${money(fee)} = $${money(final - fee)}.`,
        tax && `Before tax the price was $${money(final - fee)} × 100/${100 + tax} = $${money(subtotal)}.`,
        `The sale price $${money(subtotal)} represents ${100 - discount}% of the original. Divide by ${(100 - discount) / 100} to recover $${dollars}.`,
      ]
        .filter(Boolean)
        .join(' '),
    }
  },
  mixture_weight(a, b, c, level) {
    const low = 5 + (b % 16),
      below = 1 + (a % 6),
      above = 1 + (c % 5)
    const target = low + below,
      high = target + above
    const k = 2 + Math.floor(a / 6),
      weak = k * above,
      strong = k * below
    const initial = level === 3 ? below : 0
    const ask =
      level === 1
        ? `A shop mixes ${weak} kg of beans at $${low} per kg with ${strong} kg at $${high} per kg. What is the average cost per kg in dollars?`
        : `A shop has ${weak} kg of beans at $${low} per kg.${initial ? ` The bin also contains ${initial} kg at $${high} per kg.` : ''} How many more kg at $${high} per kg must it add for an average cost of $${target} per kg?`
    const known = weak * low + initial * high
    return {
      topic: 'Arithmetic',
      kind: 'numeric',
      value: level === 1 ? target : strong - initial,
      stem: ask,
      solution:
        level === 1
          ? `The costs are $${weak * low} and $${strong * high}. Divide the total $${weak * low + strong * high} by ${weak + strong} kg to obtain $${target} per kg.`
          : `Let x be the added mass in kg. The starting cost is $${known} for ${weak + initial} kg. Set ${known} + ${high}x = ${target}(${weak + initial} + x). Thus ${above}x = ${target * (weak + initial) - known}, so add ${strong - initial} kg.`,
    }
  },
  estimate(a, b, c, level) {
    const grams = 125 + 5 * a,
      boxes = 3 + (b % 21)
    const extra = level > 1 ? 20 * c : 0,
      tare = level > 2 ? 10 * ((c % 5) + 1) : 0
    const total = boxes * (grams - tare) + extra
    return {
      topic: 'Arithmetic',
      kind: 'single',
      value: Math.floor((total + 500) / 1000),
      stem: `A crate holds ${boxes} parcels, each weighing ${(grams / 1000).toFixed(3)} kg.${extra ? ` There are also ${extra} g of loose samples.` : ''}${tare ? ` Each parcel includes ${tare} g of wrapping, which is removed.` : ''} What is the total mass of the contents in kg, to the nearest whole kg? Round half up and ignore the crate itself.`,
      solution: `Each parcel weighs ${grams} g. ${tare ? `Removing the wrapping leaves ${grams - tare} g per parcel. ` : ''}The mass is ${boxes} × ${grams - tare}${extra ? ` + ${extra}` : ''} = ${total} g = ${(total / 1000).toFixed(3)} kg. Compare the fractional part with 0.5 kg, then round once to ${Math.floor((total + 500) / 1000)} kg.`,
      errors: [
        [
          Math.round(grams / 1000) * boxes,
          'Rounding each parcel before multiplying can accumulate a large error.',
        ],
        [
          Math.round(total / 100),
          'A kilogram contains 1,000 grams. Dividing by 100 leaves the wrong scale.',
          'unit_mismatch',
        ],
        [Math.ceil(total / 1000), 'Rounding up regardless of the fractional part overstates this mass.'],
        [Math.floor(total / 1000), 'Dropping the fractional part ignores the half-kilogram threshold.'],
        [Math.round((total + boxes * tare) / 1000), 'The wrapping is removed from every parcel.'],
        [Math.round((total - extra) / 1000), 'The loose samples contribute to the final mass.'],
        [Math.round(total / 1000) + 1, 'This estimate is more than half a kilogram above the actual mass.'],
        [
          Math.round(total / 1000) + 2,
          'Compare this estimate with the mass converted to kilograms before rounding.',
        ],
      ],
    }
  },
  budget(a, b, c, level) {
    const price = 3 + (b % 9),
      budget = 75 + a,
      fee = level === 1 ? 0 : c,
      pack = level === 3 ? 2 + (b % 4) : 1
    const count = pack * Math.floor((budget - fee) / (price * pack))
    return {
      topic: 'Arithmetic',
      kind: 'single',
      value: count,
      stem: `A club can spend at most $${budget} on notebooks costing $${price} each.${fee ? ` The order also incurs one $${fee} delivery fee.` : ''}${pack > 1 ? ` Only complete packs of ${pack} notebooks are sold.` : ''} What is the largest number of notebooks it can buy?`,
      solution: `After any fixed fee the club has $${budget - fee}. Each ${pack > 1 ? `pack of ${pack}` : 'notebook'} costs $${price * pack}. The quotient gives ${count / pack} whole ${pack > 1 ? 'packs' : 'notebooks'} and $${budget - fee - count * price} left. The club can buy ${count} notebooks, and the next purchase would cost $${(count + pack) * price + fee} in total.`,
      errors: [
        [
          Math.floor(budget / price),
          'This count ignores a purchase constraint. Recheck delivery and the allowed order size.',
        ],
        [Math.floor((budget - fee) / price), 'A partial pack cannot be sold.', 'setup_translation'],
        [count / pack, 'That counts packs. The question asks for individual notebooks.', 'unit_mismatch'],
        [count + pack, 'One more purchase would take the total above the budget.', 'inequality_direction'],
        [count - pack, 'An additional purchase still fits the budget.', 'inequality_direction'],
        [
          count + 2 * pack,
          'Multiply this quantity by the unit price and include any fixed fee. It exceeds the cap.',
        ],
        [count - 2 * pack, 'This quantity is affordable, but it leaves enough money for two more purchases.'],
      ],
    }
  },
  integer_points(a, b, c, level) {
    const center = (a % 21) - 10,
      d = 2 + (b % 7),
      divisor = level === 3 ? 2 + (c % 3) : 1
    const radius = divisor * d,
      lower = center - radius,
      upper = center + radius
    const strict = level >= 2
    const offsets = [-radius - 1, -radius, -divisor, 0, divisor, radius, radius + 1]
    if (divisor > 1) offsets.push(1)
    const choices = offsets.map((t) => {
      const near = strict ? Math.abs(t) < radius : Math.abs(t) <= radius
      const valid = near && t % divisor === 0
      const why = !near
        ? `Distance ${Math.abs(t)} from the center violates the bound.`
        : divisor === 1
          ? `Distance ${Math.abs(t)} from ${center} meets the bound.`
          : `The offset ${t} ${valid ? 'is' : 'is not'} divisible by ${divisor}.`
      return { value: center + t, valid, why }
    })
    return {
      topic: 'Algebra',
      kind: 'multi',
      value: 0,
      choices,
      stem: `Select every integer x whose distance from ${center} is ${strict ? 'less than' : 'at most'} ${radius}.${divisor > 1 ? ` In addition, x − (${center}) must be divisible by ${divisor}.` : ''}`,
      solution: `Subtract and add ${radius} to the center to obtain endpoints ${lower} and ${upper}. ${strict ? 'Exclude' : 'Include'} both endpoints.${divisor > 1 ? ` Keep only offsets that are multiples of ${divisor}, including zero.` : ''}`,
    }
  },
  cancellation(a, b, c, level) {
    const r = a % 4,
      h = b,
      shift = level === 1 ? 0 : c
    const bound = 2 + Math.floor(a / 4)
    const cond = [`x > −${bound}`, `x < −${bound}`, `x = −${bound}`, 'x is any real number'][r]
    const multiplier = level === 3 ? -1 : 1
    const rhs = (h - bound) * multiplier + shift
    const relation = multiplier === 1 || r > 1 ? r : 1 - r
    const expression = `(x² − ${h * h})/(x − ${h})`
    return {
      topic: 'Algebra',
      kind: 'qc',
      value: relation,
      stem: `For real x, ${cond} and x ≠ ${h}. Compare A, ${multiplier === -1 ? '−' : ''}${expression}${shift ? ` + ${shift}` : ''}, with B, ${rhs}.`,
      solution:
        `Factor the numerator as (x − ${h})(x + ${h}). The excluded point makes cancellation valid. A − B simplifies to ${multiplier === 1 ? '' : '−'}(x + ${bound}). ` +
        (r === 3
          ? `At x = −${bound + 1} the difference is ${-multiplier}. At x = −${bound - 1} it is ${multiplier}. Both values are allowed.`
          : `The condition ${cond} makes that difference ${['positive', 'negative', 'zero'][relation]}.`),
    }
  },
  quadratic_comparison(a, b, c, level) {
    const d = level === 1 ? 1 : level === 2 ? 2 : 3 + (c % 3)
    const h = 2 + (b % 9),
      span = 1 + (Math.floor(a / 4) % 6)
    const r = a % 4,
      sign = c % 2 ? -1 : 1
    const [lo, hi] = [
      [h + 1, h + span],
      [-h + 1, h - 1],
      [h, h],
      [0, h + span],
    ][r]
    const [left, right] = sign < 0 ? [-hi, -lo] : [lo, hi]
    const bound = `${h * h}/${d * d}`
    return {
      topic: 'Algebra',
      kind: 'qc',
      value: r,
      stem: `Let x = n/${d} for an integer n with ${left} ≤ n ≤ ${right}. Compare A, x², with B, ${bound}.`,
      solution:
        `Multiply both quantities by ${d * d}, which is positive. Compare n² with ${h * h} by comparing |n| with ${h}. ` +
        (r === 3
          ? `The allowed values n = 0 and n = ${sign * hi} produce squares 0 and ${hi * hi}, on opposite sides of ${h * h}.`
          : `The least and greatest possible magnitudes are ${Math.max(0, left, -right)} and ${Math.max(Math.abs(left), Math.abs(right))}. The square is always ${['above', 'below', 'equal to'][r]} ${h * h}.`),
    }
  },
  polygon(a, b, c, level) {
    const n = 5 + (a % 24),
      angleSum = 180 * (n - 2)
    const missing = 50 + b + c,
      total = angleSum - missing
    const count = level === 1 ? n : level === 2 ? n - 2 : n - 3
    const intro =
      level === 1
        ? `A convex polygon has ${n} sides.`
        : level === 2
          ? `A convex polygon can be split into ${count} triangles by drawing diagonals from one vertex.`
          : `Exactly ${count} diagonals can be drawn from one vertex of a convex polygon.`
    return {
      topic: 'Geometry',
      kind: 'single',
      value: missing,
      stem: `${intro} All but one of the interior angles total ${total}°. What is the remaining angle in degrees?`,
      solution: [
        level === 3 &&
          `The starting vertex and its two neighbors cannot be diagonal endpoints, so there are ${count} + 3 = ${n} sides.`,
        level === 2 && `A fan of ${count} triangles means the polygon has ${count} + 2 = ${n} sides.`,
        `The ${n - 2} triangles contribute ${n - 2} × 180° = ${angleSum}°. Subtract ${total}° to get ${missing}°.`,
      ]
        .filter(Boolean)
        .join(' '),
      errors: [
        [180 - missing, 'This is the exterior turn at the missing vertex.', 'formula_recall'],
        [
          Math.round((angleSum / n) * 100) / 100,
          'The mean angle need not equal the missing angle. The polygon need not be regular.',
        ],
        [
          Math.round((total / (n - 1)) * 100) / 100,
          'The mean of the known angles does not determine the missing one by itself.',
        ],
        [360 - missing, 'A full revolution is not the angle sum at this vertex.'],
        [missing + 180, 'This counts one extra triangle. A convex interior angle must be below 180 degrees.'],
        [180 / n, 'Dividing one triangle’s angle sum by the number of vertices ignores the other triangles.'],
      ],
    }
  },
  surface(a, b, c, level) {
    const l = 4 + (a % 18),
      w = (b % 10) + 3,
      h = c,
      cost = level === 3 ? 2 + (b % 5) : 1
    const area = (level === 1 ? 2 : 1) * l * w + 2 * (l + w) * h
    return {
      topic: 'Geometry',
      kind: 'single',
      value: area * cost,
      stem: `A rectangular box is ${l} m long, ${w} m wide and ${h} m high.${level === 1 ? ' It has a lid.' : ' It has no lid.'} All exterior faces, including the bottom, are painted once. ${level === 3 ? `Painting costs $${cost} per square meter. What is the total cost in dollars?` : 'How many square meters are painted?'}`,
      solution: `The four vertical faces span the perimeter, so their area is 2(${l} + ${w}) × ${h} = ${2 * (l + w) * h} m². Add ${level === 1 ? 'two bases' : 'one base'} of ${l * w} m²${level === 1 ? ' each' : ''} for ${area} m².${level === 3 ? ` Multiply by $${cost} per m² to obtain $${cost * area}.` : ''}`,
      errors: [
        [area, 'This gives the area before applying the cost per square meter.', 'unit_mismatch'],
        [
          l * w * h * cost,
          'Multiplying the three lengths measures volume. Paint covers surfaces.',
          'unit_mismatch',
        ],
        [
          (area + (level === 1 ? -1 : 1) * l * w) * cost,
          'Check whether the top face exists before counting it.',
        ],
        [2 * (l + w) * h * cost, 'The vertical panels alone omit the bottom and any lid.'],
        [(area - l * h) * cost, 'This omits one of the two long vertical panels.'],
        [(area + w * h) * cost, 'The pair of side panels has already been counted.'],
        [(area + l * h) * cost, 'The pair of long panels already covers the front and back.'],
        [(area + 2 * (w + l) * h) * cost, 'The perimeter already includes both pairs of sides.'],
      ],
    }
  },
  mode(a, b, c, level) {
    const low = a % 30,
      middle = low + c,
      high = middle + 1 + (b % 11)
    const left = 2 + (b % 6),
      right = left + 1 + (c % 4)
    const limit = right + 2 + (a % 4)
    const offsets = [left, right, right + 1, right + 2, limit + 1, limit + 2]
    const extra =
      level === 1
        ? ''
        : level === 2
          ? ` The sample size is at most ${left + right + limit}.`
          : ` The median after adding ${limit + left - right - 1} more observations of ${high} must still be ${middle}.`
    const choices = offsets.map((x) => {
      const enough = x > right,
        valid = enough && (level === 1 || (level === 2 ? x <= limit : x >= limit))
      const why = !enough
        ? `Frequency ${x} fails to beat ${right} outright.`
        : level === 1
          ? `Frequency ${x} exceeds both competing counts.`
          : level === 2
            ? `The sample would have ${left + x + right} observations. The cap is ${left + right + limit}.`
            : `After the addition there are ${left + limit - 1} high observations and ${left + x} below them. A strict majority must lie below the high value.`
      return { value: x, valid, why }
    })
    return {
      topic: 'Data analysis',
      kind: 'multi',
      value: 0,
      choices,
      stem: `A sample contains only ${left} observations of ${low}, x observations of ${middle}, and ${right} observations of ${high}. Its unique mode is ${middle}.${extra} Select every possible value of x.`,
      solution:
        `For ${middle} to be the sole mode, x must be greater than ${right}. A tie cannot qualify.` +
        (level === 1
          ? ''
          : level === 2
            ? ` Subtract the known ${left + right} observations from the cap to obtain x ≤ ${limit}.`
            : ` After the addition the high count is ${left + limit - 1}. It exceeds the low count, so the middle value remains the median exactly when ${left} + x > ${left + limit - 1}. Equality would put the two central positions in different groups. Thus x ≥ ${limit}.`),
    }
  },
  without_replacement(a, b, c, level) {
    const red = 2 + (a % 12),
      blue = 2 + (b % 9),
      other = level === 3 ? c : 0
    const total = red + blue + other,
      den = total * (total - 1)
    const num = level === 1 ? red * (red - 1) : level === 2 ? 2 * red * blue : red * (red - 1)
    const pool = level === 3 ? den - (total - red) * (total - red - 1) : den
    const event = [
      'both are red',
      'one is red and the other blue',
      'both are red given that at least one is red',
    ][level - 1]
    return {
      topic: 'Data analysis',
      kind: 'fraction',
      value: `${num}/${pool}`,
      stem: `A bag contains ${red} red and ${blue} blue counters${other ? ` and ${other} yellow counters` : ''}. Two are drawn uniformly without replacement. What is the probability that ${event}?`,
      solution:
        `There are ${total} × ${total - 1} = ${den} ordered draws.` +
        (level === 2
          ? ` Either color may come first. There are 2 × ${red} × ${blue} = ${num} favorable draws.`
          : ` Two reds occur in ${red} × ${red - 1} = ${num} draws.`) +
        (level === 3
          ? ` Exclude ${total - red} × ${total - red - 1} draws with no red from the denominator. This leaves ${pool} possible draws.`
          : '') +
        ` Divide favorable by eligible draws to get ${num}/${pool}.`,
    }
  },
  percentile(a, b, c, level) {
    const n = 100 * (1 + (a % 5)),
      p = 20 + b,
      tied = c
    const below = (n * p) / 100,
      above = n - below - tied,
      score = 50 + (a % 49)
    const task = [
      `Exactly ${p}% scored below ${score}. How many scored below ${score}?`,
      `Exactly ${p}% scored below ${score} and ${tied} scored exactly ${score}. How many scored above ${score}?`,
      `Exactly ${above} scored above ${score} and ${tied} scored exactly ${score}. What percentage scored strictly below ${score}?`,
    ][level - 1]
    return {
      topic: 'Data analysis',
      kind: 'numeric',
      value: [below, above, p][level - 1],
      stem: `In a group of ${n} applicants, each received one score. ${task}`,
      solution:
        level === 3
          ? `The above and tied groups account for ${above} + ${tied} = ${above + tied} people. The remaining ${below} are strictly below. Their share is 100 × ${below}/${n} = ${p}%.`
          : `A share of ${p}% corresponds to ${p} × ${n}/100 = ${below} people below the score.` +
            (level === 2
              ? ` Remove both these people and the ${tied} ties from ${n} to leave ${above} strictly above.`
              : ''),
    }
  },
  trend(a, b, c, level, seed) {
    const { data, group } = orderChart(a, b, c, seed)
    const [april, may, june] = data.values
    const quantity = april + june - 2 * may
    const amount = level === 1 ? june - april : level === 2 ? quantity : Math.floor((may * may) / april) + 1
    const task = [
      'What is the signed change in monthly orders from April to June?',
      'Subtract the April-to-May change from the May-to-June change. What is the signed result?',
      'Suppose only the June count could be revised. What is the smallest positive whole number of June orders for which the May-to-June percentage change would exceed the April-to-May percentage change?',
    ][level - 1]
    const solution = [
      `June minus April gives ${june} − ${april} = ${amount} orders. May does not affect this change.`,
      `The signed changes are ${may} − ${april} = ${may - april} and ${june} − ${may} = ${june - may} orders. Subtract in the requested order to get ${june - may} − (${may - april}) = ${quantity} orders.`,
      `Let J denote revised June orders. Comparing percentage changes is equivalent to comparing growth factors J/${may} and ${may}/${april}. Thus J > ${may * may}/${april}. Even if the ratio is an integer the inequality is strict, so take the next integer, ${amount} orders.`,
    ][level - 1]
    return { topic: 'Data analysis', kind: 'numeric', value: amount, stem: task, solution, data, group }
  },
  order_target(a, b, c, level, seed) {
    const { data, group } = orderChart(a, b, c, seed)
    const [april, may, june] = data.values
    const target = 110 + c,
      factor = level === 3 ? 2 : 1,
      refunds = level > 1 ? (b % 10) + 1 : 0
    const previous = april + may + june - refunds
    const needed = 4 * target - previous,
      amount = Math.ceil(needed / factor)
    return {
      topic: 'Data analysis',
      kind: 'numeric',
      value: amount,
      data,
      group,
      stem: `${refunds ? `Of the orders shown, ${refunds} are canceled and do not count. ` : ''}${level === 3 ? 'Each July order counts twice for a promotion. ' : ''}What is the minimum number of new July orders needed for an average of at least ${target} counted orders per month from April through July? Assume all July orders count.`,
      solution:
        `The four-month target is 4 × ${target} = ${4 * target}. The first three months supply ${april} + ${may} + ${june}${refunds ? ` − ${refunds}` : ''} = ${previous}, leaving ${needed}.` +
        (factor === 2
          ? ` Each July order contributes two, so divide by two and round up if needed to obtain ${amount} orders.`
          : ` Each July order contributes one, so ${amount} are needed.`),
    }
  },
}
function orderChart(a: number, b: number, c: number, seed: number) {
  return {
    group: 'orders-' + seed,
    data: { kind: seed % 2 ? 'line' : 'bar', values: [a + 50, b + 40, 55 + 3 * c] },
  }
}
