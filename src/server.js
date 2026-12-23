import { setTimeout as sleep } from 'node:timers/promises'

const base = 'https://ai-interview.azzurrohotels.com/api/hotel/v1'
let next = 0

// One sequential caller, including manual actions.
export async function request(path, body) {
  await sleep(Math.max(0, next - Date.now()))
  next = Date.now() + 260
  const response = await fetch(base + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + process.env.HOTEL_API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(4500)
  })
  if (response.status === 429) next = Date.now() + 2000
  if (!response.ok) throw Error(path + ' ' + response.status + ' ' + (await response.text()).slice(0, 200))
  const result = await response.json()
  if (result.success === false || result.error) throw Error(path + ' ' + JSON.stringify(result.error))
  if (body) console.log(result.hotel_time, path, body.room ?? body.message_id)
  return result
}
