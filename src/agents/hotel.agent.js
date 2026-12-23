import { choose, reply } from '../rules.js'

export default class HotelAgent {
  cursor = 0
  bookings = new Map()
  waiting = new Set()
  messages = new Map()
  repairs = new Set()
  blocked = new Set()
  cleaning = new Set()
  moves = new Map()
  repairing = null

  event({type, data:d}) {
    const id = d.booking_id
    switch (type) {
      case 'booking.created':
      case 'booking.changed':
        this.bookings.set(id, {...this.bookings.get(id), ...d, ...d.changes})
        break
      case 'booking.cancelled':
      case 'guest.checked_out':
        this.waiting.delete(id)
        this.moves.delete(id)
        this.bookings.delete(id)
        break
      case 'guest.arrived':
        this.waiting.add(id)
        if (this.bookings.has(id)) this.bookings.get(id).room = null
        break
      case 'message.received': {
        const answer = reply(d)
        this.messages.set(d.message_id, answer)
        if (answer.topics.includes('room_problem')) {
          const room = d.room ?? this.bookings.get(id)?.room
          if (room != null) this.queueRepair(room)
          else this.repairs.add({id})
        }
        break
      }
      case 'cleaning.finished':
        this.cleaning.delete(String(d.room))
        break
      case 'repair.finished':
        if (this.repairing === String(d.room)) this.repairing = null
        break
      case 'notice':
        console.warn('\x07NOTICE - ACTION REQUIRED', d.text)
        break
    }
  }

  queueRepair(room) {
    if (String(room) !== this.repairing) this.repairs.add(String(room))
  }

  async work(rooms, post) {
    const send = async (path, body) => {
      try { await post(path, body); return true }
      catch (error) { console.error(error.message); return false }
    }
    const occupant = id => rooms.find(r => r.occupied_by != null && String(r.occupied_by) === String(id))
    for (const job of [...this.repairs]) {
      if (typeof job !== 'object') continue
      const room = occupant(job.id)?.room ?? this.bookings.get(job.id)?.room
      if (room != null) {
        this.repairs.delete(job)
        this.queueRepair(room)
      }
    }
    const urgent = m => Number(m.topics.includes('safety'))
    for (const m of [...this.messages.values()].sort((a,b) => urgent(b)-urgent(a))) {
      if (await send('/reply', m)) this.messages.delete(m.message_id)
    }
    if (!this.repairing) {
      for (const r of rooms) {
        const key = String(r.room)
        if (this.repairs.has(key) && await send('/repair', {room:r.room})) {
          this.repairs.delete(key)
          this.repairing = key
          break
        }
      }
    }

    const unavailable = new Set([...this.blocked, ...this.repairs, this.repairing, ...this.cleaning])
    const priority = id => Number(Boolean(this.bookings.get(id)?.step_free))
    const arrivals = [...this.waiting].sort((a,b) => priority(b)-priority(a))
    for (const id of [...this.moves.keys(), ...arrivals]) {
      const b = this.bookings.get(id)
      const move = this.moves.get(id)
      if (!b) { console.warn('Missing booking', id); continue }
      if (!move && (occupant(id))) {
        this.waiting.delete(id)
        continue
      }
      const r = choose(b, move ? rooms.filter(r => String(r.room) === move) : rooms, unavailable)
      if (!r) continue
      if (await send('/assign', {booking_id:id, room:r.room})) {
        b.room = r.room
        r.occupied_by = id
        this.waiting.delete(id)
        this.moves.delete(id)
      }
    }
    const busy = new Set(this.cleaning)
    for (const r of rooms) if (r.cleaner_inside) busy.add(String(r.room))
    for (const r of rooms) {
      if (busy.size >= 2) break
      const key = String(r.room)
      if (r.clean || r.occupied_by || busy.has(key) || this.blocked.has(key) || this.repairing === key) continue
      if (await send('/clean', {room:r.room})) {
        busy.add(key)
        this.cleaning.add(key)
      }
    }
  }
}

