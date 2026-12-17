import { useState } from 'react'
import { CircleHelp } from 'lucide-react'
const tips: Record<string, string> = {
  dashboard:
    'Choose your exam|Resume an unfinished session or start today’s plan|Use a fresh timed mock to check readiness',
  daily:
    'Choose your time budget|Review due words and the suggested lesson|Complete the practice block and review mistakes',
  planner: 'Set available days in Settings|Save the four-week plan|Move a missed block to the next free day',
  tutor:
    'Try a diagnostic without help|Review a worked example and ask for hints|Try a fresh checkpoint and return for delayed recall',
  learn:
    'Choose a skill|Work the example before reading its solution|Practise the same idea with a new question',
  vocabulary:
    'Review due words first|Choose a drill and study new words up to your allowance|Rate recall to schedule the next review',
  dictionary:
    'Enter a word or prefix|Open the headword and compare senses|Save the relevant sense to your study deck',
  practice:
    'Select the task and number of screens|Ask for hints or check immediately|Try a new item without help',
  quiz: 'Choose skills and timing|Submit the whole set before reviewing feedback|Use your errors to select a lesson',
  sectional:
    'Choose one timed module|Test audio if prompted and follow the navigation rules|Submit to review that module alone',
  mocks:
    'Reserve an unseen form and check devices|Finish timed sections without assistance|Rate open responses to complete your estimate',
  lab: 'Choose your task|Learn the method, then respond independently|Review the rubric and revise your draft',
  writing:
    'Choose an essay or message|Write against the clock or use planning support|Rate the response and revise it',
  speaking:
    'Test your local voice and microphone in Settings|Listen, record and play back your answer|Compare your delivery to the rubric',
  review:
    'Filter sessions by exam|Open a result or resume unfinished work|Review missed items before retrying',
  results:
    'Check your actual responses|Compare the method and edit the likely cause|Try targeted follow-ups and review later',
  mistakes:
    'Choose an exam and error type|Review the original explanation|Retry selected items and track recall',
  library: 'Save questions or notes during review|Search by topic or text|Return to the original context',
  knowledge:
    'Search for a skill|Check earlier skills and independent evidence|Open the recommended lesson or diagnostic',
  analytics:
    'Compare similar timed attempts|Find the weakest skill with enough evidence|Practise, then try a fresh assessment',
  settings:
    'Set your goals and available days|Test a voice and microphone|Keep a separate copy of recordings with your progress backup',
  'content-packs':
    'Check offline availability|Install the dictionary index if needed|Review pack details before importing',
  studio: 'Filter by task or issue|Inspect the evidence for a question|Record a reason to hold or clear it',
}
export default function PageHelp({ page }: { page: string }) {
  const key = 'guide-' + page
  const [open, toggle] = useState(() => localStorage.getItem(key) === 'open')
  if (!tips[page]) return null
  return (
    <details
      className="pagehelp"
      open={open}
      onToggle={(e) => {
        const state = e.currentTarget.open
        toggle(state)
        localStorage.setItem(key, state ? 'open' : 'closed')
      }}
    >
      <summary>
        <CircleHelp />
        How to use
      </summary>
      <ol>
        {tips[page].split('|').map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
    </details>
  )
}
