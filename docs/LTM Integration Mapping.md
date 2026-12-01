# LTM Integration Mapping

This document describes the optional Long-Term Memory (LTM) integration for agents that need persistent context across sessions. The Agent Skills 2.0 Framework **does not depend on any external LTM project**. You can implement the contracts below in your org, or use any compatible solution.

## Memory Object

- Object: `Agent_Context__c`
- Fields:
  - `Contact__c`
  - `Last_Topic_Summary__c`
  - `Pending_Goal__c`
  - `Unresolved_Issue__c`
  - `Communication_Style__c`
  - `User_Tier__c`

## Action Contracts

### LoadAgentMemory (Read)

- **Target:** `apex://LoadAgentMemory`
- **Inputs:** `contactId` (String)
- **Outputs:**
  - `memoryState` (`LoadAgentMemory.MemoryState` object: `loaded`, `agent_memory`, `summary`, `goal`, `has_issue`, `style`) — single combined state object for wired agents (`@apexClassType/c__LoadAgentMemory$MemoryState`)
  - `agentMemory` (String) — formatted merge of all memory fields for prompt injection (legacy/scalar consumers)
  - `memorySummary`, `memoryGoal`, `hasIssue`, `memoryStyle` (scalar fields for legacy/flow consumers)
- **Implementation:** Apex queries `Agent_Context__c` by Contact and formats fields into a single prompt-ready string and `MemoryState` object.

### SaveAgentContext / Save_Agent_ContextObject (Write)

- **Targets:** `apex://SaveAgentContext` (or `flow://Save_Agent_ContextObject`, which wraps it)
- **Inputs (scalars only):** `contactId` (`contact_id` in flow), `newSummary`, `newGoal`, `hasIssue`, `newStyle`
- **Outputs:**
  - `success` (Boolean)
  - `memoryState` (`LoadAgentMemory.MemoryState`) — refreshed memory state returned by `SaveAgentContext`
- **Implementation:** Finds or creates `Agent_Context__c` by Contact and persists the structured Markdown summary (`## User Context`, `## Issues & Resolution Status`, `## Pending Goals`, `## Key Facts & Decisions`, `## Session Highlights`) and scalar fields, returning the updated `MemoryState`.

## Runtime Patterns

### Wired Progressive-Disclosure Agent (`customer_support_progressive_pd2`)
Uses a single `memory_state: mutable object = {"loaded": False, "agent_memory": ""}` variable (same object pattern as `skill_state`):
1. On first turn in `generic_handler`, if `@variables.memory_state.loaded == False` and `ContactId` is present (from `MessagingContactId` or preview context), `run @actions.load_user_memory` populates `@variables.memory_state` from `@outputs.memoryState`.
2. `{!@variables.memory_state.agent_memory}` is injected into reasoning instructions alongside `{!@variables.skill_state.skill_instructions}`.
3. Before answering, the model calls `update_memory` (`@actions.save_user_memory` → `apex://SaveAgentContext`), which persists directly to `Agent_Context__c` and refreshes `@variables.memory_state` from `@outputs.memoryState` (no `after_reasoning` block required).

### Legacy Topic-Based Agent (`customer_support_skill_demo`)
1. `start_agent` loads memory via `apex://LoadAgentMemory` into `@variables.agent_memory`.
2. Topics inject `{!@variables.agent_memory}` in prompts.
3. The `finalization` topic persists context via `apex://SaveAgentContext`.
