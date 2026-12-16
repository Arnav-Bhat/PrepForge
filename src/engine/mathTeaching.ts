import type { Q } from '../domain'

// Levels rate the reasoning required. The old seed band selects a recipe and never
// raises a rating merely because its inputs are larger.
type Guide = [
  level: number,
  steps: number,
  clue: string,
  strategy: string,
  first: string,
  alternative: string,
]
function guide(q: Q): Guide {
  const [a, b, c] = q.params!
  switch (q.skill) {
    case 'percentages':
      return [
        1,
        2,
        'The number after “of” is the whole.',
        'Find one percent, then multiply by the rate.',
        `Divide ${100 * a} by 100.`,
        'Convert the rate to a decimal and multiply by the whole.',
      ]
    case 'successive':
      return [
        3,
        3,
        'The loss applies to the balance after the gain.',
        'Multiply successive growth and retention factors.',
        `Write the first multiplier as ${100 + b}/100.`,
        'Compute each cash gain or loss separately on the current balance.',
      ]
    case 'reverse':
      return [
        2,
        2,
        'The listed tuition already includes the increase.',
        'Divide the new fee by the growth factor.',
        `The new fee represents ${100 + b}% of the original.`,
        'Find the amount per percentage point, then scale to 100.',
      ]
    case 'ratio':
      return [
        2,
        3,
        'The grant represents all the parts together.',
        'Find the value per part, then scale the first share.',
        `Count ${a} + ${b} parts.`,
        'Subtract the second share from the grant.',
      ]
    case 'discount':
      return [
        3,
        4,
        'The discount uses the marked price as its base.',
        'Compound the changes and subtract cost to get signed profit.',
        `Multiply cost by ${100 + b}/100 to mark it up.`,
        'Subtract the cash discount from the cash markup.',
      ]
    case 'interest':
      return [
        1,
        2,
        'Simple interest uses the same principal each year.',
        'Multiply principal by annual rate and years.',
        `Find ${b}% of ${100 * a} for one year.`,
        'Compute the final balance using 1 + rt and remove the principal.',
      ]
    case 'compound':
      return [
        2,
        2,
        'Interest is reinvested at the end of each year.',
        'Square the annual growth factor for two years.',
        `Form the multiplier 1 + ${b}/100.`,
        'Add interest to the running balance twice.',
      ]
    case 'weighted':
      return [
        3,
        4,
        'Each mean represents a different group of students.',
        'Recover and pool the point totals before dividing by the head count.',
        `The first group contributes ${a} × ${b} points.`,
        'Start at the lower mean and add the gap times the higher group’s share.',
      ]
    case 'work':
      return [
        2,
        2,
        'Both printers contribute during each minute.',
        'Divide total sheets by combined throughput.',
        `Add ${a} and ${b} sheets per minute.`,
        'Solve for the time by adding the two sheet counts expressed in minutes times rate.',
      ]
    case 'speed':
      return [
        2,
        2,
        'The station lies between the two trains.',
        'Multiply combined speed by elapsed time.',
        `The first train travels ${a} × ${c} km.`,
        'Subtract signed positions on a number line.',
      ]
    case 'mixtures':
      return [
        2,
        2,
        'The two volumes are equal.',
        'Use the midpoint of the concentrations for equal volumes.',
        `Find the gap from ${b}% to ${b + 2 * c}%.`,
        'Divide total solute volume by total solution volume.',
      ]
    case 'divisibility':
      return [
        1,
        2,
        'Zero and the upper bound are excluded.',
        'Divide the largest allowed integer by the divisor and round down.',
        `Subtract one from ${a * b + 1}.`,
        'Count whole intervals of the divisor starting at zero.',
      ]
    case 'remainders':
      return [
        1,
        2,
        'A remainder is nonnegative and smaller than the divisor.',
        'Subtract the largest multiple that fits.',
        `Find the whole part of ${a * b + c} ÷ ${b}.`,
        'Discard convenient blocks divisible by the divisor, then reduce what remains.',
      ]
    case 'factorization':
      return [
        2,
        2,
        'The odd factor contributes no twos.',
        'Express eight as a power of two and multiply the exponents.',
        `Replace 8 by 2³ inside the power ${b}.`,
        'Count successive divisions by two until the product is odd.',
      ]
    case 'gcd':
      return [
        2,
        2,
        'A common divisor also divides the difference.',
        'Check whether the difference divides both inputs.',
        `Subtract ${a * b} from ${a * (b + 1)}.`,
        'Apply the Euclidean algorithm until the remainder is zero.',
      ]
    case 'lcm':
      return [
        2,
        3,
        'The numbers share a factor equal to their difference.',
        'Factor out the difference and exploit the coprime consecutive factors.',
        `Compute ${a * (b + 1)} − ${a * b}.`,
        'Divide the product by the greatest common divisor.',
      ]
    case 'linear':
      return [
        1,
        2,
        'The variable term has a constant subtracted from it.',
        'Undo subtraction before dividing by the coefficient.',
        `Add ${c} to both sides.`,
        'Divide every term by the coefficient first.',
      ]
    case 'systems':
      return [
        3,
        3,
        'Both equations give y the same coefficient.',
        'Eliminate y by subtraction, then substitute back.',
        `Subtract the first equation from the second to leave ${c - 1}x on the left.`,
        'Express x in terms of y and substitute into the second equation.',
      ]
    case 'quadratic':
      return [
        2,
        3,
        'Two positive numbers have the given sum and product.',
        'Match factor pairs to the required sum and choose the larger root.',
        `List factor pairs of ${a * (a + b)}.`,
        'Use the positive square-root branch of the quadratic formula.',
      ]
    case 'inequalities':
      return [
        3,
        3,
        'The coefficient of x is negative and the inequality is strict.',
        'Reverse order when dividing by a negative, then exclude the boundary.',
        `Subtract ${c} on both sides.`,
        'Move the variable term to the right so its coefficient is positive.',
      ]
    case 'exponents':
      return [
        1,
        1,
        'All powers have the same base.',
        'Subtract the denominator exponent from the numerator exponent.',
        `Write x + ${b} = ${a + b}.`,
        'Cancel common factors in the numerator and denominator.',
      ]
    case 'roots':
      return [
        1,
        3,
        'Both radicals are perfect squares.',
        'Take each principal root before subtracting.',
        `Find the positive integer whose square is ${(a + b) ** 2}.`,
        'Divide the difference of the radicands by the sum of their roots.',
      ]
    case 'expansion':
      return [
        2,
        2,
        'Exactly one factor of x must appear in each contributing term.',
        'Add the signed constants from the two cross products.',
        `Multiply x by −${b} first.`,
        'Evaluate the product at 1 and −1 and halve the difference.',
      ]
    case 'functions':
      return [
        2,
        2,
        'The output of the inner function becomes a new input.',
        'Apply the complete formula twice.',
        `Evaluate ${b} × ${c} + ${a} first.`,
        'Compose the two linear expressions symbolically before substituting.',
      ]
    case 'sequences':
      return [
        2,
        3,
        'The starting value already counts as term one.',
        'Add the common difference once per gap.',
        `Count ${c} − 1 gaps.`,
        'List the terms by repeated addition.',
      ]
    case 'absolute':
      return [
        2,
        2,
        'Two points are the same distance from the center.',
        'The opposite offsets cancel in the sum.',
        `Locate points ${b} units to either side of ${a}.`,
        'Solve the positive and negative branches separately, then add.',
      ]
    case 'translation':
      return [
        2,
        2,
        'The fixed charge applies only once.',
        'Subtract the fixed amount and divide by the price per kilometer.',
        `Reserve ${a} for the fixed charge.`,
        'Set the sum of fixed and variable costs equal to the fare and solve.',
      ]
    case 'angles':
      return [
        1,
        2,
        'The entire second angle includes a constant.',
        'Subtract the known terms from a straight angle.',
        `Start with ${a} + (x + ${b}) = 180.`,
        'Find the supplement of the first angle before isolating x.',
      ]
    case 'triangles':
      return [
        1,
        2,
        'The height is perpendicular to the base.',
        'Halve the base before multiplying by height.',
        `Compute ${2 * a} ÷ 2.`,
        'Double the triangle to form a parallelogram, then halve its area.',
      ]
    case 'similarity':
      return [
        2,
        2,
        'Bases and heights are both linear measurements.',
        'Scale height by the ratio of corresponding bases.',
        `Divide ${a * c} by ${a}.`,
        'Equate height-to-base ratios and cross multiply.',
      ]
    case 'pythagoras':
      return [
        1,
        3,
        'The given sides meet at a right angle.',
        'Take the square root of the sum of squared legs.',
        `Square the first leg, ${a * a + 2 * a * b}.`,
        'For answer choices, subtract one squared leg from each candidate square and match the other squared leg.',
      ]
    case 'circles':
      return [
        2,
        3,
        'The inner disk is excluded and π cancels.',
        'Factor the difference of squared radii.',
        `Find both the difference and the sum of ${a + b} and ${b}.`,
        'Subtract inner area from outer area, then divide by π.',
      ]
    case 'perimeter':
      return [
        2,
        3,
        'The perimeter contains two copies of each dimension.',
        'Recover length from half the perimeter before multiplying by width.',
        `Divide ${2 * (a + b)} by two.`,
        'Remove both widths from the perimeter, then halve what is left.',
      ]
    case 'volume':
      return [
        1,
        2,
        'Three perpendicular lengths determine the solid.',
        'Multiply the base area by the height.',
        `Use ${a} × ${b} for the base.`,
        'Treat a side face as the base and multiply by the remaining edge.',
      ]
    case 'coordinates':
      return [
        1,
        2,
        'Only the horizontal coordinate is requested.',
        'Average the two x-coordinates.',
        `Extract ${a} and ${a + 2 * c} from the endpoints.`,
        'Add half the horizontal displacement to the starting x-coordinate.',
      ]
    case 'slope':
      return [
        2,
        3,
        'The two coordinate differences must use the same direction.',
        'Divide vertical change by horizontal change.',
        `Find the rise ${a + b * c} − ${a}.`,
        'Substitute both points into y = mx + k and subtract to eliminate k.',
      ]
    case 'distance':
      return [
        2,
        3,
        'The coordinate changes form perpendicular legs.',
        'Check whether the changes are in a 3 to 4 ratio.',
        `Find the horizontal gap ${a + 3 * c} − ${a}.`,
        'Apply the distance formula using both squared coordinate differences.',
      ]
    case 'comparison':
      return [
        a % 4 === 3 ? 3 : 2,
        2,
        'The width is positive, so division preserves order.',
        'Compare the allowed lengths with the length needed for equality.',
        `Divide B by the width ${b}.`,
        'Factor the area difference and check whether its sign can change.',
      ]
    case 'mean':
      return [
        2,
        3,
        'The mean represents all three entries.',
        'Convert the mean to a total, then remove the two known entries.',
        `Compute 3 × ${a}.`,
        'Make the three deviations from the mean sum to zero.',
      ]
    case 'median':
      return [
        1,
        2,
        'There are five observations.',
        'Order the numbers and locate the third.',
        `Place the smallest value, ${a - 1}, first.`,
        'Remove the minimum and maximum twice.',
      ]
    case 'range':
      return [
        1,
        2,
        'Only the extreme observations matter.',
        'Subtract the least observation from the greatest.',
        `Compare each entry to the first value, ${a}.`,
        'Find the largest absolute difference among all pairs.',
      ]
    case 'spread':
      return [
        3,
        2,
        'Every observation and the mean receive the same shift.',
        'Scale standard deviation by the absolute multiplier.',
        `Write the new mean as ${b} times the original mean plus ${c}.`,
        'Scale variance by the squared multiplier, then take its square root.',
      ]
    case 'probability':
      return [
        1,
        2,
        'Only blue tiles count toward the requested part.',
        'Divide the blue count by the total count.',
        `Add ${a} amber and ${b} blue tiles.`,
        'Subtract the amber fraction from one.',
      ]
    case 'conditional':
      return [
        2,
        2,
        'Being local is given.',
        'Count free local tickets over all local tickets.',
        `Restrict the sample to the ${a + b} local tickets.`,
        'Divide the joint probability by the probability of a local ticket.',
      ]
    case 'permutations':
      return [
        2,
        2,
        'The two roles are distinct.',
        'Multiply choices for chair by the remaining choices for deputy.',
        `After choosing the chair, remove one of the ${a + b} candidates.`,
        'Choose an unordered pair and assign roles in two ways.',
      ]
    case 'combinations':
      return [
        2,
        3,
        'The order of the books makes no difference.',
        'Count ordered picks and halve the result.',
        `Begin with ${a + b} choices followed by ${a + b - 1}.`,
        'Sum the number of later partners available to each book.',
      ]
    case 'table':
      return [
        1,
        2,
        'Each month contributes once.',
        'Add the three monthly counts.',
        `Combine April and May first, ${a} + ${b}.`,
        'Add June and May before including April.',
      ]
    case 'change':
      return [
        1,
        1,
        'April is the starting month.',
        'Subtract the starting value from the ending value.',
        `Write ${a} + change = ${b}.`,
        'Measure the gap and use the direction to assign its sign.',
      ]
    case 'multiples':
      return [
        1,
        4,
        'Each selection must have zero remainder.',
        'Test divisibility for every choice.',
        `Divide the smallest choice by ${b}.`,
        'List successive multiples between the least and greatest choices.',
      ]
    default:
      return advancedGuide(q)
  }
}

function advancedGuide(q: Q): Guide {
  const d = q.difficulty
  const [x, y, z] = q.data?.values ?? []
  const [a, b, c] = q.params!
  switch (q.skill) {
    case 'net_price':
      return [
        d + 1,
        d + 1,
        'Work backward from the final bill.',
        'Undo each charge in reverse order, dividing out percentage multipliers.',
        d === 3
          ? 'Subtract the flat delivery fee first.'
          : d === 2
            ? 'Divide the bill by one plus the tax rate.'
            : 'Subtract the discount rate from 100% to find the retained share.',
        'Write one forward equation in the original price and solve it.',
      ]
    case 'mixture_weight':
      return [
        d + 1,
        d + 2,
        'Each price is per kilogram.',
        'Weight each price by its mass and equate total cost to mean times mass.',
        d === 1
          ? 'Multiply the first mass by its price.'
          : 'Find the gap between the target price and the cheaper price.',
        'Balance the cheaper beans’ total deficit against the expensive beans’ total surplus relative to the mean.',
      ]
    case 'estimate':
      return [
        d + 1,
        d + 2,
        'Round only the final mass.',
        'Combine masses in grams before converting back to kilograms.',
        `Convert one parcel to ${125 + 5 * a} grams.`,
        'Convert each mass to kilograms first, keeping three decimal places.',
      ]
    case 'budget':
      return [
        d + 1,
        d + 1,
        'The maximum must be affordable and the next purchase must exceed the budget.',
        'Divide available money by the cost of a complete purchase and round down.',
        d === 1
          ? 'Use one notebook as the purchase unit.'
          : 'Subtract the one-time delivery fee from the budget.',
        'Test candidate quantities from largest down against the total cost and packaging rules.',
      ]
    case 'integer_points':
      return [
        d === 3 ? 4 : 2,
        d + 2,
        d === 1 ? 'Equality is allowed at both ends.' : 'Both endpoints are excluded.',
        'Form the distance interval, then filter the listed integers by every condition.',
        `Subtract the radius from the center ${(a % 21) - 10}.`,
        'Check the absolute offset of each choice directly and enforce any divisibility requirement.',
      ]
    case 'cancellation':
      return [
        d === 3 ? 5 : d + 2,
        d + 2,
        'The excluded value still matters after simplifying.',
        'Cancel the common factor on the allowed domain and study the sign of A minus B.',
        `Factor the numerator as (x − ${b})(x + ${b}).`,
        'Compare the simplified linear expression at the equality threshold and use its slope on the allowed domain.',
      ]
    case 'quadratic_comparison':
      return [
        d === 1 ? 2 : 3,
        3,
        'Negative and positive integers can have equal squares.',
        'Clear the positive squared denominator and compare magnitudes.',
        `Multiply both quantities by ${(d === 1 ? 1 : d === 2 ? 2 : 3 + (c % 3)) ** 2}.`,
        'Enumerate every allowed integer and compare each squared value with B.',
      ]
    case 'polygon':
      return [
        d + 1,
        d + 1,
        'The total depends on the number of triangles in a fan.',
        'Recover the triangle count, multiply by 180°, then subtract the known sum.',
        d === 3
          ? 'Add three to the diagonal count to get the number of sides.'
          : d === 2
            ? 'Use 180° per reported triangle.'
            : 'Subtract two from the side count.',
        'Subtract each interior angle from 180° and use the 360° total exterior turn.',
      ]
    case 'surface':
      return [
        d + 1,
        d + 2,
        d === 1 ? 'The box has both a base and a lid.' : 'The base counts even though the lid is absent.',
        'Multiply perimeter by height for the sides, add horizontal faces, then apply any unit price.',
        'Find the bottom area by multiplying length by width.',
        'List the area of every existing face separately and sum before pricing.',
      ]
    case 'mode':
      return [
        d === 3 ? 5 : d + 1,
        d + 2,
        'The unique mode must beat both other counts outright.',
        d === 3
          ? 'Combine the strict frequency test with a central-position test after the addition.'
          : 'Compare each proposed frequency with its rivals and check any size limit.',
        'Identify the larger known frequency and exclude ties.',
        'Build the sorted multiset for each choice and evaluate the stated conditions directly.',
      ]
    case 'without_replacement':
      return [
        d === 3 ? 5 : d + 1,
        d + 2,
        d === 3
          ? 'Pairs without red fail the condition.'
          : 'The second draw has one fewer available counter.',
        'Count ordered pairs satisfying the event and divide by all eligible ordered pairs.',
        'Add all color counts to find the first draw’s pool.',
        'Count unordered pairs instead, using the same convention in both counts.',
      ]
    case 'percentile':
      return [
        d === 1 ? 1 : 3,
        d + 1,
        'Strict comparisons exclude tied scores.',
        'Partition all applicants into below, tied and above groups.',
        d === 3
          ? 'Add the above and tied counts.'
          : 'Multiply group size by the percentage below, expressed as a decimal.',
        'Use the complementary group, keeping ties on the correct side of the cutoff.',
      ]
    case 'trend':
      return d === 3
        ? [
            5,
            5,
            'Each monthly percentage uses its own starting count.',
            'Compare consecutive growth factors and enforce a strict whole-number lower bound.',
            `Write the first growth factor as ${y}/${x}.`,
            'Express both percentage changes as fractions and cross multiply by their positive denominators.',
          ]
        : d === 2
          ? [
              3,
              3,
              'May is the endpoint of one change and the start of the next.',
              'Compute both signed changes and subtract the earlier from the later.',
              `Start with May minus April, ${y} − ${x}.`,
              'Add the outer months and subtract twice the middle month.',
            ]
          : [
              1,
              1,
              'The endpoint is June.',
              'Subtract April from June for signed change.',
              `Set ${x} + change = ${z}.`,
              'Add the two successive monthly changes.',
            ]
    case 'order_target':
      return [
        d + 1,
        d + 2,
        'Count four months, including July.',
        'Convert the average to a total, deduct valid prior contributions, then convert the deficit to whole July orders.',
        `The target is 4 × ${110 + c} counted orders.`,
        'Write the average inequality with July orders as the unknown, then verify the next smaller integer fails.',
      ]
    default:
      throw Error('Missing Quant guide for ' + q.skill)
  }
}
export function mathTeaching(q: Q) {
  const [level, steps, limit, rule, first, alternative] = guide(q)
  return { rule, first, alternative, limit, steps, level }
}
