import { useMemo } from 'react'
import type { Result } from '../domain'
import { evaluateWriting } from '../engine/writing'

export default function WritingFeedback({ result }: { result: Result }) {
  const { q, value } = result
  const response = value[0] ?? ''
  const review = useMemo(() => evaluateWriting(q, response), [q, response])
  if (!review) return null
  const { measurements, strengths, checks, concerns, edits, actions, model, samePrompt } = review
  return (
    <section className="well stack" aria-label={review.method}>
      <h3>{review.method}</h3>
      <p>
        <strong>Measured</strong> · {measurements.words} words · {measurements.sentences} estimated sentences
        · {measurements.paragraphs} blocks separated by blank lines
      </p>
      <small>{review.limits}</small>
      {measurements.words === 0 ? (
        <p>No draft to evaluate. Use the steps below to start writing.</p>
      ) : (
        <>
          <strong>Possible strengths · wording cues</strong>
          {!strengths.length && (
            <p>No familiar wording cues found. Check the rubric for strengths expressed in your own words.</p>
          )}
          {strengths.map((item) => (
            <p key={item.criterion} className="prose">
              <b>{item.criterion}</b> · “{item.excerpt}”<br />
              {item.explanation}
            </p>
          ))}
          <strong>Possible weaknesses and suggested edits</strong>
          {!edits.length && !concerns.length && (
            <p>
              No matches in the limited edit rules. Read each sentence aloud to check meaning and grammar.
            </p>
          )}
          {[...concerns, ...edits].map((item) => (
            <div key={item.criterion} className="prose">
              <b>{item.criterion}</b> · “{item.excerpt}”<p>{item.explanation}</p>
              {'alternative' in item && typeof item.alternative === 'string' && (
                <p>
                  <b>Try</b> · “{item.alternative}”
                </p>
              )}
            </div>
          ))}
          {checks.length > 0 && (
            <details>
              <summary>Check for ideas the rules may have missed</summary>
              <ul>
                {checks.map((check) => (
                  <li key={check}>{check}</li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
      <div>
        <strong>Three next actions</strong>
        <ol>
          {actions.map((action) => (
            <li key={action}>{action}</li>
          ))}
        </ol>
      </div>
      <details>
        <summary>
          Annotated model response · {samePrompt ? 'your prompt' : 'different practice prompt'}
        </summary>
        {!samePrompt && (
          <p>Use the reasoning and structure as a guide. Adapt the details to your own task.</p>
        )}
        <p className="prose">
          <b>Practice prompt</b>
          <br />
          {model.prompt}
        </p>
        {model.paragraphs.map(({ text, note }) => (
          <div key={note}>
            <p className="prose">{text}</p>
            <small>
              <b>Why it works</b> · {note}
            </small>
          </div>
        ))}
      </details>
      <p>
        <b>Follow-up practice</b> · {review.follow}
      </p>
    </section>
  )
}
