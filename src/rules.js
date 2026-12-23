const sizes = ['single', 'double', 'family']

export function choose(booking, rooms, blocked = new Set()) {
  const text = (booking.comment || '').toLowerCase()
  const first = booking.step_free || /ground|no stairs|avoid stairs|step.free|wheelchair|can't.*stairs/.test(text)
  const floor = text.match(/floor\s*([1-4])/)?.[1] ||
    text.match(/([1-4])(?:st|nd|rd|th)? floor/)?.[1] ||
    ['','first','second','third','fourth'].findIndex(word => word && text.includes(word + ' floor'))
  const preferred = text.match(/\b[1-4]0[1-5]\b/)?.[0]
  const avoid = /avoid|except|not in|away from/.test(text)
  const size = sizes.indexOf(booking.room_type)
  if (size < 0) return
  function score(r) {
    const f = Number(r.floor)
    let cost = sizes.indexOf(r.type) * 10 + (f === 1 ? 5 : 0)
    if (floor > 0 && f === Number(floor)) cost += avoid ? 150 : -150
    if (preferred === String(r.room)) cost += avoid ? 300 : -300
    if (/high|upper|top|quiet/.test(text)) cost -= f * 20
    if (/low|lower/.test(text)) cost += f * 20
    return cost
  }
  return rooms.filter(r => !r.occupied_by && r.clean && !r.cleaner_inside &&
    !blocked.has(String(r.room)) && (!first || Number(r.floor) === 1) &&
    sizes.indexOf(r.type) >= size).sort((a,b) => score(a) - score(b))[0]
}

const rules = {
  safety: [/danger|unsafe|safety|smoke|fire|sparks?|gas (smell|leak)|smell.*gas|exposed|electric shock|flood|slip|injur|hurt|bleed|emergency|threat|(?:won.t|will not|doesn.t|cannot) lock|broken lock|broken glass/i,
    'Please get to a safe place and call emergency services if in immediate danger. I am escalating this urgently.'],
  refund: [/refund|money back|compensat|reimburse|discount|charge.*back|return.*money|waive|overcharg/i,
    'I am referring your request to a manager. Only a manager can approve a refund.'],
  room_problem: [/broken|doesn.t work|(?:won.t|will not|cannot) (turn|open|close|lock|flush)|not working|no (hot )?water|leak|drip|clog|blocked|fault|repair|fix|stuck|sparks?|not (cooling|heating)|no power|out of order/i,
    'I have added this to our maintenance queue.'],
  noise: [/nois|loud|music|shouting|keep.*awake/i, 'Sorry about the disturbance. Please tell us where the sound is coming from if you know.'],
  late_arrival: [/late.*(arriv|check|reach)|arriv.*late|running late|delayed|check.in late/i, 'Thanks for letting us know about your delay. Please share any changes to your arrival time.'],
  early_checkin: [/early.*(check|arriv|room)|(?:check.in|arriv\w*).*early/i, 'Early check-in depends on a suitable clean room being available when you arrive.'],
  lost_property: [/lost|left (my|a |behind)|forgot|missing|can.t find/i, 'Please share a description of the item and where you last saw it.'],
  question: [/what time|how (do|can|much)|where is|wi.?fi|breakfast|parking/i, 'Please contact reception for confirmed details.']
}

export function reply({message_id, text}) {
  const topics = Object.keys(rules).filter(key => rules[key][0].test(text))
  if (!topics.length) topics.push('question')
  return { message_id, topics, escalate: topics.includes('refund') || topics.includes('safety'),
    text: topics.map(key => rules[key][1]).join(' ') }
}

