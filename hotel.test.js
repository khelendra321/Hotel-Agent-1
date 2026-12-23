import test from 'node:test'
import assert from 'node:assert/strict'
import HotelAgent from './src/agents/hotel.agent.js'
import { choose, reply } from './src/rules.js'

const room = n => ({room:n, floor:Math.floor(n/100), type:'double', clean:true})
test('accessibility, size and live room checks override preferences', () => {
  const rooms = [room(203), {...room(101),type:'single'}, {...room(104),cleaner_inside:true}, room(103)]
  const b = {room_type:'double', comment:'second floor'}
  assert.equal(choose(b,rooms).room,203)
  assert.equal(choose({...b,step_free:true},rooms).room,103)
  assert.equal(choose({...b,room_type:'family'},rooms),undefined)
})
test('multiple topics and escalation', () => {
  const result = reply({text:'Door will not lock. I want a refund.'})
  assert.deepEqual(result.topics,['safety','refund','room_problem'])
  assert.equal(result.escalate,true)
  assert.equal(reply({text:'Loud music'}).escalate,false)
})
test('staff limits and occupied rooms', async () => {
  const a = new HotelAgent()
  a.queueRepair(203)
  a.queueRepair(204)
  const calls = []
  const rooms = [103,104,303,304].map(n=>({...room(n),clean:false}))
  rooms[0].occupied_by = 'B'
  rooms.push(room(203),room(204))
  await a.work(rooms,(path,b)=>calls.push([path,b.room]))
  assert.deepEqual(calls,[['/repair',203],['/clean',104],['/clean',303]])
})
test('arrival waits for a suitable room and cancellation removes it', async () => {
  const a = new HotelAgent()
  const data = {booking_id:'B',room_type:'double'}
  for (const type of ['booking.created','guest.arrived']) a.event({type,data})
  await a.work([],assert.fail)
  assert.ok(a.waiting.has('B'))
  a.event({type:'booking.cancelled',data})
  assert.equal(a.waiting.size,0)
})
