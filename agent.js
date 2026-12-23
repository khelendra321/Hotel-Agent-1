import { createInterface } from 'node:readline'
import { setTimeout as sleep } from 'node:timers/promises'
import HotelAgent from './src/agents/hotel.agent.js'
import { request } from './src/server.js'

if (!process.env.HOTEL_API_KEY) {
  console.error('Set HOTEL_API_KEY in .env before starting.')
  process.exit(1)
}
const agent = new HotelAgent()
const input = createInterface({input:process.stdin})
let rooms = []
input.on('line', line => {
  const [cmd, value, target] = line.trim().split(/\s+/)
  const id = [...agent.bookings.keys()].find(k => String(k) === value)
  if (cmd === 'rooms') console.table(rooms)
  else if (cmd === 'block') agent.blocked.add(value)
  else if (cmd === 'open') agent.blocked.delete(value)
  else if (cmd === 'repair') agent.queueRepair(value)
  else if (cmd === 'move' && id != null && target) agent.moves.set(id, target)
  else console.log('rooms | block ROOM | open ROOM | repair ROOM | move BOOKING ROOM')
})
let initialized = false
let statusDue = 0
while (true) {
  try {
    if (Date.now() >= statusDue) {
      const s = await request('/status')
      console.log(s.hotel_time, s.status)
      if (s.finished || s.done || ['finished','completed','ended'].includes(s.status)) break
      statusDue = Date.now() + 5000
    }
    if (!initialized) {
      for (const b of (await request('/bookings')).bookings) agent.bookings.set(b.booking_id, b)
      initialized = true
    }
    let page
    do {
      page = await request('/events?after=' + encodeURIComponent(agent.cursor))
      if (!page.events.length) break
      if (page.next == null || page.next === agent.cursor) throw Error('Missing or stalled event cursor')
      for (const event of page.events) agent.event(event)
      agent.cursor = page.next
    } while (page.events.length === 50)
    rooms = (await request('/rooms')).rooms
    await agent.work(rooms, request)
  } catch (error) {
    console.error(error.message)
    if (/ 40[13] /.test(error.message)) { process.exitCode = 1; break }
    await sleep(1500)
  }
  await sleep(550)
}
input.close()
