# Apex Action Contracts

Invocable Apex actions and catalog lookup rules for the Agent Skills 2.0 Framework.

---

## Agent_Skill_State (Primary — Wired Agents)

Invocable Apex action (`apex://Agent_Skill_State`, label **"Agent Skill State"**) used by progressive-disclosure wired agents such as `customer_support_progressive_pd2`. Resolves the calling agent/subagent's `Agent_Skill_Binding__c` wiring, composes instructions for always-on + active selectable skills, computes tool-gating flags, and publishes an `Agent_Skill_Usage__e` telemetry event.

### Input (`Agent_Skill_State.Request`)

- `agentName` (String, **required**) — Developer name of the calling agent; selects its skill wiring.
- `subagentName` (String, optional) — Developer name of the calling subagent (e.g. `generic_handler`). Blank falls back to the agent-level binding.
- `requestedSkills` (String, optional) — No-spaces CSV of selectable skill names to activate. Blank activates the binding's `Default` skills.

### Output (`Agent_Skill_State.Response`)

- `skillState` (`@apexClassType/c__Agent_Skill_State$SkillState` complex object):
  - `skill_menu` (String) — Lean bulleted list (`- <Name>: <WhenToUse__c>`) of all wired `Selectable`/`Default` skills so the LLM knows what it can switch to.
  - `active_skills` (String) — No-spaces CSV of the selectable skills actually activated this call.
  - `skill_instructions` (String) — Composed, prompt-ready instruction text (always-on `Role`/`Core_Skill` + active selectable skills + recursively expanded `References__c` workflows), with `[[tool:Name]]` indicators rewritten to `@actions.snake_name`.
  - `skill_warnings` (String) — Warnings for unknown/unwired requested skills, missing references, unapproved records, or unknown tool indicators.
  - `tools` (`Map<String, Boolean>`) — Map of snake_case action names referenced by the currently active skills (`true` = enabled). Agents gate tools deterministically with `available when @variables.skill_state.tools.<action> == True`.
- `activeSkills` (String) — Same CSV as `skillState.active_skills` (convenience output so Agent Script can sync `@variables.requested_skills=@outputs.activeSkills`).

### Binding Resolution Order

1. Exact active binding matching `agentName` + `subagentName` (`Binding_Key__c = lower(agentName:subagentName)`).
2. Active agent-level binding (`Subagent__c = null`, `Binding_Key__c = lower(agentName:)`).
3. Only when `subagentName` is blank: the agent's single active binding (if unambiguous).

### Telemetry

Publishes one `Agent_Skill_Usage__e` platform event per invocation (logged asynchronously to `Agent_Skill_Usage_Log__c` by `Agent_Skill_Usage_Trigger`), unless `Agent_Skill_State.recordUsage = false` (used by Admin previews and test runs).

---

## Agent_Skill_LoadAndCompose (Topic-Based / Legacy Agents)

Invocable Apex action (`apex://Agent_Skill_LoadAndCompose`) that runs `Agent_Skill_Loader` followed by `Agent_Skill_PromptComposer` in a single call. Also wrapped by the optional `flow://Load_And_Compose_Agent_Skills` flow.

### Input (`LoadAndComposeRequest`)

- `instructionNames` (CSV string, optional when `existingInstructionBundle` is provided for merge-only)
- `existingInstructionBundle` (JSON string, optional)
- `locale` (String, optional, default `en-US`)
- `requireApproval` (Boolean, optional, default `false`) — when `true`, only records with `Approval_Status__c = 'Approved'` load
- `knownActionNames` (CSV string, optional) — snake_case action names declared in the agent script; validates `[[tool:Name]]` indicators
- `maxReferenceDepth` (Integer, optional, default `4`)
- `includeReferences` (Boolean, optional, default `true`)
- `includeReferenceExpansion` (Boolean, optional, default `true`)

### Output (`LoadAndComposeResponse`)

- `instructionsBundle` (String) — Formatted prompt-ready instruction text
- `loadedInstructionBundle` (String) — Raw JSON bundle from loader (thread across topics for merging)
- `skillsLoadedCount` (Integer)
- `composeRan` (Boolean)
- `warnings` (String)

---

## Agent_Skill_Loader

Invocable Apex action that resolves `instructionNames` via `Agent_Skill_Catalog`, optionally expands `References__c`, merges with `existingInstructionBundle`, and returns a JSON bundle.

### Input

- `instructionNames` (CSV string)
- `existingInstructionBundle` (JSON string, optional, for merge)
- `includeReferences` (Boolean, default `true`)
- `version` (String, optional)
- `locale` (String, optional, default `en-US`)
- `requireApproval` (Boolean, optional, default `false`)

### Output

- `loadedInstructionBundle` (JSON string)
- `skillsLoadedCount` (Integer)
- `timestamp` (String, ISO-8601 UTC)
- `missingNames` (CSV string)
- `warnings` (String)

---

## Agent_Skill_PromptComposer

Invocable Apex action that assembles prompt-ready instruction text from a loader bundle JSON.

### Input

- `instructionBundle` (JSON string from loader output)
- `requiredNames` (CSV string)
- `includeReferenceExpansion` (Boolean, default `true`)
- `maxReferenceDepth` (Integer, default `4`)
- `includeDeprecated` (Boolean, default `false`)
- `knownActionNames` (CSV string, optional) — validates `[[tool:Name]]` cues against declared agent actions

### Output

- `composedInstructions` (String)
- `resolvedNames` (CSV string)
- `missingNames` (CSV string)
- `warnings` (String)

### Behavior Rules

- Always includes available `role-*` and `core-skill-*` entries from the bundle, followed by `requiredNames` (`skill-*`, `workflow-*`) and recursively expanded `References__c` up to `maxReferenceDepth`.
- Orders deterministically: `role-*` → `core-skill-*` → `skill-*` → `workflow-*`, lexical within each group.
- Rewrites `[[tool:ToolName]]` indicators into `@actions.snake_name` cues. When `knownActionNames` is supplied, unknown tool names are surfaced in `warnings`.

---

## Agent_Skill_Catalog (Shared Lookup & Caching)

Internal lookup service used by `Agent_Skill_Loader`, `Agent_Skill_PromptComposer`, and `Agent_Skill_State`:

- Selects the single live record per `Name` + `Locale__c`: `Status__c = 'active'`, within `Effective_From__c` / `Effective_To__c` window, `Approval_Status__c != 'Rejected'`, and `Approval_Status__c = 'Approved'` when `requireApproval = true`.
- Picks the highest numeric version (`v10` > `v2` > `v1`).
- Caches per transaction and in the `local.AgentSkills` Platform Cache org partition; `Agent_Skills_Repo_Trigger` invalidates affected cache keys on insert/update/delete/undelete.
