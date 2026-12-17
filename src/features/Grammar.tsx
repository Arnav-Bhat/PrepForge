import { useState } from 'react'
import type { Q } from '../domain'
import { grammarLessons, grammarPractice, grammarTopic, orderFeedback } from '../engine/grammar'
import { useStart } from '../store'
import { Pick } from '../ui'

export default function Grammar({ question, value }: { question?: Q; value?: string[] }) {
  const suggested = grammarTopic(question)
  const [choice, choose] = useState('')
  const lesson = grammarLessons.find((l) => l.topic === choice) ?? suggested
  const start = useStart()
  const feedback = question && value && orderFeedback(question, value)
  const targeted = question && suggested === lesson
  const practice = grammarPractice(lesson).filter((q) => q.id !== question?.id)
  return (
    <section className="panel stack">
      <h3>Build a Sentence · Grammar</h3>
      {question && <p>Suggested lesson · {suggested.topic}</p>}
      {feedback && <p className="well">{feedback}</p>}
      <Pick
        name="Grammar topic"
        options={grammarLessons.map((l) => l.topic)}
        value={lesson.topic}
        set={choose}
      />
      <div className="stack" aria-live="polite">
        <p>{lesson.rule}</p>
        <div className="well stack">
          <p>
            <b>Revise</b> · {lesson.error}
          </p>
          <p>
            <b>Improved</b> · {lesson.repair}
          </p>
          <p>{lesson.check}</p>
        </div>
      </div>
      <div className="row">
        <button
          type="button"
          className="primary"
          onClick={() =>
            void start(
              practice,
              'practice',
              'Grammar · ' + lesson.topic,
              0,
              undefined,
              undefined,
              undefined,
              {
                kind: targeted ? 'remediation' : 'guided',
                skill: 'sentence_order',
              },
            )
          }
        >
          Practise {lesson.topic.toLowerCase()} · {practice.length}
        </button>
        <small>Untimed · Skill practice only</small>
      </div>
    </section>
  )
}
