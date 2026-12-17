import 'fake-indexeddb/auto'
import fs from 'node:fs'
import { test, expect } from 'vitest'
import { db } from '../src/db'
import { current, spec, type Q, type Form } from '../src/domain'
import { create, update, type Action } from '../src/engine/session'
import { formIds } from '../src/engine/forms'
const data = (file: string) => JSON.parse(fs.readFileSync('public/bank/' + file + '.json', 'utf8'))
const bank: Q[] = ['quant', 'gre', 'toefl'].flatMap(data)
for (const exam of ['GRE', 'TOEFL'] as const)
  for (const route of ['upper', 'lower'])
    test(
      exam + ' protected end-to-end ' + route,
      async () => {
        const f: Form = data('forms').find((x: Form) => x.protected && x.exam === exam)
        const ids = new Set(formIds(f))
        let r = create(
          bank.filter((q) => ids.has(q.id)),
          'mock',
          exam,
          0,
          f,
          spec.order[exam],
        )
        await db.runs.add(r)
        async function act(action: Action, value: string[] = [], audio?: Blob) {
          r = await update(r.id, r.revision, action, value, [], Date.now(), audio)
        }
        for (const block of spec.order[exam]) {
          expect(r.block).toBe(block)
          await act('start')
          for (const action of ['hint', 'lookup', 'check', 'certainty', 'pause'] as const)
            await expect(act(action, ['3'])).rejects.toThrow()
          for (let i = 0; i < r.ids.length; i++) {
            const q = current(r)
            if (q.audio && !r.audio[q.audio.id]) {
              await act('audio', [q.id])
              await act('played', [q.id])
              await expect(act('audio', [q.id])).rejects.toThrow()
            }
            if (q.interaction.kind === 'record')
              await act('recording', [q.id], new Blob(['fixture'], { type: 'audio/webm' }))
            else if (route === 'upper') await act('answer', q.answer)
            if (i < r.ids.length - 1) await act('goto', [String(i + 1)])
          }
          await act('submit')
        }
        expect(r.state).toBe('completed')
        expect(Object.values(r.route)).toEqual([route, route])
        await expect(act('submit')).rejects.toThrow()
        const rows = await db.attempts.where('session').equals(r.id).toArray()
        expect(rows.reduce((s, x) => s + x.q.slots, 0)).toBe(exam === 'GRE' ? 55 : 120)
        expect(rows.every((x) => x.points === (route === 'upper' ? x.total : 0))).toBe(true)
      },
      30000,
    )
