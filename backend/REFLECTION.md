# Reflection — Module 4 capstone

## What I would do differently

I would have written the authorisation matrix on Day 60, when the
routes were being designed, instead of Day 73 — it found three holes
(code review had read for style, not access) and designing against it
would have cost an afternoon rather than a remediation week. I would
also have kept `totalSantim` out of `CreateOrderDto` entirely: an
"accepted for backward compatibility and ignored" field is technical
debt wearing a comment, and removing it would have prevented the
Day-72 fix from needing a deprecation story. Finally, I would have run
the Swagger export weekly — the DTO metadata gap sat invisible for two
weeks because nothing consumed `/docs-json` until the audit did.

## What I did not understand until late

Day 66, real-time. I could not see why the gateway should not simply
call `OrdersService` — the answer (a service that knows about sockets
cannot be tested without them, and pushes are not requests) only
landed when the event bus made the dependency visible: the service
emits a fact, two consumers decide what to do with it. The same
pattern repeated on Day 68 with queues, and by Day 73 I was reaching
for "emit a fact, let listeners decide" before thinking about the
caller.

## The decision I am least sure about

404-versus-403 for foreign orders (D2). I chose enumeration-resistance
— a stranger's order answers "not found" — but the debugging cost is
real: a legitimate customer who hits a policy bug sees "Order 15 not
found" and has no way to distinguish "does not exist" from "not
yours" without reading the logs. I still think 404 is right for this
API, but I would want a second opinion on whether the error envelope
should carry a distinguishable code for support tooling.

## What I want from Module 5

I want to understand what the repository interface was actually for —
concretely, what breaks on the day PostgreSQL replaces the in-memory
`Map`, and which of the five `*_REPOSITORY` tokens were interfaces for
interfaces' sake versus ones that earned their abstraction. I would
also like Module 5 to start from GAPS.md entry 7 (the "paginated"
lists that are not), because that is the first place a real database
changes a contract rather than just a provider.
