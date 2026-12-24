# Plans

Planning workspace for `nocturne-web` (Shape 2: sequential sessions).

```
plans/
├── PROJECT_STATE.md   # Read first — shape, current truth, facts that bite
├── MASTER_PLAN.md     # Status board for active phases and tasks
├── decisions/         # DEC-###.md — append-only architectural decisions
├── tasks/             # TASK-###.md — planned tasks
├── completed/         # TASK-###.md — handoffs with verbatim gate output
├── contracts/         # FEAT-###.md — pinned interfaces or observed external contracts
├── audits/            # AUDIT-<id>.md — review reports
└── bugs/              # BUG-###.md — bug reports
```

- `PROJECT_STATE.md` is the single status authority and stays under 300 lines.
- `decisions/` is append-only: supersede with a new `DEC-###.md` rather than editing old ones.
- Every finished multi-phase task gets a handoff in `plans/completed/` with verbatim gate output.
