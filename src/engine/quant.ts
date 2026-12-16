import { shuffle, type Q, type Opt } from '../domain'
type Problem = [string, number, string, (x: number) => boolean]
type Template = (a: number, b: number, c: number) => Problem
const sum = (a: number, b: number) => a + b
const close = (x: number, y: number) => Math.abs(x - y) < 1e-7
function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a
}
const templates: Record<string, Template> = {
  percentages: (a, b) => [
    `What is ${b}% of ${100 * a}?`,
    a * b,
    `Divide ${100 * a} by 100, then multiply by ${b}.`,
    (x) => x / a === b,
  ],
  successive: (a, b, c) => [
    `A fund of ₹${a * 10000} gains ${b}% then loses ${c}%. What amount remains?`,
    a * (100 + b) * (100 - c),
    `Apply both multipliers in order. The new base is ${100 * a * (100 + b)}, then keep ${100 - c}%.`,
    (x) => close(x + (100 * a * (100 + b) * c) / 100, a * 10000 + 100 * a * b),
  ],
  reverse: (a, b) => [
    `After a ${b}% increase tuition is $${(100 + b) * a}. Find the previous fee in dollars.`,
    a * 100,
    `Each 1% of the old price is ${a}. Scale to 100%.`,
    (x) => x + (x * b) / 100 === (100 + b) * a,
  ],
  ratio: (a, b, c) => [
    `A grant of ${(a + b) * c} is split in the ratio ${a} to ${b}. Find the first share.`,
    a * c,
    `Divide the total by ${a + b} parts. Take ${a} parts of size ${c}.`,
    (x) => x * b === ((a + b) * c - x) * a,
  ],
  discount: (a, b, c) => [
    `A store pays ${a * 10000} and marks up by ${b}%, then discounts by ${c}%. Find signed profit.`,
    a * ((100 + b) * (100 - c) - 10000),
    `Subtract cost from ${100 * a * (100 + b)} × ${100 - c}/100.`,
    (x) => x === a * (100 * b - 100 * c - b * c),
  ],
  interest: (a, b, c) => [
    `Find simple interest alone on ${100 * a} at ${b}% per year for ${c} years.`,
    a * b * c,
    `Interest is constant at ${a * b} per year. Multiply by years.`,
    (x) => x / c / a === b,
  ],
  compound: (a, b) => [
    `An account holds ${10000 * a} at ${b}% compounded annually. What is its balance after two years?`,
    a * (100 + b) ** 2,
    `Multiply by (1 + ${b}/100) twice.`,
    (x) => x === 10000 * a + 200 * a * b + a * b * b,
  ],
  weighted: (a, b, c) => [
    `The mean for ${b} students is ${a}. For another ${c} it is ${a + b + c}. Find the combined mean.`,
    a + c,
    `Use total points ${a * b + (a + b + c) * c} over ${b + c} students.`,
    (x) => (x - a) * b === (a + b + c - x) * c,
  ],
  work: (a, b, c) => [
    `Two printers run at ${a} and ${b} sheets per minute. Minutes for ${(a + b) * c} sheets together?`,
    c,
    `Add rates to get ${a + b}. Divide sheets by this rate.`,
    (x) => x * a + x * b === (a + b) * c,
  ],
  speed: (a, b, c) => [
    `Two cyclists set off from the same point in opposite directions at ${a} and ${b} km/h. Separation after ${c} h in km?`,
    (a + b) * c,
    `Their relative speed is ${a + b} km/h. Multiply by time.`,
    (x) => x - a * c === b * c,
  ],
  mixtures: (a, b, c) => [
    `Mix ${a} L of a ${b}% solution with ${a} L of a ${b + 2 * c}% solution. Give the final percent assuming additive volumes.`,
    b + c,
    `Equal volumes give equal weights. Average the two concentrations.`,
    (x) => 2 * a * x === a * b + a * (b + 2 * c),
  ],
  divisibility: (a, b) => [
    `How many positive multiples of ${b} are strictly below ${a * b + 1}?`,
    a,
    `The last multiple is ${a * b}. Divide by the step.`,
    (x) => x * b < a * b + 1 && (x + 1) * b >= a * b + 1,
  ],
  remainders: (a, b, c) => [
    `What remainder does ${a * b + c} leave on division by ${b}?`,
    c % b,
    `Discard the multiple ${a * b} and reduce ${c} modulo ${b}.`,
    (x) => x >= 0 && x < b && Number.isInteger((a * b + c - x) / b),
  ],
  factorization: (a, b) => [
    `What is the largest integer k such that 2^k divides ${2 * a + 1} × 8^${b}?`,
    3 * b,
    `The first factor is odd. Each 8 contributes three factors of 2.`,
    (x) => (BigInt(8) ** BigInt(b) * BigInt(2 * a + 1)) % 2n ** BigInt(x + 1) === 2n ** BigInt(x),
  ],
  gcd: (a, b) => [
    `Find the greatest common divisor of ${a * b} and ${a * (b + 1)}.`,
    a,
    `Any common divisor divides their difference ${a}, which divides both.`,
    (x) => gcd(a * b, a * (b + 1)) === x,
  ],
  lcm: (a, b) => [
    `Find the least common multiple of ${a * b} and ${a * (b + 1)}.`,
    a * b * (b + 1),
    `Remove the common factor ${a}. Consecutive factors are coprime. Multiply them and restore it once.`,
    (x) => x * gcd(a * b, a * (b + 1)) === a * b * a * (b + 1),
  ],
  linear: (a, b, c) => [
    `Solve ${b}x − ${c} = ${a * b - c}.`,
    a,
    `Add ${c} to each side and divide by ${b}.`,
    (x) => b * x - c === a * b - c,
  ],
  systems: (a, b, c) => [
    `If x+y=${a + b} and ${c}x+y=${c * a + b}, find y.`,
    b,
    `Subtract to get ${c - 1}x=${(c - 1) * a}. Substitute x=${a} in the first equation.`,
    (y) => c * (a + b - y) + y === c * a + b,
  ],
  quadratic: (a, b) => [
    `Find the larger root of x² − ${2 * a + b}x + ${a * (a + b)} = 0.`,
    a + b,
    `Look for factors with sum ${2 * a + b}. They are ${a} and ${a + b}.`,
    (x) => x * x - (2 * a + b) * x + a * (a + b) === 0 && 2 * x > 2 * a + b,
  ],
  inequalities: (a, b, c) => [
    `Find the least integer x satisfying ${c} − ${b}x < ${c - b * a}.`,
    a + 1,
    `Divide by −${b} and reverse the sign. Take the next integer after ${a}.`,
    (x) => c - b * x < c - b * a && c - b * (x - 1) >= c - b * a,
  ],
  exponents: (a, b, c) => [
    `If ${c}^x = ${c}^${a + b} ÷ ${c}^${b}, find x.`,
    a,
    `Subtract exponents of equal bases. Compute ${a + b} − ${b}.`,
    (x) => x + b === a + b,
  ],
  roots: (a, b) => [
    `Find √${(a + b) ** 2} − √${b * b}.`,
    a,
    `Take positive roots ${a + b} and ${b} before subtracting.`,
    (x) => (x + b) ** 2 === (a + b) ** 2 && x >= 0,
  ],
  expansion: (a, b) => [
    `What is the coefficient of x in (x + ${a})(x − ${b})?`,
    a - b,
    `Only cross products contribute. Combine ${a}x and −${b}x.`,
    (x) => (1 + a) * (1 - b) === 1 + x - a * b,
  ],
  functions: (a, b, c) => [
    `For f(t)=${b}t + ${a}, evaluate f(f(${c})).`,
    b * (b * c + a) + a,
    `First find f(${c})=${b * c + a}. Insert it as the next input.`,
    (x) => x === b * b * c + (b + 1) * a,
  ],
  sequences: (a, b, c) => [
    `An arithmetic sequence starts at ${a} with difference ${b}. Find term ${c}.`,
    a + b * (c - 1),
    `Count ${c - 1} jumps from the first term.`,
    (x) =>
      x ===
      Array(c - 1)
        .fill(b)
        .reduce(sum, a),
  ],
  absolute: (a, b) => [
    `Find the sum of all solutions of |x − ${a}| = ${b}.`,
    2 * a,
    `The two solutions sit ${b} units either side of ${a}. Their offsets cancel.`,
    (x) => x === a - b + (a + b),
  ],
  translation: (a, b, c) => [
    `A trip costs ${a} plus ${b} per km. How many km can you ride for exactly ${a + b * c}?`,
    c,
    `Remove the fixed cost ${a} before dividing by the distance rate.`,
    (x) => x * b + a === a + b * c,
  ],
  angles: (a, b) => [
    `Adjacent angles on a line measure ${a}° and (x + ${b})°. Find x.`,
    180 - a - b,
    `A straight angle is 180°. Subtract ${a + b}.`,
    (x) => a + x + b === 180,
  ],
  triangles: (a, b) => [
    `A triangle has base ${a * 2} and perpendicular height ${b}. Find its area.`,
    a * b,
    `Halve the base to ${a} and multiply by the height.`,
    (x) => (2 * x) / b === 2 * a,
  ],
  similarity: (a, b, c) => [
    `Similar triangles have corresponding bases ${a} and ${a * c}. The first has height ${b}. Find the corresponding height of the second.`,
    b * c,
    `The length multiplier is ${c}. Apply it to height as well.`,
    (x) => a * x === a * c * b,
  ],
  pythagoras: (a, b) => [
    `A right triangle has legs ${a * a + 2 * a * b} and ${2 * b * (a + b)}. Find the hypotenuse.`,
    (a + b) ** 2 + b * b,
    `Add the squared legs and take the positive root of ${((a + b) ** 2 + b * b) ** 2}.`,
    (x) => x * x === (a * a + 2 * a * b) ** 2 + (2 * b * (a + b)) ** 2,
  ],
  circles: (a, b) => [
    `Two concentric circles have radii ${a + b} and ${b}. Find the area between them divided by π.`,
    a * (a + 2 * b),
    `Subtract the squares of the radii. Factor the difference as ${a} × ${a + 2 * b}.`,
    (x) => x + b * b === (a + b) ** 2,
  ],
  perimeter: (a, b) => [
    `A rectangle has perimeter ${2 * (a + b)} and width ${b}. Find its area.`,
    a * b,
    `Half the perimeter is ${a + b}. Subtract width and multiply by width.`,
    (x) => 2 * (x / b + b) === 2 * (a + b),
  ],
  volume: (a, b, c) => [
    `Find the volume of a rectangular prism with edges ${a}, ${b}, and ${c}.`,
    a * b * c,
    `Multiply base area ${a * b} by height ${c}.`,
    (x) => x / c / b === a,
  ],
  coordinates: (a, b, c) => [
    `A segment has endpoints (${a}, ${b}) and (${a + 2 * c}, 0). Find the midpoint’s x-coordinate.`,
    a + c,
    `Average the two horizontal coordinates. The vertical coordinates are irrelevant.`,
    (x) => x - a === a + 2 * c - x,
  ],
  slope: (a, b, c) => [
    `Find the slope through (${b}, ${a}) and (${b + c}, ${a + b * c}).`,
    b,
    `Divide rise ${b * c} by run ${c}.`,
    (x) => a + c * x === a + b * c,
  ],
  distance: (a, b, c) => [
    `Find the distance from (${a}, ${b}) to (${a + 3 * c}, ${b + 4 * c}).`,
    5 * c,
    `The changes are ${3 * c} and ${4 * c}. Recognize a scaled 3–4–5 triangle.`,
    (x) => x * x === (3 * c) ** 2 + (4 * c) ** 2,
  ],
  comparison: (a, b) => {
    const relation = a % 4
    const condition = ['x > ' + a, '0 < x < ' + a, 'x = ' + a, 'x > 0'][relation]
    return [
      `A rectangle has width ${b} and length x, where ${condition}. Compare A, its area, with B, ${a * b}.`,
      relation,
      relation === 3
        ? `At x=${a - 1}, A is smaller. At x=${a + 1}, A is larger. Both satisfy x > 0.`
        : `Since the width ${b} is positive, divide both quantities by it. Compare x with ${a} directly using ${condition}.`,
      (x) => b > 0 && a > 1 && x === relation && (x !== 3 || (b * (a - 1) < a * b && b * (a + 1) > a * b)),
    ]
  },
  mean: (a, b, c) => [
    `The mean of ${b}, ${c} and x is ${a}. Find x.`,
    3 * a - b - c,
    `Multiply the mean by 3 and subtract the known total ${b + c}.`,
    (x) => (b + c + x) / 3 === a,
  ],
  median: (a, b, c) => [
    `Find the median of ${a + b + c}, ${a}, ${a + b}, ${a - 1}, ${a + b + 1}.`,
    a + b,
    `Sort the five observations. Two are below ${a + b} and two above.`,
    (x) => [a + b + c, a, a + b, a - 1, a + b + 1].sort((u, v) => u - v)[2] === x,
  ],
  range: (a, b, c) => [
    `Find the range of ${a}, ${a + b}, ${a - c} and ${a + 1}.`,
    b + c,
    `Subtract minimum ${a - c} from maximum ${a + b}.`,
    (x) => x + a - c === a + b,
  ],
  spread: (a, b, c) => [
    `A dataset has standard deviation ${a}. Each observation t becomes ${b}t + ${c}. Find the new standard deviation.`,
    b * a,
    `Translation by ${c} cancels in deviations. Scale the spread by ${b}.`,
    (x) => x ** 2 === b ** 2 * a ** 2,
  ],
  probability: (a, b) => [
    `A box contains ${a} amber and ${b} blue tiles. What fraction are blue?`,
    b / (a + b),
    `Count ${b} favorable outcomes out of ${a + b} equally likely tiles.`,
    (x) => close(x * (a + b), b),
  ],
  conditional: (a, b, c) => [
    `Of ${a + b + c} tickets, ${a + b} are local and ${b} of those are free. Given a random ticket is local, find the probability it is free.`,
    b / (a + b),
    `Restrict the denominator to ${a + b} local tickets. Only ${b} qualify.`,
    (x) => close(x * (a + b), b),
  ],
  permutations: (a, b) => [
    `From ${a + b} candidates, choose a chair and a different deputy. How many ordered pairs?`,
    (a + b) * (a + b - 1),
    `Choose the chair in ${a + b} ways then the deputy in ${a + b - 1} ways.`,
    (x) =>
      x ===
      Array(a + b)
        .fill(a + b - 1)
        .reduce(sum),
  ],
  combinations: (a, b) => [
    `How many unordered pairs of distinct books can be drawn from ${a + b} books?`,
    ((a + b) * (a + b - 1)) / 2,
    `Count ordered picks, then divide by 2 because reversing a pair changes nothing.`,
    (x) => x === Array.from({ length: a + b }, (_, i) => i).reduce(sum),
  ],
  table: (a, b, c) => [
    'Find the total for the three months.',
    a + b + c,
    `Add all three values, starting with ${a + b} for April and May.`,
    (x) => x - c === a + b,
  ],
  change: (a, b) => [
    'Find the signed change from April to May.',
    b - a,
    `Subtract April (${a}) from May (${b}). Keep the sign.`,
    (x) => a + x === b,
  ],
  multiples: (a, b) => [
    `Select every multiple of ${b} in the list starting at ${a * b}.`,
    a * b,
    `Check divisibility by ${b}. Consecutive multiples differ by ${b}.`,
    (x) => x % b === 0,
  ],
}
export const families = Object.keys(templates)
export function option(text: string, why: string, trap = 'arithmetic_slip', i = 0): Opt {
  return { id: 'o' + i, text, why, trap, tempting: why }
}
export function generate(seed: number, skill: string, difficulty: number): Q {
  const index = families.indexOf(skill)
  if (index < 0 || ![1, 2, 3].includes(difficulty)) throw Error('Unknown family or level')
  const a = 2 + (seed % 151),
    b = 3 + ((Math.floor(seed / 151) + seed * 31) % 53),
    c = 2 + ((Math.floor(seed / 3589) + seed * 7) % 13)
  const [stem, x, method, check] = templates[skill](a, b, c)
  if (!check(x)) throw Error(skill + ' invariant')
  const topic = index < 16 ? 'Arithmetic' : index < 27 ? 'Algebra' : index < 38 ? 'Geometry' : 'Data analysis'
  const isData = ['table', 'change'].includes(skill),
    multi = skill === 'multiples',
    qc = skill === 'comparison'
  const fraction = ['probability', 'conditional'].includes(skill)
  const choice = !fraction && !isData && !multi && !qc && seed % 3 === 0
  let interaction: Q['interaction'] = { kind: fraction ? 'fraction' : 'numeric' }
  let answer = [fraction ? b + '/' + (a + b) : String(x)]
  const trap =
    topic === 'Geometry'
      ? 'formula_recall'
      : topic === 'Algebra'
        ? 'inverse_operation_error'
        : topic === 'Data analysis'
          ? 'data_interpretation_error'
          : 'arithmetic_slip'
  if (choice || multi || qc) {
    const errors: [number, string, string][] = []
    const add = (value: number, description: string, tag = trap) => {
      if (value !== x && Number.isSafeInteger(value) && !errors.some(([n]) => n === value))
        errors.push([value, description, tag])
    }
    if (skill === 'percentages') {
      add(a * 100 + b, 'Adding a rate directly to a quantity mixes units.', 'unit_mismatch')
      add(
        a * (100 + b),
        'This gives the increased total instead of the requested part.',
        'wrong_percentage_base',
      )
      add(a * (100 - b), 'This is what remains after a decrease.', 'wrong_percentage_base')
    }
    if (skill === 'successive' || skill === 'discount') {
      add(
        x + a * b * c,
        'Combining the two rates additively ignores the changed base.',
        'wrong_percentage_base',
      )
      add(x + a * (100 + b) * c, 'This leaves out the final discount.', 'wrong_percentage_base')
    }
    if (skill === 'linear')
      add(a * b, 'This stops before dividing both sides by the coefficient.', 'inverse_operation_error')
    if (skill === 'triangles')
      add(2 * x, 'This uses the full rectangle area and omits the factor of one half.')
    if (skill === 'combinations')
      add(2 * x, 'This counts both orders even though order is irrelevant.', 'counting_error')
    if (skill === 'permutations')
      add(x / 2, 'This collapses distinct assignments to different roles.', 'counting_error')
    if (skill === 'inequalities')
      add(a, 'Equality is excluded by the strict inequality.', 'inequality_direction')
    add(-x, 'Reversing the final sign gives this value.', 'arithmetic_slip')
    add(x * 10, 'The decimal point has shifted one place to the right.', 'arithmetic_slip')
    add(x + 1, 'Counting the endpoint once too often adds one.', 'arithmetic_slip')
    add(x - 1, 'Dropping a final unit gives one less than required.', 'arithmetic_slip')
    add(x + 2, 'An extra two units were included in the total.', 'arithmetic_slip')
    add(x - 2, 'Two units were lost in the last operation.', 'arithmetic_slip')
    const texts = qc
      ? ['A is greater', 'B is greater', 'The quantities are equal', 'The relationship cannot be determined']
      : multi
        ? [x, x + 1, x + b, x + b + 1].map(String)
        : [x, ...errors.slice(0, 4).map((row) => row[0])].map(String)
    const items = texts.map((text, i) =>
      option(
        text,
        qc
          ? 'Check the domain before deciding. ' + method
          : multi
            ? `Dividing ${text} by ${b} leaves remainder ${Number(text) % b}.`
            : (errors[i - 1]?.[1] ?? method) + ' ' + method,
        qc ? 'qc_case_miss' : multi ? 'counting_error' : (errors[i - 1]?.[2] ?? trap),
        i,
      ),
    )
    interaction = { kind: multi ? 'multi' : qc ? 'qc' : 'single', options: qc ? items : shuffle(items, seed) }
    answer = multi ? ['o0', 'o2'] : qc ? ['o' + x] : ['o0']
  }
  const fast = method.split('. ')[0] + (method.includes('. ') ? '.' : '')
  const fingerprint = skill + ':' + (isData ? [a, b, c] : stem)
  return {
    id: 'q-' + skill + '-' + seed,
    version: '2.0.0',
    exam: 'GRE',
    section: 'Quant',
    type: isData ? 'data' : qc ? 'comparison' : interaction.kind === 'multi' ? 'multiple' : interaction.kind,
    topic,
    skill,
    difficulty,
    b: difficulty - 2,
    stem,
    interaction,
    answer,
    slots: 1,
    explanation: method,
    fast,
    hints: [topic + ' • ' + skill, fast, method],
    target: [75, 100, 120][difficulty - 1],
    lesson: skill,
    source: 'Parametric 2',
    status: 'machine',
    params: [a, b, c],
    seed,
    fingerprint,
    ...(isData
      ? { group: 'chart-' + seed, data: { kind: ['table', 'bar', 'line'][seed % 3], values: [a, b, c] } }
      : {}),
  }
}
export function verifyQuant(q: Q) {
  if (!q.params || q.seed === undefined) return false
  const [a, b, c] = q.params
  const [, x, , test] = templates[q.skill](a, b, c)
  if (a <= 0 || b <= 0 || c <= 0 || !test(x)) return false
  const i = q.interaction
  if (i.kind === 'qc') return q.answer.join() === 'o' + (a % 4)
  if ('options' in i)
    return i.options.every(
      (o) =>
        q.answer.includes(o.id) === (i.kind === 'multi' ? Number(o.text) % b === 0 : Number(o.text) === x),
    )
  const [num, den = 1] = q.answer[0].split('/').map(Number)
  return den > 0 && close(x, num / den) && test(num / den)
}
