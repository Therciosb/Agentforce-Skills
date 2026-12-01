# Agent Skills 2.0 Framework for FDE Engineers

A developer guide for building Agentforce agents using the **Agent Skills 2.0 Framework**. Intended for FDE engineers implementing agents in source control with Agent Script.

---

## 1. Problem Statement

### The Challenge

Building production-ready AI agents at enterprise scale presents recurring challenges:

1. **Hardcoded Instructions**: Prompts live inside agent scripts. Any policy, procedure, or product change requires editing code and republishing the agent.
2. **Fragmented Knowledge**: Domain expertise — troubleshooting steps, compliance rules, escalation workflows — gets duplicated across topics and agents, drifting over time.
3. **Context Window Waste & Tool Overload**: Loading every instruction and exposing every tool on every turn bloats prompts, increases latency, and makes tool selection noisier.
4. **No Governance or Testability**: Instruction changes lack versioning, effective windows, approval gates, routing regression tests, or runtime usage visibility.

### What the Framework Solves

- **Separates instructions from agent scripts**: Skills live in `Agent_Skills_Repo__c` and are wired to agents/subagents via `Agent_Skill_Binding__c`. Updating content or wiring is a **data change — no agent republish**.
- **Structured, composable taxonomy**: `role-*`, `core-skill-*`, `skill-*`, and `workflow-*` records with automatic recursive reference expansion (`References__c`).
- **Progressive disclosure with deterministic tool gating**: A single host subagent (`generic_handler`) starts lean with always-on + default skills, sees a lightweight skill menu, switches skills mid-turn via `switch_skills`, and deterministically enables only the tools referenced by active skills.
- **Governance, caching, testing, and telemetry**: Versioned records with effective dates and optional approval gating (`Agent_Skill_Catalog` + `AgentSkills` Platform Cache), a 5-tab `Agent_Skills_Admin` app with AI-assisted Draft authoring and a routing Test Studio, and platform-event usage logging (`Agent_Skill_Usage__e`).

---

## 2. Value to Enterprises

- **Business Agility**: Product owners and support leads edit instructions or re-wire skills in the Admin app without developer involvement or agent republishing.
- **Multi-Agent Reuse & Consistency**: One authentication skill, one response guideline, or one escalation workflow serves many subagents and agents. Change once; every consuming agent picks it up immediately.
- **Token & Tool Efficiency**: Only active skills and their referenced workflows enter the prompt; only tools referenced by active skills are exposed to the LLM.
- **Governance & Observability**: Draft → Approval workflow (`Require_Approval__c`), effective date windows, routing regression tests (`Route_Agent_Skill` + Testing Center YAML export), and per-turn usage logs (`Agent_Skill_Usage_Log__c`).

---

## 3. Architecture & Assets

### 3.1 Core Assets

| Asset | Purpose |
|---|---|
| **`Agent_Skills_Repo__c`** | Skill repository (`Name`, `Type__c`, `WhenToUse__c`, `InstructionBody__c`, `References__c`, `Status__c`, `Version__c`, `Locale__c`, `Approval_Status__c`, `Effective_From__c`, `Effective_To__c`). |
| **`Agent_Skill_Binding__c` & `Agent_Skill_Binding_Item__c`** | Per-agent, per-subagent wiring (`Binding_Key__c = lower(agent:subagent)` set by `Agent_Skill_Binding_Trigger`). Items have `Mode__c`: `Always`, `Default`, or `Selectable`. Also stores `Require_Approval__c` and `Agent_Tools__c` (allowlist of snake_case action names). |
| **`Agent_Skill_Catalog`** | Single record lookup service: picks highest numeric live version within effective window, enforces approval when requested, caches per transaction and in `local.AgentSkills` Platform Cache (`Agent_Skills_Repo_Trigger` invalidates on change). |
| **`Agent_Skill_Loader`** | Resolves `instructionNames` CSV via `Agent_Skill_Catalog`, expands `References__c`, merges with `existingInstructionBundle`, returns JSON bundle. |
| **`Agent_Skill_PromptComposer`** | Recursively expands references (`maxReferenceDepth`, default 4), orders deterministically (`role-*` → `core-skill-*` → `skill-*` → `workflow-*`), rewrites `[[tool:Name]]` indicators to `@actions.snake_name`, and validates against `knownActionNames`. |
| **`Agent_Skill_State`** | Primary invocable action (`apex://Agent_Skill_State`) for wired agents. Reads the matching binding, composes instructions, returns a `SkillState` object (`skill_menu`, `active_skills`, `skill_instructions`, `skill_warnings`, `tools` map), and publishes `Agent_Skill_Usage__e`. |
| **`Agent_Skill_LoadAndCompose`** | Single-call Loader + Composer (`apex://Agent_Skill_LoadAndCompose`, or optional `flow://Load_And_Compose_Agent_Skills`) for legacy topic-based agents. |
| **`Agent_Skill_Usage__e` & `Agent_Skill_Usage_Log__c`** | Platform event + subscriber trigger (`Agent_Skill_Usage_Trigger`) logging agent, subagent, active skills, instruction character count, warnings, and resolution latency. |
| **`Agent_Skill_Test_Case__c` & `Agent_Skill_Test_Result__c`** | Per-subagent routing test cases executed by `Agent_Skill_Test_Runner` against `Route_Agent_Skill` prompt template, plus Testing Center YAML spec export. |
| **`Agent_Skills_Admin`** | 5-tab Lightning app (`Home` / `skillBuilder`, `Skills` + `skillDependencyTree`, `Agents` / `skillAgentWiring` + `skillStatePreview`, `Tests` / `skillTestStudio` + `skillStatePreview`, `Usage`) plus `Agent_Skills_Admin_UtilityBar` (New Skill, Import, Export, Bulk Edit). |

### 3.2 Instruction Taxonomy

| Type | Prefix | Purpose |
|---|---|---|
| **Role** | `role-*` | Persona, tone, guardrails. Wired as `Always`. |
| **Core Skill** | `core-skill-*` | Cross-cutting rules (LTM, OTP, response formatting). Wired as `Always` or pulled via `References__c`. |
| **Skill** | `skill-*` | Domain capability with mandatory `WhenToUse__c` routing cue. Wired as `Default` or `Selectable`. |
| **Workflow** | `workflow-*` | Step-by-step procedures referenced by skills or other workflows (`References__c`). Never wired directly on bindings — expanded automatically. |

### 3.3 `[[tool:Name]]` Indicators & Tool Gating

In `InstructionBody__c`, authors reference tools using `[[tool:ToolName]]` (e.g. `[[tool:CreateCase]]`, `[[tool:GetOrderStatus]]`):

1. `Agent_Skill_PromptComposer` rewrites `[[tool:CreateCase]]` → `@actions.create_case` (snake_case).
2. If `Agent_Tools__c` is configured on the binding, any tool not in the allowlist is flagged in `skill_warnings` and excluded from `skill_state.tools`.
3. `Agent_Skill_State` extracts every valid `@actions.<name>` from the composed active instructions and sets `skill_state.tools.<name> = true`.
4. In Agent Script, each skill-owned tool is deterministically gated with:
   `available when @variables.skill_state.tools.<action> == True`

Because the model can only see tools whose flag is `True` for the currently active skills, tool choice stays focused even on agents with a large action catalog.

---

## 4. Wired Progressive-Disclosure Pattern (Preferred)

Reference implementation: **`customer_support_progressive_pd2`** (`force-app/main/default/aiAuthoringBundles/customer_support_progressive_pd2/customer_support_progressive_pd2.agent`).

No skill names are hardcoded in the `.agent` file. One host subagent (`generic_handler`) delegates all skill selection, instruction composition, and tool availability to `Agent_Skill_State`.

### 4.1 Variables

```yaml
variables:
    agent_name: mutable string = "customer_support_progressive_pd2"
        description: "Developer name used to look up this agent's skill wiring."
    skill_state: mutable object = {"active_skills": "unloaded"}
        description: "Skill menu, active skills, composed instructions, and warnings from Agent_Skill_State."
    requested_skills: mutable string = ""
        description: "CSV of skills the model asked for. A change triggers a reload."
```

> **Important:** `skill_state` must initialize with `{"active_skills": "unloaded"}`. In Agent Script, reading a missing field on an object makes the entire `if` condition evaluate to `False`. Also, object fields are read-only — replace the entire object from an action output; never `set` or `@utils.setVariables` a single field.

### 4.2 Entry Router (`start_agent`)

The router performs a zero-LLM deterministic handoff directly to `generic_handler`:

```yaml
start_agent agent_router:
    description: "Hand off to the generic handler."

    reasoning:
        instructions: ->
            transition to @subagent.generic_handler
```

### 4.3 Host Subagent (`subagent generic_handler`)

1. **Deterministic load / reload**: Whenever `requested_skills != skill_state.active_skills` (first turn, or right after `switch_skills` updates `requested_skills`), `run @actions.load_skill_state` calls `apex://Agent_Skill_State` with `agentName`, `subagentName="generic_handler"`, and `requestedSkills`, replacing `skill_state` and syncing `requested_skills=@outputs.activeSkills`.
2. **Progressive disclosure prompt**: Injects `{!@variables.skill_state.skill_menu}`, `{!@variables.skill_state.active_skills}`, and `{!@variables.skill_state.skill_instructions}`.
3. **Same-turn skill switching**: Exposes `switch_skills: @utils.setVariables` (`with requested_skills=...`). When the model calls `switch_skills`, Agent Script re-resolves `reasoning.instructions` in the **same turn**, sees `requested_skills != skill_state.active_skills`, reloads `skill_state`, and unlocks the newly required tools.
4. **Deterministic tool gating**: Every skill-owned tool has `available when @variables.skill_state.tools.<action> == True`.
5. **Optional LTM**: Loads `Agent_Context__c` once per session into `memory_state` (`LoadAgentMemory`) and lets the model call `update_memory` (`SaveAgentContext`) to persist updates directly and refresh `memory_state`.

Use the **Agent Script snippet** button in the Admin app's **Agents** tab to generate this scaffold for any agent/subagent (including `available when` lines for every tool in `Agent_Tools__c`).

### 4.4 Binding Resolution Order

When `Agent_Skill_State` runs with `(agentName, subagentName)`:
1. Exact active binding for `agentName:subagentName` (case-insensitive).
2. Active agent-level binding (`Subagent__c = null`) as a fallback.
3. Only when `subagentName` is blank: the agent's single active binding (if unambiguous).

---

## 5. Legacy Topic-Based Pattern

Reference implementation: **`customer_support_skill_demo`** (and minimal **`skill_load_test`**).

For agents partitioned into multiple static topics without `Agent_Skill_Binding__c`:

1. **`start_agent`** calls `apex://Agent_Skill_LoadAndCompose` with role + core skill names, stores `loadedInstructionBundle` in `@variables.instruction_bundle_json`, and transitions to the first topic.
2. **Each topic** calls `apex://Agent_Skill_LoadAndCompose` with its topic-specific `instructionNames` + `existingInstructionBundle=@variables.instruction_bundle_json`, updates both `instruction_bundle_json` and `composed_instructions`, and injects `{!@variables.composed_instructions}` in reasoning.

---

## 6. Key Rules for FDE Engineers

1. **Map outputs inside the same `run` block**: Always put `set @variables.x=@outputs.y` inside the `run` block that produced `@outputs.y`.
2. **Keep `system.instructions` static**: Put all dynamic instruction interpolation (`{!@variables.skill_state.skill_instructions}`) inside subagent/topic `reasoning.instructions`.
3. **No spaces in skill CSVs**: `requested_skills` and `instructionNames` CSVs must have no spaces after commas.
4. **Object-typed `skill_state` defaults**: Initialize with `{"active_skills": "unloaded"}` and replace the whole object from `@outputs.skillState`.
5. **Action output schemas must match Apex**: Every `outputs:` field declared on an action in `.agent` must exist as an `@InvocableVariable` on the target Apex `Response` class; mismatches pass `sf agent validate` but fail `sf agent publish`.
6. **Agent runtime user permissions**: Assign `Agent_Skills_Agent_Runtime` to the `default_agent_user` (Einstein Agent User) and grant CRUD/FLS on every object touched by exposed tools.

---

## Related Documentation

- [Agent Skills 2.0 Framework Presentation](agent-skills-framework-presentation.html) — Executive & architect slide deck
- [Apex Action Contracts](Apex%20Action%20Contracts.md) — `Agent_Skill_State`, `Agent_Skill_LoadAndCompose`, `Agent_Skill_Loader`, `Agent_Skill_PromptComposer`, `Agent_Skill_Catalog`
- [Agent Script Manual v5](Agent%20Script%20Manual%20v5.md) — Agent Script language and execution model
- [DMO Seeding Guide](DMO%20Seeding%20Guide.md) — Seeding skills, bindings, and test cases
- [Admin-App-Setup](Admin-App-Setup.md) — Permission sets, app tabs, Platform Cache, troubleshooting
- [LTM Integration Mapping](LTM%20Integration%20Mapping.md) — Optional persistent memory (`Agent_Context__c`)
