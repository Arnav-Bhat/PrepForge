import { shuffle, type Q, type Opt } from '../domain'
import { advanced, comparisonLabels, type QuantTask, type ErrorChoice } from './mathAdvanced'
import { mathTeaching } from './mathTeaching'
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
    `The new fee is ${100 + b}% of the original. Dividing $${(100 + b) * a} by ${100 + b} gives $${a} per percentage point. Multiply by 100.`,
    (x) => x + (x * b) / 100 === (100 + b) * a,
  ],
  ratio: (a, b, c) => [
    `A grant of ${(a + b) * c} is split in the ratio ${a} to ${b}. Find the first share.`,
    a * c,
    `Divide the total by ${a + b} parts. Take ${a} parts of size ${c}.`,
    (x) => x * b === ((a + b) * c - x) * a,
  ],
  discount: (a, b, c) => [
    `An item costs a store $${a * 10000}. The store marks it up by ${b}%, then discounts the marked price by ${c}%. Find the signed profit in dollars.`,
    a * ((100 + b) * (100 - c) - 10000),
    `The marked price is $${100 * a * (100 + b)}. Keep ${100 - c}% of that to get a sale price of $${a * (100 + b) * (100 - c)}. Subtract the original cost of $${a * 10000}.`,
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
    `The first year gives ${a * 100 * (100 + b)}. Multiply by (1 + ${b}/100) once more for the second year.`,
    (x) => x === 10000 * a + 200 * a * b + a * b * b,
  ],
  weighted: (a, b, c) => [
    `The mean for ${b} students is ${a}. For another ${c} it is ${a + b + c}. Find the combined mean.`,
    a + c,
    `The group totals are ${a * b} and ${(a + b + c) * c} points. Divide their sum, ${a * b + (a + b + c) * c}, by the combined count ${b + c}.`,
    (x) => (x - a) * b === (a + b + c - x) * c,
  ],
  work: (a, b, c) => [
    `Two printers run at ${a} and ${b} sheets per minute. Minutes for ${(a + b) * c} sheets together?`,
    c,
    `Add rates to get ${a + b}. Divide sheets by this rate.`,
    (x) => x * a + x * b === (a + b) * c,
  ],
  speed: (a, b, c) => [
    `Two trains leave the same station in opposite directions on a straight track at ${a} and ${b} km/h. Separation after ${c} h in km?`,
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
    `The last multiple is ${a * b}. Divide by the step of ${b} to count all positive multiples through this one.`,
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
    `The first factor is odd. Each 8 contributes three factors of 2, giving 3 × ${b} in all.`,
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
    `Subtract ${c} from both sides. Divide by −${b} and reverse the sign. Take the next integer after ${a}.`,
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
    `Only the two cross products supply a factor of x. Combine ${a}x and −${b}x.`,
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
    `Both solutions lie ${b} units from ${a}. The roots are ${a - b} and ${a + b}. Their offsets cancel when added.`,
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
    `Divide the second base by the first to get the length multiplier ${c}. Apply it to height as well.`,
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
    `Find the volume of a rectangular prism with three perpendicular edge lengths ${a}, ${b}, and ${c}.`,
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
    `A box contains ${a} amber and ${b} blue tiles only. What fraction are blue?`,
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
    `Select every multiple of ${b} from the choices. The smallest choice is ${a * b}.`,
    a * b,
    `Check each choice by dividing by ${b}. The products ${a} × ${b} and ${a + 1} × ${b} have remainder zero. Each other choice leaves remainder one.`,
    (x) => x % b === 0,
  ],
}

export const families = [...Object.keys(templates), ...Object.keys(advanced)]
export function option(text: string, why: string, trap = 'arithmetic_slip', i = 0): Opt {
  return { id: 'o' + i, text, trap, why, tempting: why }
}
function choicesFor(skill: string, a: number, b: number, c: number, x: number): ErrorChoice[] {
  switch (skill) {
    case 'percentages':
      return [
        [100 * a + b, 'Adding a rate directly to a quantity mixes units.', 'unit_mismatch'],
        [
          a * (100 + b),
          'This gives the increased total. Only the percentage part was requested.',
          'wrong_percentage_base',
        ],
        [a * (100 - b), 'This is what remains after a decrease.', 'wrong_percentage_base'],
        [100 * x, 'The percent sign requires division by 100.', 'unit_mismatch'],
      ]
    case 'successive':
    case 'discount':
      return [
        [x + a * b * c, 'Adding the rates ignores the new base for the decrease.', 'wrong_percentage_base'],
        [x + a * (100 + b) * c, 'This leaves out the final percentage decrease.', 'wrong_percentage_base'],
        [x - a * b * (100 - c), 'The initial increase was omitted.', 'wrong_percentage_base'],
        [x + 2 * a * (100 + b) * c, 'The second change decreases the amount.'],
      ]
    case 'reverse':
      return [
        [a * (100 + b), 'That is the increased price.'],
        [a, 'That is one percent of the original price.'],
        [a * (100 - b), 'This applies a decrease to the original amount.'],
        [a * b, 'This is the size of the increase.'],
      ]
    case 'ratio':
      return [
        [b * c, 'This is the second share.'],
        [(a + b) * c, 'This is the entire grant.'],
        [c, 'This gives one ratio unit.'],
        [a + b, 'This counts parts without pricing them.'],
      ]
    case 'interest':
      return [
        [x + 100 * a, 'This includes the principal.'],
        [a * b, 'This gives interest for just one year.'],
        [100 * a, 'That is the principal.'],
        [100 * x, 'Convert a percent to a decimal before multiplying.'],
      ]
    case 'compound':
      return [
        [x - a * b * b, 'This gives simple interest plus principal.'],
        [x - 10000 * a, 'This gives the interest alone.'],
        [100 * a * (100 + b), 'This stops after one year.'],
        [10000 * a, 'This is the opening balance.'],
      ]
    case 'weighted':
      return [
        [a + (b + c) / 2, 'A straight mean ignores the group sizes.'],
        [a + b, 'This swaps the group sizes.'],
        [x * (b + c), 'The total points still need dividing by the student count.'],
        [a, 'This omits the second group.'],
        [a + b + c, 'This omits the first group.'],
      ]
    case 'work':
      return [
        [a + b, 'This gives sheets per minute.'],
        [(a + b) * c, 'This is the number of sheets.'],
        [((a + b) * c) / a, 'This assumes only the first printer runs.'],
        [((a + b) * c) / b, 'This assumes only the second printer runs.'],
        [2 * c, 'Averaging the rates halves the joint rate.'],
      ]
    case 'speed':
      return [
        [Math.abs(a - b) * c, 'Subtracting speeds is appropriate for travel in the same direction.'],
        [a * c, 'This includes only the first train.'],
        [b * c, 'This includes only the second train.'],
        [a + b, 'This gives separation per hour.'],
      ]
    case 'mixtures':
      return [
        [b, 'This is the weaker concentration.'],
        [b + 2 * c, 'This is the stronger concentration.'],
        [c, 'This is half the gap between the concentrations.'],
        [2 * c, 'This is the gap between the concentrations.'],
      ]
    case 'divisibility':
      return [
        [a * b, 'This is the largest eligible multiple.'],
        [a + 1, 'This includes zero or the first multiple past the limit.'],
        [a - 1, 'This misses the last multiple.'],
        [b, 'This is the spacing between consecutive multiples.'],
      ]
    case 'remainders':
      return [
        [(x + 1) % b, 'This is the remainder after adding one to the dividend.'],
        [(x + b - 1) % b, 'This is the remainder after subtracting one.'],
        [b, 'A remainder must be smaller than the divisor.'],
        [a + Math.floor(c / b), 'This is the quotient.'],
      ]
    case 'factorization':
      return [
        [b, 'Each factor of eight contributes more than one two.'],
        [8 * b, 'Use the exponent when eight is written as a power of two.'],
        [x + 1, 'The first factor is odd, so it contributes no extra two.'],
        [2 * b, 'This treats the base as four.'],
      ]
    case 'gcd':
    case 'lcm':
      return [
        [a * b, 'The smaller input is not a multiple of the larger and does not divide it.'],
        [a * (b + 1), 'The larger input does not divide the smaller and is not its multiple.'],
        [a * a * b * (b + 1), 'Multiplying both numbers counts their shared factors twice.'],
        [skill === 'gcd' ? a * b * (b + 1) : a, 'This swaps the common divisor with the common multiple.'],
      ]
    case 'linear':
      return [
        [a * b, 'This stops before dividing both sides by the coefficient.'],
        [a * b - c, 'That is the right side before isolating the variable.'],
        [(a * b - 2 * c) / b, 'Undo subtraction by adding to both sides.'],
      ]
    case 'systems':
      return [
        [a, 'This gives x. The question asks for y.'],
        [a + b, 'This is the sum of the variables.'],
        [(c - 1) * a, 'This is the difference between right sides.'],
        [c * a + b, 'This is the second equation’s right side.'],
      ]
    case 'quadratic':
      return [
        [a, 'This is the smaller root.'],
        [2 * a + b, 'This is the sum of the roots.'],
        [a * (a + b), 'This is the product of the roots.'],
        [b, 'This is the gap between the roots.'],
      ]
    case 'inequalities':
      return [
        [a, 'Strict inequality excludes the endpoint.', 'inequality_direction'],
        [a - 1, 'Dividing by a negative reverses the inequality.', 'inequality_direction'],
        [a + 2, 'This works, but the preceding integer also works.'],
      ]
    case 'exponents':
      return [
        [a + 2 * b, 'The quotient rule subtracts exponents.'],
        [a + b, 'This is the numerator exponent.'],
        [b, 'This is the denominator exponent.'],
        [c, 'This is the common base.'],
      ]
    case 'roots':
      return [
        [a + b, 'This evaluates only the first radical.'],
        [a + 2 * b, 'This adds the square roots.'],
        [(a + b) ** 2 - b * b, 'The radicands were subtracted before taking roots.'],
        [a * a, 'This squares the resulting difference.'],
      ]
    case 'expansion':
      return [
        [a + b, 'The second constant carries a minus sign.'],
        [-a * b, 'The product of the constants gives the constant term.'],
        [a, 'This omits the negative cross term.'],
        [-b, 'This omits the positive cross term.'],
      ]
    case 'functions':
      return [
        [b * c + a, 'The inner evaluation is only the first step.'],
        [2 * (b * c + a), 'Applying the function twice is different from doubling.'],
        [b * b * c + a, 'The first constant also passes through the outer multiplication.'],
        [b * (b * c + a), 'The outer constant is missing.'],
      ]
    case 'sequences':
      return [
        [x + b, 'There are fewer jumps than terms.'],
        [x - b, 'This stops one term early.'],
        [x - a, 'This measures total change without the starting value.'],
        [a * c, 'The common difference should drive the growth.'],
      ]
    case 'absolute':
      return [
        [a + b, 'This gives only the upper solution.'],
        [a - b, 'This gives only the lower solution.'],
        [a, 'This gives the midpoint of the roots.'],
        [2 * b, 'This is the distance between the two roots.'],
      ]
    case 'translation':
      return [
        [a + b * c, 'This is the fare in money.'],
        [(a + b * c) / b, 'Remove the flat fee before dividing.'],
        [b * c, 'This is the variable part of the fare.'],
      ]
    case 'angles':
      return [
        [180 - a, 'The second angle also includes an added constant.'],
        [180 - a + b, 'Subtract the added constant when isolating x.'],
        [360 - a - b, 'A straight angle is half a full turn.'],
        [a + b, 'This is the known portion of the angle sum.'],
      ]
    case 'triangles':
      return [
        [2 * x, 'The bounding parallelogram has twice the triangle area.'],
        [x / 2, 'The base was halved twice.'],
        [2 * a + b, 'Areas require a product of length dimensions.'],
        [a + b, 'Halving the base still leaves a multiplication to perform.'],
      ]
    case 'similarity':
      return [
        [x * c, 'A length scales by the linear ratio. Squaring it scales area.'],
        [b / c, 'The second triangle is larger.'],
        [c, 'This gives the scale factor alone.'],
        [a * c, 'This is the larger base.'],
        [b + c, 'Scale by multiplication.'],
      ]
    case 'pythagoras':
    case 'distance': {
      const u = skill === 'distance' ? 3 * c : a * a + 2 * a * b,
        v = skill === 'distance' ? 4 * c : 2 * b * (a + b)
      return [
        [u + v, 'The sum of the legs exceeds the straight-line distance.'],
        [x * x, 'This is the squared distance.'],
        [u, 'One leg alone misses the other direction.'],
        [v, 'One leg alone misses the other direction.'],
      ]
    }
    case 'circles':
      return [
        [a * a, 'The square of the radius difference omits cross terms.'],
        [(a + b) ** 2, 'This includes the inner disk.'],
        [b * b, 'This gives the inner disk alone.'],
        [x + 2 * b * b, 'The inner area should be subtracted.'],
      ]
    case 'perimeter':
      return [
        [a + b, 'This is half the perimeter.'],
        [a, 'This is the missing side length.'],
        [2 * (a + b), 'That is the perimeter.'],
        [b * (2 * a + b), 'Halve the perimeter before subtracting the width.'],
      ]
    case 'volume':
      return [
        [a * b, 'The base area needs a height.'],
        [a * b + a * c + b * c, 'This is half the surface area.'],
        [a + b + c, 'The sum of three lengths does not give volume.'],
        [2 * (a * b + b * c + c * a), 'This computes surface area.'],
      ]
    case 'coordinates':
      return [
        [2 * x, 'This is the sum of horizontal coordinates.'],
        [c, 'Half the horizontal displacement is measured from the first point.'],
        [b / 2, 'This gives the vertical midpoint coordinate.'],
        [a + 2 * c, 'This is the second endpoint.'],
      ]
    case 'slope':
      return [
        [b * c, 'Divide the rise by the run.'],
        [c, 'This gives only the run.'],
        [a + b * c, 'This is the second vertical coordinate.'],
        [-b, 'Use the same order for both differences.'],
      ]
    case 'mean':
      return [
        [3 * a, 'This is the total of all three entries.'],
        [b + c, 'This sums only the known entries.'],
        [a - b - c, 'Convert the mean to a total before subtracting.'],
        [3 * a - b, 'The other known value still needs subtracting.'],
      ]
    case 'median':
      return [
        [a, 'This is one position below the middle.'],
        [a + b + 1, 'This is one position above the middle.'],
        [a - 1, 'This is the minimum.'],
        [a + b + c, 'This is the maximum.'],
      ]
    case 'range':
      return [
        [a + b, 'The maximum alone is insufficient.'],
        [a - c, 'This is the minimum.'],
        [b, 'This measures the gap from the first entry to the maximum.'],
        [Math.abs(b - c), 'The two positive offsets add to span the extremes.'],
      ]
    case 'spread':
      return [
        [x + c, 'A common shift leaves distances from the mean unchanged.'],
        [x * b, 'This uses the scaling factor for variance.'],
        [a, 'Scaling changes spread.'],
        [a + c, 'This retains the shift and drops the multiplier.'],
      ]
    case 'permutations':
    case 'combinations': {
      const n = a + b
      return [
        [
          skill === 'permutations' ? x / 2 : 2 * x,
          'Check whether reversing the pair creates a new outcome.',
          'counting_error',
        ],
        [n * n, 'This permits a repeated pick and counts both orders.'],
        [n, 'The second selection still needs counting.'],
        [(n * (n + 1)) / 2, 'This counts unordered pairs with repeated picks allowed.'],
      ]
    }
    default:
      return []
  }
}

function legacy(skill: string, seed: number, a: number, b: number, c: number): QuantTask {
  const [stem, x, solution, check] = templates[skill](a, b, c)
  if (!check(x)) throw Error(skill + ' invariant')
  const i = families.indexOf(skill)
  const topic: QuantTask['topic'] =
    i < 16 ? 'Arithmetic' : i < 27 ? 'Algebra' : i < 38 ? 'Geometry' : 'Data analysis'
  const base = { topic, stem, solution, value: x }
  switch (skill) {
    case 'table':
    case 'change':
      return {
        ...base,
        kind: 'numeric',
        group: 'chart-' + seed,
        data: { kind: ['table', 'bar', 'line'][seed % 3], values: [a, b, c] },
      }
    case 'comparison':
      return { ...base, kind: 'qc' }
    case 'probability':
    case 'conditional':
      return { ...base, kind: 'fraction', value: b + '/' + (a + b) }
    case 'multiples':
      return {
        ...base,
        kind: 'multi',
        choices: [x, x + 1, x + b, x + b + 1].map((value) => ({
          value,
          valid: value % b === 0,
          why: `Dividing ${value} by ${b} leaves remainder ${value % b}.`,
        })),
      }
    default:
      return seed % 3
        ? { ...base, kind: 'numeric' }
        : { ...base, kind: 'single', errors: choicesFor(skill, a, b, c, x) }
  }
}

function response(task: QuantTask, seed: number): Pick<Q, 'interaction' | 'answer' | 'explanation'> {
  const { kind, solution, value, topic } = task
  if (kind === 'multi') {
    const choices = task.choices!
    const items = choices.map(({ value, why }, i) => option(String(value), why, 'counting_error', i))
    const valid = choices
      .filter((o) => o.valid)
      .map((o) => o.value)
      .sort((x, y) => x - y)
    return {
      interaction: { kind, options: shuffle(items, seed) },
      answer: items.filter((_, i) => choices[i].valid).map((o) => o.id),
      explanation: solution + ' Select ' + valid.join(', ') + '.',
    }
  }
  if (kind === 'qc') {
    const options = comparisonLabels.map((label, i) => option(label, solution, 'qc_case_miss', i))
    return {
      interaction: { kind, options },
      answer: ['o' + value],
      explanation: solution + ' ' + comparisonLabels[Number(value)] + '.',
    }
  }
  const explanation = solution + ' The answer is ' + value + '.'
  if (kind !== 'single') return { interaction: { kind }, answer: [String(value)], explanation }
  const trap =
    topic === 'Geometry'
      ? 'formula_recall'
      : topic === 'Algebra'
        ? 'inverse_operation_error'
        : topic === 'Data analysis'
          ? 'data_interpretation_error'
          : 'arithmetic_slip'
  const options = [option(String(value), solution, trap)]
  const add = ([n, why, tag]: ErrorChoice) => {
    if (
      options.length < 5 &&
      Number.isFinite(n) &&
      Number(n.toFixed(2)) === n &&
      !options.some((o) => Number(o.text) === n)
    )
      options.push(option(String(n), why, tag || trap, options.length))
  }
  for (const error of task.errors!) add(error)
  for (const offset of [1, -1, 2, -2])
    add([
      Number(value) + offset,
      `This is ${Math.abs(offset)} ${offset > 0 ? 'above' : 'below'} the result. ${solution}`,
      'arithmetic_slip',
    ])
  return { interaction: { kind, options: shuffle(options, seed) }, answer: ['o0'], explanation }
}

export function generate(seed: number, skill: string, difficulty: number): Q {
  if (!families.includes(skill) || ![1, 2, 3].includes(difficulty) || !Number.isSafeInteger(seed) || seed < 0)
    throw Error('Invalid Quant parameters')
  const a = 2 + (seed % 151),
    b = 3 + ((Math.floor(seed / 151) + (seed % 53) * 31) % 53),
    c = 2 + ((Math.floor(seed / 3589) + (seed % 13) * 7) % 13)
  const task = Object.hasOwn(advanced, skill)
    ? advanced[skill](a, b, c, difficulty, seed)
    : legacy(skill, seed, a, b, c)
  const { topic, stem, kind, group, data } = task
  const q: Q = {
    id: 'q-' + skill + '-' + seed,
    version: '3.0.0',
    exam: 'GRE',
    section: 'Quant',
    type: data ? 'data' : kind === 'qc' ? 'comparison' : kind === 'multi' ? 'multiple' : kind,
    topic,
    skill,
    difficulty,
    b: difficulty - 2,
    stem,
    ...response(task, seed),
    slots: 1,
    fast: '',
    hints: [],
    target: 100,
    lesson: skill,
    source: 'Parametric 3',
    status: 'machine',
    params: [a, b, c],
    seed,
    fingerprint: skill + ':' + stem + (data ? ' ' + data.values.join(',') : ''),
    ...(data ? { group, data } : {}),
  }
  const teaching = mathTeaching(q)
  q.fast = teaching.rule
  q.hints = [
    topic + ' · ' + skill.replaceAll('_', ' '),
    teaching.limit,
    teaching.rule,
    teaching.first,
    q.explanation,
  ]
  q.target = [60, 80, 100, 120, 135][teaching.level - 1]
  return q
}
