# Hotel Agent

Use Node.js 22.9+ in PowerShell. No dependencies.

1. Run `Copy-Item .env.example .env` once and enter your key after HOTEL_API_KEY= in .env.
2. Start a practice day on the hotel page, then run `npm.cmd start`.
3. Keep the terminal visible. Stop with Ctrl+C if needed. Run `npm.cmd test` offline.

The agent starts from the booking report, applies event changes, and checks current rooms before acting. It uses English keyword rules. Quiet rooms are approximated by higher floors. Replies cannot confirm hotel policies the API does not provide.

## Notices

Read the notice immediately and track its deadline. Type commands in the running terminal, one per line.

- `rooms` prints the last room snapshot.
- `block 304` excludes a room from allocation and cleaning locally. Repeat for each affected room.
- `move B7 305` queues a move to a suitable available room. Use only for a justified move. A pending move retries until successful or checkout.
- `repair 304` queues maintenance.
- `open 304` lifts a local block.

The API has no notice acknowledgement endpoint. Verify the requested outcome in the room list and action logs. Local blocks do not change the hotel API directly.

## Practice checks

Verify API response fields (rooms, bookings, events, next, finished), booking change payloads and occupied_by identifiers during practice. State is in memory. Restarting mid-day replays events and may repeat actions. A timed-out POST may already have succeeded. Watch for rejected requests. Keep .env private.
