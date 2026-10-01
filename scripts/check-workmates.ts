import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { workmates } from '../src/data/workmates.ts'

for (const mate of workmates) {
  assert(mate.activities.length > 0, `${mate.id}: activities cannot be empty`)

  let expectedStart = 0
  for (const activity of mate.activities) {
    assert.equal(activity.startMinute, expectedStart, `${mate.id}: gap or overlap before ${activity.id}`)
    assert(activity.endMinute > activity.startMinute, `${mate.id}: invalid range for ${activity.id}`)
    assert(
      existsSync(`public/scenes/${mate.id}/${activity.id}01.png`),
      `${mate.id}: missing scene for ${activity.id}`,
    )
    expectedStart = activity.endMinute
  }

  assert.equal(expectedStart, 1440, `${mate.id}: schedule must end at minute 1440`)
}

console.log(`Checked ${workmates.length} workmates: schedules and primary scenes are complete.`)
